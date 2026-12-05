const { getSql, getDhakaDateString, ensureSchema } = require('./chess-db');
const { fetchChessJson, sleep } = require('./chess-api');

const DIMOND_USERNAMES = [
  'bigfishbd',
  'cmsujan',
  'gm-shahin',
  'dorrmannt',
  'zoroda1',
  'md_seyam_mm',
  'tanvir-azad-siam',
  'abdullah-al-sumon',
  'marufbroh',
  'shaariful',
  'ushaching',
  'tanhimchy911',
];

const DRAW_RESULTS = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
]);

function getDhakaWindowSeconds(dateStr) {
  const startMs = Date.parse(`${dateStr}T00:00:00+06:00`);
  const endMs = Date.parse(`${dateStr}T23:59:59+06:00`);
  return {
    startSec: Math.floor(startMs / 1000),
    endSec: Math.floor(endMs / 1000),
  };
}

function getArchiveMonthsForWindow(startSec, endSec) {
  const keys = new Set();
  const addSec = (sec) => {
    const d = new Date(sec * 1000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    keys.add(`${y}/${m}`);
  };
  addSec(startSec);
  addSec(endSec);
  return Array.from(keys);
}

function classifyOutcome(resultCode) {
  if (resultCode === 'win') return 'win';
  if (DRAW_RESULTS.has(resultCode)) return 'draw';
  return 'loss';
}

function emptyFormatBucket() {
  return { matches: 0, wins: 0, losses: 0, draws: 0 };
}

function parseRating(block) {
  if (!block || !block.last || typeof block.last.rating !== 'number') return null;
  return Math.round(block.last.rating);
}

async function fetchGamesForWindow(username, archivePaths, startSec, endSec) {
  const allGames = [];
  const seenUrls = new Set();

  for (const ym of archivePaths) {
    try {
      const data = await fetchChessJson(
        `https://api.chess.com/pub/player/${encodeURIComponent(username)}/games/${ym}`,
        { retries: 2, timeoutMs: 12000 }
      );
      for (const g of data.games || []) {
        if (typeof g.end_time !== 'number') continue;
        if (g.end_time < startSec || g.end_time > endSec) continue;
        if (g.url && seenUrls.has(g.url)) continue;
        if (g.url) seenUrls.add(g.url);
        allGames.push(g);
      }
    } catch (err) {
      if (err.code !== 'NOT_FOUND') throw err;
    }
  }

  return allGames;
}

function summarizePlayerGames(username, games) {
  const byFormat = {
    rapid: emptyFormatBucket(),
    blitz: emptyFormatBucket(),
    bullet: emptyFormatBucket(),
    daily: emptyFormatBucket(),
    other: emptyFormatBucket(),
  };

  let wins = 0;
  let losses = 0;
  let draws = 0;
  const normalizedGames = [];

  for (const g of games) {
    const whiteUser = String(g.white?.username || '').toLowerCase();
    const isWhite = whiteUser === username;
    const me = isWhite ? g.white : g.black;
    const opp = isWhite ? g.black : g.white;

    const resultCode = String(me?.result || '');
    const outcome = classifyOutcome(resultCode);
    if (outcome === 'win') wins += 1;
    else if (outcome === 'draw') draws += 1;
    else losses += 1;

    const tc = String(g.time_class || 'other').toLowerCase();
    const fmtBucket = byFormat[tc] || byFormat.other;
    fmtBucket.matches += 1;
    if (outcome === 'win') fmtBucket.wins += 1;
    else if (outcome === 'draw') fmtBucket.draws += 1;
    else fmtBucket.losses += 1;

    normalizedGames.push({
      url: g.url || null,
      endTime: g.end_time,
      timeClass: tc,
      timeControl: g.time_control || null,
      rated: Boolean(g.rated),
      rules: g.rules || 'chess',
      color: isWhite ? 'white' : 'black',
      playerRating: typeof me?.rating === 'number' ? me.rating : null,
      resultCode,
      outcome,
      opponentUsername: opp?.username || 'Opponent',
      opponentRating: typeof opp?.rating === 'number' ? opp.rating : null,
    });
  }

  normalizedGames.sort((a, b) => b.endTime - a.endTime);

  const totalMatches = wins + losses + draws;
  return {
    totalMatches,
    wins,
    losses,
    draws,
    winRate: totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : null,
    byFormat,
    games: normalizedGames,
  };
}

async function fetchDbBaselines(targetDate) {
  const sql = getSql();
  const buildQuery = () =>
    sql.query(
      `
      WITH prev_snap AS (
        SELECT DISTINCT ON (s.player_id)
          s.player_id,
          TO_CHAR(s.snapshot_date, 'YYYY-MM-DD') AS snapshot_date,
          s.rapid_rating,
          s.blitz_rating,
          s.bullet_rating
        FROM chess_rating_snapshots s
        WHERE s.snapshot_date < $2::date
        ORDER BY s.player_id, s.snapshot_date DESC
      )
      SELECT
        p.username,
        p.display_name,
        p.avatar_url,
        p.title,
        p.country_code,
        p.rapid_rating AS db_rapid,
        p.blitz_rating AS db_blitz,
        p.bullet_rating AS db_bullet,
        ps.snapshot_date AS prev_snapshot_date,
        ps.rapid_rating AS prev_rapid,
        ps.blitz_rating AS prev_blitz,
        ps.bullet_rating AS prev_bullet
      FROM chess_players p
      LEFT JOIN prev_snap ps ON ps.player_id = p.id
      WHERE p.username = ANY($1::text[]);
      `,
      [DIMOND_USERNAMES, targetDate]
    );

  try {
    return await buildQuery();
  } catch (err) {
    if (err && err.code === '42P01') {
      await ensureSchema();
      return buildQuery();
    }
    throw err;
  }
}

/**
 * Fetches live Chess.com ratings and Dhaka-date match/win/loss/draw stats for the 12 Diamond members.
 */
async function getDimondReport(requestedDate = null) {
  const todayDhaka = getDhakaDateString();
  const targetDate =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : todayDhaka;

  const { startSec, endSec } = getDhakaWindowSeconds(targetDate);
  const nowSec = Math.floor(Date.now() / 1000);
  const clampedEndSec = Math.min(endSec, nowSec + 60);
  const archivePaths = getArchiveMonthsForWindow(startSec, endSec);

  const dbRows = await fetchDbBaselines(targetDate);
  const dbMap = new Map(dbRows.map((r) => [r.username.toLowerCase(), r]));

  const results = new Array(DIMOND_USERNAMES.length);
  let cursor = 0;
  const CONCURRENCY = 3;

  async function worker(workerIdx) {
    if (workerIdx > 0) await sleep(workerIdx * 80);
    while (true) {
      const idx = cursor++;
      if (idx >= DIMOND_USERNAMES.length) return;

      const uname = DIMOND_USERNAMES[idx];
      const dbRow = dbMap.get(uname) || null;

      let profile = null;
      let stats = null;
      let games = [];
      let fetchError = null;

      try {
        const [profRes, statsRes, gamesRes] = await Promise.all([
          fetchChessJson(`https://api.chess.com/pub/player/${encodeURIComponent(uname)}`, { timeoutMs: 9000 }).catch(() => null),
          fetchChessJson(`https://api.chess.com/pub/player/${encodeURIComponent(uname)}/stats`, { timeoutMs: 9000 }),
          fetchGamesForWindow(uname, archivePaths, startSec, clampedEndSec),
        ]);
        profile = profRes;
        stats = statsRes;
        games = gamesRes;
      } catch (err) {
        fetchError = err.message || 'Failed to fetch from Chess.com';
      }

      const rapidRating = stats ? parseRating(stats.chess_rapid) : (dbRow?.db_rapid ?? null);
      const blitzRating = stats ? parseRating(stats.chess_blitz) : (dbRow?.db_blitz ?? null);
      const bulletRating = stats ? parseRating(stats.chess_bullet) : (dbRow?.db_bullet ?? null);
      const dailyRating = stats ? parseRating(stats.chess_daily) : null;
      const lastOnline = typeof profile?.last_online === 'number' ? profile.last_online : null;

      const gameStats = summarizePlayerGames(uname, games);

      results[idx] = {
        order: idx + 1,
        username: uname,
        displayName: profile?.name?.trim() || dbRow?.display_name || uname,
        avatarUrl: profile?.avatar || dbRow?.avatar_url || null,
        title: profile?.title ? String(profile.title).toUpperCase() : (dbRow?.title || null),
        countryCode: dbRow?.country_code || 'BD',
        lastOnline,
        rapidRating,
        blitzRating,
        bulletRating,
        dailyRating,
        rapidDelta: rapidRating !== null && dbRow?.prev_rapid != null ? rapidRating - dbRow.prev_rapid : null,
        blitzDelta: blitzRating !== null && dbRow?.prev_blitz != null ? blitzRating - dbRow.prev_blitz : null,
        bulletDelta: bulletRating !== null && dbRow?.prev_bullet != null ? bulletRating - dbRow.prev_bullet : null,
        deltaRefDate: dbRow?.prev_snapshot_date || null,
        ...gameStats,
        fetchError,
      };

      await sleep(60);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i)));

  const currentSec = Math.floor(Date.now() / 1000);
  const ONLINE_WINDOW_SEC = 15 * 60;

  let totalMatches = 0;
  let totalWins = 0;
  let totalLosses = 0;
  let totalDraws = 0;
  let activePlayersCount = 0;
  let onlineCount = 0;
  let mostActive = null;
  let topRapid = null;
  let topBlitz = null;
  let topBullet = null;

  for (const p of results) {
    p.lastOnlineAgoSec = p.lastOnline !== null ? Math.max(0, currentSec - p.lastOnline) : null;
    p.isOnlineRecent = p.lastOnlineAgoSec !== null && p.lastOnlineAgoSec <= ONLINE_WINDOW_SEC;
    if (p.isOnlineRecent) onlineCount += 1;

    totalMatches += p.totalMatches;
    totalWins += p.wins;
    totalLosses += p.losses;
    totalDraws += p.draws;
    if (p.totalMatches > 0) activePlayersCount += 1;

    if (!mostActive || p.totalMatches > mostActive.totalMatches) {
      if (p.totalMatches > 0) {
        mostActive = { username: p.username, displayName: p.displayName, totalMatches: p.totalMatches, wins: p.wins };
      }
    }
    if (p.rapidRating !== null && (!topRapid || p.rapidRating > topRapid.rating)) {
      topRapid = { username: p.username, displayName: p.displayName, rating: p.rapidRating };
    }
    if (p.blitzRating !== null && (!topBlitz || p.blitzRating > topBlitz.rating)) {
      topBlitz = { username: p.username, displayName: p.displayName, rating: p.blitzRating };
    }
    if (p.bulletRating !== null && (!topBullet || p.bulletRating > topBullet.rating)) {
      topBullet = { username: p.username, displayName: p.displayName, rating: p.bulletRating };
    }
  }

  // Sort default list by Rapid ranking descending
  results.sort((a, b) => (b.rapidRating ?? -1) - (a.rapidRating ?? -1) || (b.blitzRating ?? -1) - (a.blitzRating ?? -1));

  return {
    ok: true,
    todayDhaka,
    targetDate,
    fetchedAt: new Date().toISOString(),
    summary: {
      totalPlayers: results.length,
      onlineCount,
      activePlayersCount,
      totalMatches,
      totalWins,
      totalLosses,
      totalDraws,
      mostActive,
      topRapid,
      topBlitz,
      topBullet,
    },
    players: results,
  };
}

module.exports = {
  DIMOND_USERNAMES,
  getDimondReport,
};
