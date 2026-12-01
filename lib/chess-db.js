const { neon } = require('@neondatabase/serverless');

let cachedSql = null;
let schemaPromise = null;

/**
 * Returns a memoized Neon serverless SQL client configured from Vercel/Neon env vars.
 */
function getSql() {
  if (cachedSql) return cachedSql;
  const connStr =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL;
  if (!connStr) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }
  cachedSql = neon(connStr);
  return cachedSql;
}

/**
 * Returns the current calendar date (YYYY-MM-DD) in Asia/Dhaka (fixed UTC+6).
 */
function getDhakaDateString(date = new Date()) {
  const dhakaMs = date.getTime() + 6 * 60 * 60 * 1000;
  return new Date(dhakaMs).toISOString().slice(0, 10);
}

/**
 * Idempotently creates the chess tracker tables and indexes if they do not exist.
 */
async function ensureSchema() {
  if (schemaPromise) return schemaPromise;
  const sql = getSql();
  schemaPromise = (async () => {
    await sql.query(`
      CREATE TABLE IF NOT EXISTS chess_players (
        id SERIAL PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT,
        avatar_url TEXT,
        profile_url TEXT NOT NULL,
        country_code TEXT,
        title TEXT,
        rapid_rating INTEGER,
        blitz_rating INTEGER,
        bullet_rating INTEGER,
        rapid_rd INTEGER,
        blitz_rd INTEGER,
        bullet_rd INTEGER,
        last_synced_at TIMESTAMPTZ,
        profile_synced_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS chess_rating_snapshots (
        id SERIAL PRIMARY KEY,
        player_id INTEGER NOT NULL REFERENCES chess_players(id) ON DELETE CASCADE,
        snapshot_date DATE NOT NULL,
        start_rapid_rating INTEGER,
        start_blitz_rating INTEGER,
        start_bullet_rating INTEGER,
        rapid_rating INTEGER,
        blitz_rating INTEGER,
        bullet_rating INTEGER,
        synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (player_id, snapshot_date)
      );
    `);

    await sql.query(`
      CREATE INDEX IF NOT EXISTS idx_chess_snapshots_player_date
      ON chess_rating_snapshots (player_id, snapshot_date DESC);
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS chess_sync_runs (
        id SERIAL PRIMARY KEY,
        trigger_type TEXT NOT NULL,
        status TEXT NOT NULL,
        players_total INTEGER NOT NULL DEFAULT 0,
        players_synced INTEGER NOT NULL DEFAULT 0,
        players_failed INTEGER NOT NULL DEFAULT 0,
        details JSONB,
        started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        finished_at TIMESTAMPTZ
      );
    `);
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });
  return schemaPromise;
}

function calcDelta(currentVal, baselineVal) {
  if (currentVal === null || currentVal === undefined) return null;
  if (baselineVal === null || baselineVal === undefined) return null;
  return currentVal - baselineVal;
}

/**
 * Fetches all tracked players with per-format rankings, rank deltas, rating deltas, and latest sync metadata.
 */
async function listPlayersWithStats() {
  await ensureSchema();
  const sql = getSql();
  const todayDhaka = getDhakaDateString();

  const dateRows = await sql.query(`
    SELECT TO_CHAR(MAX(snapshot_date), 'YYYY-MM-DD') AS active_date
    FROM chess_rating_snapshots;
  `);
  const activeDate = dateRows[0]?.active_date || todayDhaka;

  const playerRows = await sql.query(
    `
    WITH active_snap AS (
      SELECT
        player_id,
        TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS snapshot_date,
        start_rapid_rating,
        start_blitz_rating,
        start_bullet_rating,
        rapid_rating,
        blitz_rating,
        bullet_rating
      FROM chess_rating_snapshots
      WHERE snapshot_date = $1::date
    ),
    prev_snap AS (
      SELECT DISTINCT ON (player_id)
        player_id,
        TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS snapshot_date,
        rapid_rating,
        blitz_rating,
        bullet_rating
      FROM chess_rating_snapshots
      WHERE snapshot_date < $1::date
      ORDER BY player_id, snapshot_date DESC
    ),
    latest_snap AS (
      SELECT DISTINCT ON (player_id)
        player_id,
        TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS latest_snapshot_date
      FROM chess_rating_snapshots
      ORDER BY player_id, snapshot_date DESC
    ),
    first_snap AS (
      SELECT DISTINCT ON (player_id)
        player_id,
        TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS first_date,
        COALESCE(start_rapid_rating, rapid_rating) AS first_rapid,
        COALESCE(start_blitz_rating, blitz_rating) AS first_blitz,
        COALESCE(start_bullet_rating, bullet_rating) AS first_bullet
      FROM chess_rating_snapshots
      ORDER BY player_id, snapshot_date ASC
    ),
    snap_counts AS (
      SELECT player_id, COUNT(*)::int AS snapshot_days
      FROM chess_rating_snapshots
      GROUP BY player_id
    ),
    ranked_players AS (
      SELECT
        p.id,
        p.username,
        p.display_name,
        p.avatar_url,
        p.profile_url,
        p.country_code,
        p.title,
        p.rapid_rating,
        p.blitz_rating,
        p.bullet_rating,
        p.rapid_rd,
        p.blitz_rd,
        p.bullet_rd,
        p.last_synced_at,
        p.profile_synced_at,
        p.created_at,
        CASE WHEN p.rapid_rating IS NOT NULL
          THEN (RANK() OVER (PARTITION BY (p.rapid_rating IS NOT NULL) ORDER BY p.rapid_rating DESC))::int
        END AS rapid_rank,
        CASE WHEN p.blitz_rating IS NOT NULL
          THEN (RANK() OVER (PARTITION BY (p.blitz_rating IS NOT NULL) ORDER BY p.blitz_rating DESC))::int
        END AS blitz_rank,
        CASE WHEN p.bullet_rating IS NOT NULL
          THEN (RANK() OVER (PARTITION BY (p.bullet_rating IS NOT NULL) ORDER BY p.bullet_rating DESC))::int
        END AS bullet_rank,
        CASE WHEN ps.rapid_rating IS NOT NULL
          THEN (RANK() OVER (PARTITION BY (ps.rapid_rating IS NOT NULL) ORDER BY ps.rapid_rating DESC))::int
        END AS prev_rapid_rank,
        CASE WHEN ps.blitz_rating IS NOT NULL
          THEN (RANK() OVER (PARTITION BY (ps.blitz_rating IS NOT NULL) ORDER BY ps.blitz_rating DESC))::int
        END AS prev_blitz_rank,
        CASE WHEN ps.bullet_rating IS NOT NULL
          THEN (RANK() OVER (PARTITION BY (ps.bullet_rating IS NOT NULL) ORDER BY ps.bullet_rating DESC))::int
        END AS prev_bullet_rank,
        ls.latest_snapshot_date,
        act.snapshot_date AS active_snapshot_date,
        act.start_rapid_rating AS active_start_rapid,
        act.start_blitz_rating AS active_start_blitz,
        act.start_bullet_rating AS active_start_bullet,
        act.rapid_rating AS active_rapid,
        act.blitz_rating AS active_blitz,
        act.bullet_rating AS active_bullet,
        ps.snapshot_date AS prev_snapshot_date,
        ps.rapid_rating AS prev_rapid,
        ps.blitz_rating AS prev_blitz,
        ps.bullet_rating AS prev_bullet,
        fs.first_date,
        fs.first_rapid,
        fs.first_blitz,
        fs.first_bullet,
        COALESCE(sc.snapshot_days, 0) AS snapshot_days
      FROM chess_players p
      LEFT JOIN active_snap act ON act.player_id = p.id
      LEFT JOIN prev_snap ps ON ps.player_id = p.id
      LEFT JOIN latest_snap ls ON ls.player_id = p.id
      LEFT JOIN first_snap fs ON fs.player_id = p.id
      LEFT JOIN snap_counts sc ON sc.player_id = p.id
    )
    SELECT *
    FROM ranked_players
    ORDER BY COALESCE(rapid_rank, 999999) ASC, COALESCE(blitz_rank, 999999) ASC, created_at ASC;
    `,
    [activeDate]
  );

  const syncRows = await sql.query(`
    SELECT id, trigger_type, status, players_total, players_synced, players_failed, details, started_at, finished_at
    FROM chess_sync_runs
    ORDER BY id DESC
    LIMIT 1;
  `);

  const players = playerRows.map((row) => {
    const hasActiveSnap = Boolean(row.active_snapshot_date);
    const hasPrevDay = Boolean(row.prev_snapshot_date);

    let rapidDelta = null;
    let blitzDelta = null;
    let bulletDelta = null;
    if (hasActiveSnap) {
      const rapidBase = hasPrevDay ? row.prev_rapid : row.active_start_rapid;
      const blitzBase = hasPrevDay ? row.prev_blitz : row.active_start_blitz;
      const bulletBase = hasPrevDay ? row.prev_bullet : row.active_start_bullet;
      rapidDelta = calcDelta(row.active_rapid, rapidBase);
      blitzDelta = calcDelta(row.active_blitz, blitzBase);
      bulletDelta = calcDelta(row.active_bullet, bulletBase);
    }

    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name || row.username,
      avatarUrl: row.avatar_url || null,
      profileUrl: row.profile_url,
      countryCode: row.country_code || null,
      title: row.title || null,
      rapidRating: row.rapid_rating,
      blitzRating: row.blitz_rating,
      bulletRating: row.bullet_rating,
      rapidRank: row.rapid_rank,
      blitzRank: row.blitz_rank,
      bulletRank: row.bullet_rank,
      rapidRankDelta: calcDelta(row.prev_rapid_rank, row.rapid_rank),
      blitzRankDelta: calcDelta(row.prev_blitz_rank, row.blitz_rank),
      bulletRankDelta: calcDelta(row.prev_bullet_rank, row.bullet_rank),
      rapidDelta,
      blitzDelta,
      bulletDelta,
      rapidTotalDelta: calcDelta(row.rapid_rating, row.first_rapid),
      blitzTotalDelta: calcDelta(row.blitz_rating, row.first_blitz),
      bulletTotalDelta: calcDelta(row.bullet_rating, row.first_bullet),
      latestSnapshotDate: row.latest_snapshot_date || null,
      deltaRefDate: hasActiveSnap ? (hasPrevDay ? row.prev_snapshot_date : 'intraday') : null,
      firstDate: row.first_date || null,
      snapshotDays: row.snapshot_days || 0,
      syncedToday: row.latest_snapshot_date === todayDhaka,
      lastSyncedAt: row.last_synced_at,
      profileSyncedAt: row.profile_synced_at,
      createdAt: row.created_at,
    };
  });

  return {
    todayDhaka,
    activeDate,
    players,
    lastSync: syncRows[0] || null,
  };
}

/**
 * Returns full daily snapshot history for one player, ordered newest first, with per-day deltas.
 */
async function getPlayerHistory(username) {
  await ensureSchema();
  const sql = getSql();
  const normalized = String(username || '').trim().toLowerCase();

  const players = await sql.query(
    `SELECT id, username, display_name, avatar_url, profile_url, country_code, title,
            rapid_rating, blitz_rating, bullet_rating, last_synced_at, created_at
     FROM chess_players WHERE username = $1 LIMIT 1;`,
    [normalized]
  );
  if (!players.length) return null;

  const player = players[0];
  const snapshots = await sql.query(
    `SELECT id,
            TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS snapshot_date,
            start_rapid_rating,
            start_blitz_rating,
            start_bullet_rating,
            rapid_rating,
            blitz_rating,
            bullet_rating,
            synced_at
     FROM chess_rating_snapshots
     WHERE player_id = $1
     ORDER BY snapshot_date DESC;`,
    [player.id]
  );

  // Snapshots are newest -> oldest, so previous chronological day is snapshots[i + 1]
  const history = snapshots.map((snap, idx) => {
    const prev = snapshots[idx + 1];
    const rapidBase = prev ? prev.rapid_rating : snap.start_rapid_rating;
    const blitzBase = prev ? prev.blitz_rating : snap.start_blitz_rating;
    const bulletBase = prev ? prev.bullet_rating : snap.start_bullet_rating;

    return {
      snapshotDate: snap.snapshot_date,
      rapidRating: snap.rapid_rating,
      blitzRating: snap.blitz_rating,
      bulletRating: snap.bullet_rating,
      rapidDelta: calcDelta(snap.rapid_rating, rapidBase),
      blitzDelta: calcDelta(snap.blitz_rating, blitzBase),
      bulletDelta: calcDelta(snap.bullet_rating, bulletBase),
      syncedAt: snap.synced_at,
    };
  });

  return {
    player: {
      id: player.id,
      username: player.username,
      displayName: player.display_name || player.username,
      avatarUrl: player.avatar_url || null,
      profileUrl: player.profile_url,
      countryCode: player.country_code || null,
      title: player.title || null,
      rapidRating: player.rapid_rating,
      blitzRating: player.blitz_rating,
      bulletRating: player.bullet_rating,
      lastSyncedAt: player.last_synced_at,
      createdAt: player.created_at,
    },
    history,
  };
}

/**
 * Upserts a player's current ratings/profile and records today's daily snapshot.
 */
async function upsertPlayerAndSnapshot(bundle, snapshotDate = getDhakaDateString()) {
  await ensureSchema();
  const sql = getSql();

  const rows = await sql.query(
    `INSERT INTO chess_players (
       username, display_name, avatar_url, profile_url, country_code, title,
       rapid_rating, blitz_rating, bullet_rating,
       rapid_rd, blitz_rd, bullet_rd,
       last_synced_at, profile_synced_at
     ) VALUES (
       $1, $2, $3, $4, $5, $6,
       $7, $8, $9,
       $10, $11, $12,
       NOW(), CASE WHEN $13::boolean THEN NOW() ELSE NULL END
     )
     ON CONFLICT (username) DO UPDATE SET
       display_name = COALESCE(EXCLUDED.display_name, chess_players.display_name),
       avatar_url = CASE WHEN $13::boolean THEN EXCLUDED.avatar_url ELSE chess_players.avatar_url END,
       profile_url = COALESCE(EXCLUDED.profile_url, chess_players.profile_url),
       country_code = COALESCE(EXCLUDED.country_code, chess_players.country_code),
       title = CASE WHEN $13::boolean THEN EXCLUDED.title ELSE chess_players.title END,
       rapid_rating = EXCLUDED.rapid_rating,
       blitz_rating = EXCLUDED.blitz_rating,
       bullet_rating = EXCLUDED.bullet_rating,
       rapid_rd = EXCLUDED.rapid_rd,
       blitz_rd = EXCLUDED.blitz_rd,
       bullet_rd = EXCLUDED.bullet_rd,
       last_synced_at = NOW(),
       profile_synced_at = CASE WHEN $13::boolean THEN NOW() ELSE chess_players.profile_synced_at END
     RETURNING id, username, display_name, avatar_url, profile_url, rapid_rating, blitz_rating, bullet_rating, last_synced_at;`,
    [
      bundle.username,
      bundle.displayName,
      bundle.avatarUrl,
      bundle.profileUrl,
      bundle.countryCode,
      bundle.title,
      bundle.rapidRating,
      bundle.blitzRating,
      bundle.bulletRating,
      bundle.rapidRd,
      bundle.blitzRd,
      bundle.bulletRd,
      Boolean(bundle.profileFetched),
    ]
  );

  const player = rows[0];

  await sql.query(
    `INSERT INTO chess_rating_snapshots (
       player_id, snapshot_date,
       start_rapid_rating, start_blitz_rating, start_bullet_rating,
       rapid_rating, blitz_rating, bullet_rating, synced_at
     ) VALUES (
       $1, $2::date,
       $3, $4, $5,
       $3, $4, $5, NOW()
     )
     ON CONFLICT (player_id, snapshot_date) DO UPDATE SET
       start_rapid_rating = COALESCE(chess_rating_snapshots.start_rapid_rating, EXCLUDED.start_rapid_rating),
       start_blitz_rating = COALESCE(chess_rating_snapshots.start_blitz_rating, EXCLUDED.start_blitz_rating),
       start_bullet_rating = COALESCE(chess_rating_snapshots.start_bullet_rating, EXCLUDED.start_bullet_rating),
       rapid_rating = EXCLUDED.rapid_rating,
       blitz_rating = EXCLUDED.blitz_rating,
       bullet_rating = EXCLUDED.bullet_rating,
       synced_at = NOW();`,
    [
      player.id,
      snapshotDate,
      bundle.rapidRating,
      bundle.blitzRating,
      bundle.bulletRating,
    ]
  );

  return player;
}

/**
 * Deletes a tracked player (and cascaded daily snapshots) by username or numeric id.
 */
async function deletePlayer(identifier) {
  await ensureSchema();
  const sql = getSql();
  if (typeof identifier === 'number' || /^\d+$/.test(String(identifier))) {
    const rows = await sql.query(
      'DELETE FROM chess_players WHERE id = $1 RETURNING id, username;',
      [Number(identifier)]
    );
    return rows[0] || null;
  }
  const normalized = String(identifier || '').trim().toLowerCase();
  const rows = await sql.query(
    'DELETE FROM chess_players WHERE username = $1 RETURNING id, username;',
    [normalized]
  );
  return rows[0] || null;
}

/**
 * Lists players queued for sync (optionally filtering to those without today's snapshot).
 */
async function getPlayersForSync({ usernames = null, onlyUnsyncedToday = false, todayDhaka = getDhakaDateString() } = {}) {
  await ensureSchema();
  const sql = getSql();

  if (Array.isArray(usernames) && usernames.length > 0) {
    const clean = usernames.map((u) => String(u).trim().toLowerCase()).filter(Boolean);
    return sql.query(
      `SELECT id, username, display_name, avatar_url, profile_url, country_code, title, profile_synced_at, last_synced_at
       FROM chess_players
       WHERE username = ANY($1::text[])
       ORDER BY last_synced_at ASC NULLS FIRST, id ASC;`,
      [clean]
    );
  }

  if (onlyUnsyncedToday) {
    return sql.query(
      `SELECT p.id, p.username, p.display_name, p.avatar_url, p.profile_url, p.country_code, p.title, p.profile_synced_at, p.last_synced_at
       FROM chess_players p
       LEFT JOIN chess_rating_snapshots s
         ON s.player_id = p.id AND s.snapshot_date = $1::date
       WHERE s.id IS NULL
       ORDER BY p.last_synced_at ASC NULLS FIRST, p.id ASC;`,
      [todayDhaka]
    );
  }

  return sql.query(
    `SELECT id, username, display_name, avatar_url, profile_url, country_code, title, profile_synced_at, last_synced_at
     FROM chess_players
     ORDER BY last_synced_at ASC NULLS FIRST, id ASC;`
  );
}

async function createSyncRun(triggerType, playersTotal) {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql.query(
    `INSERT INTO chess_sync_runs (trigger_type, status, players_total)
     VALUES ($1, 'running', $2)
     RETURNING id, started_at;`,
    [triggerType, playersTotal]
  );
  return rows[0];
}

async function finishSyncRun(runId, { status, playersSynced, playersFailed, details }) {
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE chess_sync_runs
     SET status = $2,
         players_synced = $3,
         players_failed = $4,
         details = $5::jsonb,
         finished_at = NOW()
     WHERE id = $1
     RETURNING *;`,
    [runId, status, playersSynced, playersFailed, JSON.stringify(details || {})]
  );
  return rows[0];
}

module.exports = {
  getSql,
  ensureSchema,
  getDhakaDateString,
  listPlayersWithStats,
  getPlayerHistory,
  upsertPlayerAndSnapshot,
  deletePlayer,
  getPlayersForSync,
  createSyncRun,
  finishSyncRun,
};
