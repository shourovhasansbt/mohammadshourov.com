const { getSql, getDhakaDateString, ensureSchema, withSchemaFallback } = require('./chess-db');
const { parseUsernamesInput, extractCountryCode, fetchChessJson, sleep } = require('./chess-api');

const ALLOWED_SQUAD_TABLES = new Set(['chess_dimond_members', 'chess_gm_members']);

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

function parseBestRating(block) {
  if (!block || !block.best || typeof block.best.rating !== 'number') return null;
  return Math.round(block.best.rating);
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

/**
 * Creates a reusable DB-backed squad tracker service (shared by /dimond/ and /gm/).
 */
function createSquadService({
  tableName,
  squadLabel = 'Squad',
  defaultUsernames = [],
  maxMembers = 40,
  defaultCountry = null,
}) {
  if (!ALLOWED_SQUAD_TABLES.has(tableName)) {
    throw new Error(`Unsupported squad table: ${tableName}`);
  }

  let readyPromise = null;

  async function ensureReady() {
    if (readyPromise) return readyPromise;
    const sql = getSql();
    readyPromise = (async () => {
      await ensureSchema();
      await sql.query(`
        CREATE TABLE IF NOT EXISTS ${tableName} (
          username TEXT PRIMARY KEY,
          sort_order INTEGER NOT NULL DEFAULT 0,
          added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      if (defaultUsernames.length > 0) {
        const countRows = await sql.query(`SELECT COUNT(*)::int AS cnt FROM ${tableName};`);
        if ((countRows[0]?.cnt || 0) === 0) {
          await sql.query(
            `INSERT INTO ${tableName} (username, sort_order)
             SELECT u.username, u.ord
             FROM UNNEST($1::text[], $2::int[]) AS u(username, ord)
             ON CONFLICT (username) DO NOTHING;`,
            [defaultUsernames, defaultUsernames.map((_, i) => i + 1)]
          );
        }
      }
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
    return readyPromise;
  }

  async function getUsernames() {
    await ensureReady();
    const sql = getSql();
    const rows = await sql.query(
      `SELECT username FROM ${tableName} ORDER BY sort_order ASC, added_at ASC;`
    );
    return rows.map((r) => r.username);
  }

  async function addUsernames(rawInput) {
    await ensureReady();
    const { valid, invalid } = parseUsernamesInput(rawInput);
    if (valid.length === 0) {
      const err = new Error(
        invalid.length
          ? `Invalid Chess.com username(s): ${invalid.join(', ')}`
          : 'Please enter at least one Chess.com username.'
      );
      err.status = 400;
      throw err;
    }

    const sql = getSql();
    const existingRows = await sql.query(
      `SELECT username, sort_order FROM ${tableName} ORDER BY sort_order ASC;`
    );
    const existingSet = new Set(existingRows.map((r) => r.username.toLowerCase()));
    let maxOrder = existingRows.reduce((m, r) => Math.max(m, Number(r.sort_order) || 0), 0);

    const added = [];
    const alreadyExists = [];
    const failed = [];
    const pendingCandidates = [];

    for (const uname of valid) {
      if (existingSet.has(uname)) {
        alreadyExists.push(uname);
      } else {
        pendingCandidates.push(uname);
      }
    }

    // Verify Chess.com profiles with small concurrency for snappy bulk additions
    let cursor = 0;
    const verified = [];
    async function verifyWorker(workerIdx) {
      if (workerIdx > 0) await sleep(workerIdx * 60);
      while (true) {
        const idx = cursor++;
        if (idx >= pendingCandidates.length) return;
        const uname = pendingCandidates[idx];
        try {
          const profile = await fetchChessJson(
            `https://api.chess.com/pub/player/${encodeURIComponent(uname)}`,
            { retries: 2, timeoutMs: 8000 }
          );
          const canonical = String(profile?.username || uname).trim().toLowerCase();
          verified.push({ ok: true, uname, canonical });
        } catch (err) {
          verified.push({
            ok: false,
            uname,
            error: err.message || 'Player not found on Chess.com',
          });
        }
      }
    }

    if (pendingCandidates.length > 0) {
      const workers = Math.min(3, pendingCandidates.length);
      await Promise.all(Array.from({ length: workers }, (_, i) => verifyWorker(i)));
    }

    for (const item of verified) {
      if (!item.ok) {
        failed.push({ username: item.uname, error: item.error });
        continue;
      }
      if (existingSet.has(item.canonical)) {
        alreadyExists.push(item.canonical);
        continue;
      }
      if (existingSet.size >= maxMembers) {
        failed.push({
          username: item.canonical,
          error: `${squadLabel} limit (${maxMembers} players) reached`,
        });
        continue;
      }
      maxOrder += 1;
      await sql.query(
        `INSERT INTO ${tableName} (username, sort_order)
         VALUES ($1, $2)
         ON CONFLICT (username) DO NOTHING;`,
        [item.canonical, maxOrder]
      );
      existingSet.add(item.canonical);
      added.push(item.canonical);
    }

    return {
      ok: true,
      added,
      alreadyExists,
      invalid,
      failed,
      totalMembers: existingSet.size,
    };
  }

  async function removeUsername(rawUsername) {
    await ensureReady();
    const username = String(rawUsername || '').trim().replace(/^@+/, '').toLowerCase();
    if (!username) {
      const err = new Error('Missing username.');
      err.status = 400;
      throw err;
    }
    const sql = getSql();
    const rows = await sql.query(
      `DELETE FROM ${tableName} WHERE username = $1 RETURNING username;`,
      [username]
    );
    if (!rows.length) {
      const err = new Error(`@${username} is not in ${squadLabel}.`);
      err.status = 404;
      throw err;
    }
    const countRows = await sql.query(`SELECT COUNT(*)::int AS cnt FROM ${tableName};`);
    return {
      ok: true,
      removed: rows[0].username,
      totalMembers: countRows[0]?.cnt || 0,
    };
  }

  async function fetchDbBaselines(usernames, targetDate) {
    if (!usernames.length) return [];
    return withSchemaFallback((sql) =>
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
        [usernames, targetDate]
      )
    );
  }

  async function getReport(requestedDate = null) {
    const todayDhaka = getDhakaDateString();
    const targetDate =
      requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : todayDhaka;

    const usernames = await getUsernames();
    if (usernames.length === 0) {
      return {
        ok: true,
        todayDhaka,
        targetDate,
        fetchedAt: new Date().toISOString(),
        summary: {
          totalPlayers: 0,
          onlineCount: 0,
          activePlayersCount: 0,
          totalMatches: 0,
          totalWins: 0,
          totalLosses: 0,
          totalDraws: 0,
          mostActive: null,
          topRapid: null,
          topBlitz: null,
          topBullet: null,
        },
        players: [],
      };
    }

    const { startSec, endSec } = getDhakaWindowSeconds(targetDate);
    const nowSec = Math.floor(Date.now() / 1000);
    const clampedEndSec = Math.min(endSec, nowSec + 60);
    const archivePaths = getArchiveMonthsForWindow(startSec, endSec);

    const dbRows = await fetchDbBaselines(usernames, targetDate);
    const dbMap = new Map(dbRows.map((r) => [r.username.toLowerCase(), r]));

    const results = new Array(usernames.length);
    let cursor = 0;
    const CONCURRENCY = usernames.length > 24 ? 5 : usernames.length > 14 ? 4 : 3;

    async function worker(workerIdx) {
      if (workerIdx > 0) await sleep(workerIdx * 70);
      while (true) {
        const idx = cursor++;
        if (idx >= usernames.length) return;

        const uname = usernames[idx];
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
        const rapidPeak = stats ? parseBestRating(stats.chess_rapid) : null;
        const blitzPeak = stats ? parseBestRating(stats.chess_blitz) : null;
        const bulletPeak = stats ? parseBestRating(stats.chess_bullet) : null;
        const lastOnline = typeof profile?.last_online === 'number' ? profile.last_online : null;
        const resolvedCountry =
          (profile?.country ? extractCountryCode(profile.country) : null) ||
          dbRow?.country_code ||
          defaultCountry;

        const gameStats = summarizePlayerGames(uname, games);

        results[idx] = {
          order: idx + 1,
          username: uname,
          displayName: profile?.name?.trim() || dbRow?.display_name || uname,
          avatarUrl: profile?.avatar || dbRow?.avatar_url || null,
          title: profile?.title ? String(profile.title).toUpperCase() : (dbRow?.title || null),
          countryCode: resolvedCountry,
          lastOnline,
          rapidRating,
          blitzRating,
          bulletRating,
          dailyRating,
          rapidPeak,
          blitzPeak,
          bulletPeak,
          rapidDelta: rapidRating !== null && dbRow?.prev_rapid != null ? rapidRating - dbRow.prev_rapid : null,
          blitzDelta: blitzRating !== null && dbRow?.prev_blitz != null ? blitzRating - dbRow.prev_blitz : null,
          bulletDelta: bulletRating !== null && dbRow?.prev_bullet != null ? bulletRating - dbRow.prev_bullet : null,
          deltaRefDate: dbRow?.prev_snapshot_date || null,
          ...gameStats,
          fetchError,
        };

        await sleep(50);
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

    results.sort(
      (a, b) => (b.rapidRating ?? -1) - (a.rapidRating ?? -1) || (b.blitzRating ?? -1) - (a.blitzRating ?? -1)
    );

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

  return {
    getUsernames,
    addUsernames,
    removeUsername,
    getReport,
  };
}

module.exports = {
  createSquadService,
};
