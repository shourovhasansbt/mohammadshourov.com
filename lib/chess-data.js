const { getSql, ensureSchema, withSchemaFallback, getDhakaDateString } = require('./chess-db');
const { fetchChessJson, sleep, getDhakaDayWindow, getArchiveMonthsForWindow } = require('./chess-api');

const CHESS_API_BASE = 'https://api.chess.com/pub/player';
const MAX_COLLECT_BATCH = 35;
const MAX_RANGE_DAYS = 62;

/**
 * Validates and normalizes YYYY-MM-DD calendar date strings.
 */
function parseIsoDate(raw) {
  const s = String(raw || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const ms = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(ms)) return null;
  if (new Date(ms).toISOString().slice(0, 10) !== s) return null;
  return s;
}

/**
 * Converts a Unix timestamp (seconds) into its Asia/Dhaka YYYY-MM-DD calendar date.
 */
function dhakaDateFromUnixSec(sec) {
  const dhakaMs = sec * 1000 + 6 * 60 * 60 * 1000;
  return new Date(dhakaMs).toISOString().slice(0, 10);
}

/**
 * Returns the archive YM keys ('YYYY/MM') needed to cover all 24 hours of a Dhaka date.
 */
function getRequiredArchivesForDate(dateStr) {
  const { startSec, endSec } = getDhakaDayWindow(dateStr);
  return getArchiveMonthsForWindow(startSec, endSec);
}

/**
 * Computes coverage completeness cutoff timestamp for a target Dhaka date.
 * Past dates require archive sync after that Dhaka day ended (23:59:59+06:00).
 */
function getCoverageCutoffIso(targetDate, todayDhaka) {
  if (targetDate < todayDhaka) {
    return new Date(Date.parse(`${targetDate}T23:59:59+06:00`)).toISOString();
  }
  return new Date(Date.parse(`${todayDhaka}T00:00:00+06:00`)).toISOString();
}

function enumerateDates(fromDate, toDate) {
  const dates = [];
  let cursor = Date.parse(`${fromDate}T00:00:00Z`);
  const end = Date.parse(`${toDate}T00:00:00Z`);
  while (cursor <= end && dates.length < MAX_RANGE_DAYS) {
    dates.push(new Date(cursor).toISOString().slice(0, 10));
    cursor += 24 * 60 * 60 * 1000;
  }
  return dates;
}

function roundNum(val, digits = 2) {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  const factor = Math.pow(10, digits);
  return Math.round(val * factor) / factor;
}

function percentileSorted(sorted, p) {
  if (!sorted.length) return null;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/**
 * Computes research-grade descriptive statistics over collected player match counts.
 */
function computeResearchStats(players) {
  const collected = [];
  const active = [];
  let totalMatches = 0;
  let topPlayer = null;

  for (const p of players) {
    if (typeof p.matches !== 'number' || !Number.isFinite(p.matches)) continue;
    collected.push(p.matches);
    totalMatches += p.matches;
    if (p.matches > 0) active.push(p.matches);
    if (
      !topPlayer ||
      p.matches > topPlayer.matches ||
      (p.matches === topPlayer.matches && p.username < topPlayer.username)
    ) {
      topPlayer = {
        username: p.username,
        displayName: p.displayName || p.username,
        matches: p.matches,
      };
    }
  }

  collected.sort((a, b) => a - b);
  active.sort((a, b) => a - b);

  const nAll = collected.length;
  const nActive = active.length;
  const meanAll = nAll > 0 ? totalMatches / nAll : null;
  const meanActive = nActive > 0 ? totalMatches / nActive : null;

  let sdAll = null;
  if (nAll > 1 && meanAll !== null) {
    const variance = collected.reduce((acc, x) => acc + Math.pow(x - meanAll, 2), 0) / (nAll - 1);
    sdAll = Math.sqrt(variance);
  }

  let sdActive = null;
  if (nActive > 1 && meanActive !== null) {
    const varianceAct = active.reduce((acc, x) => acc + Math.pow(x - meanActive, 2), 0) / (nActive - 1);
    sdActive = Math.sqrt(varianceAct);
  }

  const q1Active = percentileSorted(active, 0.25);
  const q3Active = percentileSorted(active, 0.75);

  return {
    totalPlayers: players.length,
    collectedPlayers: nAll,
    pendingPlayers: players.length - nAll,
    activePlayers: nActive,
    zeroPlayers: nAll - nActive,
    activeRatePct: nAll > 0 ? roundNum((nActive / nAll) * 100, 1) : 0,
    totalMatches,
    meanAll: roundNum(meanAll, 2),
    sdAll: roundNum(sdAll, 2),
    medianAll: roundNum(percentileSorted(collected, 0.5), 2),
    meanActive: roundNum(meanActive, 2),
    sdActive: roundNum(sdActive, 2),
    medianActive: roundNum(percentileSorted(active, 0.5), 2),
    q1Active: roundNum(q1Active, 2),
    q3Active: roundNum(q3Active, 2),
    iqrActive: q1Active !== null && q3Active !== null ? roundNum(q3Active - q1Active, 2) : null,
    minMatches: nAll > 0 ? collected[0] : null,
    maxMatches: nAll > 0 ? collected[nAll - 1] : null,
    topPlayer,
  };
}

/**
 * Resolves stored match counts (combining archive cache + snapshot fallback) for all DB players on one Dhaka date.
 */
async function getDailyMatchDataset(requestedDate) {
  const todayDhaka = getDhakaDateString();
  let targetDate = parseIsoDate(requestedDate) || todayDhaka;
  if (targetDate > todayDhaka) {
    targetDate = todayDhaka;
  }

  const requiredMonths = getRequiredArchivesForDate(targetDate);
  const cutoffIso = getCoverageCutoffIso(targetDate, todayDhaka);
  const requiredCount = requiredMonths.length;

  const [rows, dateRows] = await withSchemaFallback((sql) =>
    Promise.all([
      sql.query(
        `
        WITH dm AS (
          SELECT player_id, matches_played, updated_at
          FROM chess_daily_matches
          WHERE match_date = $1::date
        ),
        snap AS (
          SELECT player_id, today_matches, synced_at
          FROM chess_rating_snapshots
          WHERE snapshot_date = $1::date
        ),
        arch AS (
          SELECT
            player_id,
            COUNT(*) FILTER (WHERE ym = ANY($2::text[]) AND synced_at >= $3::timestamptz)::int AS covered_count,
            MIN(synced_at) FILTER (WHERE ym = ANY($2::text[]) AND synced_at >= $3::timestamptz) AS min_synced_at
          FROM chess_archive_syncs
          WHERE ym = ANY($2::text[])
          GROUP BY player_id
        )
        SELECT
          p.id,
          p.username,
          p.display_name,
          p.country_code,
          dm.matches_played AS dm_matches,
          snap.today_matches AS snap_matches,
          snap.synced_at AS snap_synced_at,
          COALESCE(arch.covered_count, 0) AS arch_covered_count,
          arch.min_synced_at AS arch_synced_at
        FROM chess_players p
        LEFT JOIN dm ON dm.player_id = p.id
        LEFT JOIN snap ON snap.player_id = p.id
        LEFT JOIN arch ON arch.player_id = p.id
        ORDER BY p.id ASC;
        `,
        [targetDate, requiredMonths, cutoffIso]
      ),
      sql.query(
        `
        SELECT DISTINCT TO_CHAR(d, 'YYYY-MM-DD') AS date_str
        FROM (
          SELECT match_date AS d FROM chess_daily_matches
          UNION
          SELECT snapshot_date AS d FROM chess_rating_snapshots WHERE today_matches IS NOT NULL
        ) dates
        ORDER BY date_str DESC
        LIMIT 60;
        `
      ),
    ])
  );

  const missingUsernames = [];
  const players = rows.map((row) => {
    const archCovered = row.arch_covered_count >= requiredCount;
    const archMs = row.arch_synced_at ? new Date(row.arch_synced_at).getTime() : null;
    const snapHasVal = row.snap_matches !== null && row.snap_matches !== undefined;
    const snapMs = row.snap_synced_at ? new Date(row.snap_synced_at).getTime() : null;

    let matches = null;
    let source = 'pending';
    let syncedAt = null;

    if (archCovered && (!snapHasVal || (archMs !== null && (snapMs === null || archMs >= snapMs)))) {
      matches = row.dm_matches !== null && row.dm_matches !== undefined ? Number(row.dm_matches) : 0;
      source = 'archive';
      syncedAt = row.arch_synced_at;
    } else if (snapHasVal) {
      matches = Number(row.snap_matches);
      source = 'snapshot';
      syncedAt = row.snap_synced_at;
    } else {
      missingUsernames.push(row.username);
    }

    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name || row.username,
      countryCode: row.country_code || null,
      date: targetDate,
      matches,
      source,
      syncedAt,
    };
  });

  players.sort((a, b) => {
    const am = a.matches === null ? -1 : a.matches;
    const bm = b.matches === null ? -1 : b.matches;
    if (bm !== am) return bm - am;
    return a.username.localeCompare(b.username);
  });

  return {
    ok: true,
    date: targetDate,
    todayDhaka,
    requiredMonths,
    availableDates: dateRows.map((r) => r.date_str),
    stats: computeResearchStats(players),
    missingUsernames,
    players,
  };
}

/**
 * Fetches monthly Chess.com archives for up to 35 existing DB players, caches every fully-covered
 * Dhaka calendar day into chess_daily_matches, and marks archive sync completion.
 */
async function collectMatchesBatch({ date, usernames, forceRefresh = false } = {}) {
  await ensureSchema();
  const sql = getSql();
  const todayDhaka = getDhakaDateString();
  let targetDate = parseIsoDate(date) || todayDhaka;
  if (targetDate > todayDhaka) targetDate = todayDhaka;

  const cleanNames = Array.from(
    new Set(
      (Array.isArray(usernames) ? usernames : [])
        .map((u) => String(u || '').trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, MAX_COLLECT_BATCH);

  if (cleanNames.length === 0) {
    return {
      ok: true,
      date: targetDate,
      requiredMonths: getRequiredArchivesForDate(targetDate),
      processedCount: 0,
      failedCount: 0,
      updatedPlayers: [],
      failed: [],
    };
  }

  const requiredMonths = getRequiredArchivesForDate(targetDate);
  const cutoffIso = getCoverageCutoffIso(targetDate, todayDhaka);

  const playerRows = await sql.query(
    `
    SELECT
      p.id,
      p.username,
      COUNT(a.ym) FILTER (
        WHERE a.ym = ANY($2::text[]) AND a.synced_at >= $3::timestamptz
      )::int AS covered_count,
      MIN(a.synced_at) FILTER (WHERE a.ym = ANY($2::text[])) AS min_arch_sync
    FROM chess_players p
    LEFT JOIN chess_archive_syncs a ON a.player_id = p.id AND a.ym = ANY($2::text[])
    WHERE p.username = ANY($1::text[])
    GROUP BY p.id, p.username
    ORDER BY p.id ASC;
    `,
    [cleanNames, requiredMonths, cutoffIso]
  );

  const nowMs = Date.now();
  const toFetch = [];
  const skippedFresh = [];

  for (const row of playerRows) {
    const alreadyCovered = row.covered_count >= requiredMonths.length;
    const recentMs = alreadyCovered && row.min_arch_sync ? new Date(row.min_arch_sync).getTime() : 0;
    const hitCooldown = forceRefresh && recentMs && nowMs - recentMs < 60 * 1000;
    if ((!forceRefresh && alreadyCovered) || hitCooldown) {
      skippedFresh.push(row);
    } else {
      toFetch.push(row);
    }
  }

  const fullDayCoverageCache = new Map();
  const requiredSet = new Set(requiredMonths);
  function isDayFullyCoveredByFetchedMonths(dayStr) {
    if (dayStr > todayDhaka) return false;
    if (fullDayCoverageCache.has(dayStr)) return fullDayCoverageCache.get(dayStr);
    const req = getRequiredArchivesForDate(dayStr);
    const covered = req.every((m) => requiredSet.has(m));
    fullDayCoverageCache.set(dayStr, covered);
    return covered;
  }

  let nextIdx = 0;
  const workerCount = Math.min(4, Math.max(1, toFetch.length));
  const updatedPlayers = [];
  const failed = [];
  const matchUpserts = []; // { playerId, matchDate, matchesPlayed }
  const archiveUpserts = []; // { playerId, ym }
  const coveredDaysAll = new Set([targetDate]);

  async function worker(workerIdx) {
    if (workerIdx > 0) await sleep(workerIdx * 40);
    while (true) {
      const idx = nextIdx;
      nextIdx += 1;
      if (idx >= toFetch.length) return;
      const p = toFetch[idx];

      try {
        const seenUrls = new Set();
        const countsByDate = new Map();

        for (const ym of requiredMonths) {
          try {
            const data = await fetchChessJson(`${CHESS_API_BASE}/${encodeURIComponent(p.username)}/games/${ym}`, {
              retries: 2,
              timeoutMs: 15000,
            });
            for (const g of data?.games || []) {
              if (typeof g.end_time !== 'number') continue;
              if (g.url) {
                if (seenUrls.has(g.url)) continue;
                seenUrls.add(g.url);
              }
              const dayStr = dhakaDateFromUnixSec(g.end_time);
              if (!isDayFullyCoveredByFetchedMonths(dayStr)) continue;
              countsByDate.set(dayStr, (countsByDate.get(dayStr) || 0) + 1);
            }
          } catch (err) {
            if (err.code !== 'NOT_FOUND' && err.code !== 'CLOSED') {
              throw err;
            }
          }
        }

        for (const [dayStr, count] of countsByDate.entries()) {
          if (count > 0) {
            matchUpserts.push({ playerId: p.id, matchDate: dayStr, matchesPlayed: count });
            coveredDaysAll.add(dayStr);
          }
        }
        for (const ym of requiredMonths) {
          archiveUpserts.push({ playerId: p.id, ym });
        }

        updatedPlayers.push({
          username: p.username,
          matches: countsByDate.get(targetDate) || 0,
          source: 'archive',
        });
      } catch (err) {
        failed.push({
          username: p.username,
          error: err.message || 'Archive fetch failed',
          code: err.code || 'ERROR',
        });
      }

      await sleep(30);
    }
  }

  if (toFetch.length > 0) {
    await Promise.all(Array.from({ length: workerCount }, (_, i) => worker(i)));
  }

  // Persist collected positive day counts and archive coverage timestamps in bulk
  if (matchUpserts.length > 0) {
    await sql.query(
      `INSERT INTO chess_daily_matches (player_id, match_date, matches_played, updated_at)
       SELECT u.player_id, u.match_date, u.matches_played, NOW()
       FROM UNNEST($1::int[], $2::date[], $3::int[]) AS u(player_id, match_date, matches_played)
       ON CONFLICT (player_id, match_date) DO UPDATE SET
         matches_played = EXCLUDED.matches_played,
         updated_at = NOW();`,
      [
        matchUpserts.map((x) => x.playerId),
        matchUpserts.map((x) => x.matchDate),
        matchUpserts.map((x) => x.matchesPlayed),
      ]
    );
  }

  if (archiveUpserts.length > 0) {
    await sql.query(
      `INSERT INTO chess_archive_syncs (player_id, ym, synced_at)
       SELECT u.player_id, u.ym, NOW()
       FROM UNNEST($1::int[], $2::text[]) AS u(player_id, ym)
       ON CONFLICT (player_id, ym) DO UPDATE SET
         synced_at = NOW();`,
      [
        archiveUpserts.map((x) => x.playerId),
        archiveUpserts.map((x) => x.ym),
      ]
    );
  }

  // If skippedFresh already existed for targetDate, resolve their cached count from DB
  if (skippedFresh.length > 0) {
    const cachedRows = await sql.query(
      `SELECT p.username, COALESCE(dm.matches_played, 0)::int AS matches
       FROM chess_players p
       LEFT JOIN chess_daily_matches dm
         ON dm.player_id = p.id AND dm.match_date = $2::date
       WHERE p.id = ANY($1::int[]);`,
      [skippedFresh.map((x) => x.id), targetDate]
    );
    for (const r of cachedRows) {
      updatedPlayers.push({
        username: r.username,
        matches: Number(r.matches || 0),
        source: 'archive',
      });
    }
  }

  return {
    ok: true,
    date: targetDate,
    requiredMonths,
    processedCount: updatedPlayers.length,
    failedCount: failed.length,
    updatedPlayers,
    failed,
  };
}

/**
 * Builds a multi-date longitudinal match count panel (Players x Dates) from stored DB data for research exports.
 */
async function getMultiDateMatchPanel(fromRaw, toRaw) {
  const todayDhaka = getDhakaDateString();
  let fromDate = parseIsoDate(fromRaw) || todayDhaka;
  let toDate = parseIsoDate(toRaw) || todayDhaka;
  if (toDate > todayDhaka) toDate = todayDhaka;
  if (fromDate > toDate) {
    const tmp = fromDate;
    fromDate = toDate;
    toDate = tmp;
  }

  const dates = enumerateDates(fromDate, toDate);
  const allMonthsSet = new Set();
  const requiredByDate = new Map();
  const cutoffByDate = new Map();

  for (const d of dates) {
    const req = getRequiredArchivesForDate(d);
    requiredByDate.set(d, req);
    for (const m of req) allMonthsSet.add(m);
    cutoffByDate.set(d, new Date(getCoverageCutoffIso(d, todayDhaka)).getTime());
  }

  const allMonths = Array.from(allMonthsSet);

  const [playersRows, dmRows, snapRows, archRows] = await withSchemaFallback((sql) =>
    Promise.all([
      sql.query(`SELECT id, username, display_name FROM chess_players ORDER BY id ASC;`),
      sql.query(
        `SELECT player_id, TO_CHAR(match_date, 'YYYY-MM-DD') AS d, matches_played
         FROM chess_daily_matches
         WHERE match_date BETWEEN $1::date AND $2::date;`,
        [fromDate, toDate]
      ),
      sql.query(
        `SELECT player_id, TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS d, today_matches, synced_at
         FROM chess_rating_snapshots
         WHERE snapshot_date BETWEEN $1::date AND $2::date AND today_matches IS NOT NULL;`,
        [fromDate, toDate]
      ),
      sql.query(
        `SELECT player_id, ym, synced_at
         FROM chess_archive_syncs
         WHERE ym = ANY($1::text[]);`,
        [allMonths]
      ),
    ])
  );

  const dmMap = new Map();
  for (const r of dmRows) {
    dmMap.set(`${r.player_id}|${r.d}`, Number(r.matches_played));
  }

  const snapMap = new Map();
  for (const r of snapRows) {
    snapMap.set(`${r.player_id}|${r.d}`, {
      matches: Number(r.today_matches),
      ms: r.synced_at ? new Date(r.synced_at).getTime() : 0,
    });
  }

  const archMap = new Map();
  for (const r of archRows) {
    archMap.set(`${r.player_id}|${r.ym}`, r.synced_at ? new Date(r.synced_at).getTime() : 0);
  }

  const rows = playersRows.map((p) => {
    const counts = {};
    let periodTotal = 0;
    let coveredDays = 0;

    for (const d of dates) {
      const req = requiredByDate.get(d);
      const cutoffMs = cutoffByDate.get(d);
      let archCovered = true;
      let minArchMs = Infinity;
      for (const m of req) {
        const syncedMs = archMap.get(`${p.id}|${m}`);
        if (!syncedMs || syncedMs < cutoffMs) {
          archCovered = false;
          break;
        }
        if (syncedMs < minArchMs) minArchMs = syncedMs;
      }

      const snap = snapMap.get(`${p.id}|${d}`);
      const dmVal = dmMap.get(`${p.id}|${d}`);
      let val = null;
      if (archCovered && (!snap || minArchMs >= snap.ms)) {
        val = dmVal !== undefined ? dmVal : 0;
      } else if (snap) {
        val = snap.matches;
      }

      counts[d] = val;
      if (val !== null) {
        periodTotal += val;
        coveredDays += 1;
      }
    }

    return {
      username: p.username,
      displayName: p.display_name || p.username,
      counts,
      periodTotal,
      coveredDays,
    };
  });

  rows.sort((a, b) => b.periodTotal - a.periodTotal || a.username.localeCompare(b.username));

  return {
    ok: true,
    from: fromDate,
    to: toDate,
    todayDhaka,
    dates,
    totalPlayers: rows.length,
    rows,
  };
}

module.exports = {
  parseIsoDate,
  dhakaDateFromUnixSec,
  getRequiredArchivesForDate,
  computeResearchStats,
  getDailyMatchDataset,
  collectMatchesBatch,
  getMultiDateMatchPanel,
};
