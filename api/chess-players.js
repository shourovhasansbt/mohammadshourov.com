const {
  getDhakaDateString,
  listPlayersWithStats,
  getPlayerHistory,
  upsertPlayerAndSnapshot,
  deletePlayer,
  getPlayersForSync,
} = require('../lib/chess-db');
const { parseUsernamesInput, fetchPlayerBundle, sleep } = require('../lib/chess-api');
const { handlePreflight, readJsonBody, isAdminAuthorized } = require('../lib/chess-http');

const MAX_ADD_PER_REQUEST = 30;

function computeSummary(players) {
  let syncedTodayCount = 0;
  let topRapid = null;
  let topGainer = null;

  for (const p of players) {
    if (p.syncedToday) syncedTodayCount += 1;
    if (p.rapidRating !== null && (!topRapid || p.rapidRating > topRapid.rapidRating)) {
      topRapid = { username: p.username, displayName: p.displayName, rapidRating: p.rapidRating };
    }
    const deltas = [p.rapidDelta, p.blitzDelta, p.bulletDelta].filter((d) => typeof d === 'number');
    const bestPlayerDelta = deltas.length ? Math.max(...deltas) : null;
    if (bestPlayerDelta !== null && bestPlayerDelta > 0 && (!topGainer || bestPlayerDelta > topGainer.delta)) {
      topGainer = { username: p.username, displayName: p.displayName, delta: bestPlayerDelta };
    }
  }

  return {
    totalPlayers: players.length,
    syncedTodayCount,
    topRapid,
    topGainer,
  };
}

async function handleGet(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const username = url.searchParams.get('username');

  if (username) {
    const data = await getPlayerHistory(username);
    if (!data) {
      return res.status(404).json({ ok: false, error: 'Player not found in tracker.' });
    }
    return res.status(200).json({ ok: true, ...data });
  }

  const { todayDhaka, players, lastSync } = await listPlayersWithStats();
  return res.status(200).json({
    ok: true,
    todayDhaka,
    summary: computeSummary(players),
    lastSync,
    players,
  });
}

async function handleAddPlayers(body, res) {
  const rawInput = body.usernames !== undefined ? body.usernames : body.username;
  const { valid, invalid } = parseUsernamesInput(rawInput);

  if (valid.length === 0) {
    return res.status(400).json({
      ok: false,
      error: invalid.length
        ? `Invalid Chess.com username(s): ${invalid.join(', ')}`
        : 'Please enter at least one Chess.com username.',
      invalid,
    });
  }

  if (valid.length > MAX_ADD_PER_REQUEST) {
    return res.status(400).json({
      ok: false,
      error: `Please add at most ${MAX_ADD_PER_REQUEST} usernames per request.`,
    });
  }

  const todayDhaka = getDhakaDateString();
  const existingRows = await getPlayersForSync({ usernames: valid });
  const existingSet = new Set(existingRows.map((r) => r.username));

  const results = new Array(valid.length);
  let nextIdx = 0;
  const workerCount = Math.min(3, valid.length);

  async function addWorker(workerIdx) {
    if (workerIdx > 0) await sleep(workerIdx * 80);
    while (true) {
      const idx = nextIdx;
      nextIdx += 1;
      if (idx >= valid.length) return;
      const uname = valid[idx];
      try {
        const bundle = await fetchPlayerBundle(uname, { includeProfile: true });
        const wasExisting = existingSet.has(bundle.username) || existingSet.has(uname);
        const saved = await upsertPlayerAndSnapshot(bundle, todayDhaka);
        results[idx] = {
          username: saved.username,
          displayName: saved.display_name || saved.username,
          status: wasExisting ? 'updated' : 'added',
          rapidRating: saved.rapid_rating,
          blitzRating: saved.blitz_rating,
          bulletRating: saved.bullet_rating,
        };
      } catch (err) {
        results[idx] = {
          username: uname,
          status: 'failed',
          error: err.message || 'Failed to fetch player from Chess.com',
          code: err.code || 'ERROR',
        };
      }
      await sleep(80);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, (_, i) => addWorker(i)));

  const addedCount = results.filter((r) => r.status === 'added').length;
  const updatedCount = results.filter((r) => r.status === 'updated').length;
  const failedCount = results.filter((r) => r.status === 'failed').length;

  return res.status(200).json({
    ok: true,
    todayDhaka,
    addedCount,
    updatedCount,
    failedCount,
    invalid,
    results,
  });
}

async function handleDeletePlayer(body, res) {
  const identifier = body.id !== undefined ? body.id : body.username;
  if (!identifier) {
    return res.status(400).json({ ok: false, error: 'Missing player username or id.' });
  }
  const deleted = await deletePlayer(identifier);
  if (!deleted) {
    return res.status(404).json({ ok: false, error: 'Player not found.' });
  }
  return res.status(200).json({ ok: true, deleted });
}

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      return await handleGet(req, res);
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    const body = await readJsonBody(req);
    const auth = isAdminAuthorized(req, body);
    if (!auth.configured) {
      return res.status(500).json({
        ok: false,
        error: 'CHESS_ADMIN_PASSCODE is not configured on the server.',
      });
    }
    if (!auth.authorized) {
      return res.status(401).json({
        ok: false,
        error: 'Invalid admin passcode.',
      });
    }

    const action = String(body.action || 'add').toLowerCase();
    if (action === 'verify') {
      return res.status(200).json({ ok: true, authorized: true });
    }
    if (action === 'delete' || action === 'remove') {
      return await handleDeletePlayer(body, res);
    }
    if (action === 'add') {
      return await handleAddPlayers(body, res);
    }

    return res.status(400).json({ ok: false, error: `Unsupported action: ${action}` });
  } catch (err) {
    console.error('chess-players error:', err);
    return res.status(500).json({
      ok: false,
      error: err.message || 'Internal server error',
    });
  }
};
