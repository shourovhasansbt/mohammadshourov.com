const {
  getDhakaDateString,
  listPlayersWithStats,
  getPlayerHistory,
  upsertPlayerAndSnapshot,
  deletePlayer,
  getPlayersForSync,
} = require('../lib/chess-db');
const { parseUsernamesInput, fetchPlayerBundle, sleep } = require('../lib/chess-api');
const { getDimondReport, addDimondUsernames, removeDimondUsername } = require('../lib/chess-dimond');
const { getGmReport, addGmUsernames, removeGmUsername } = require('../lib/chess-gm');
const { getDailyMatchDataset, collectMatchesBatch, getMultiDateMatchPanel } = require('../lib/chess-data');
const { handlePreflight, readJsonBody, isAdminAuthorized } = require('../lib/chess-http');

const MAX_ADD_PER_REQUEST = 30;

function summarizeFormat(players, ratingField, deltaField) {
  let ratedCount = 0;
  let leader = null;
  let topGainer = null;
  let topLoser = null;

  for (const p of players) {
    const rating = p[ratingField];
    const delta = p[deltaField];

    if (typeof rating === 'number') {
      ratedCount += 1;
      if (
        !leader ||
        rating > leader.rating ||
        (rating === leader.rating && p.username < leader.username)
      ) {
        leader = { username: p.username, displayName: p.displayName, rating };
      }
    }

    if (typeof delta === 'number' && delta > 0) {
      if (
        !topGainer ||
        delta > topGainer.delta ||
        (delta === topGainer.delta && (rating ?? -1) > (topGainer.rating ?? -1))
      ) {
        topGainer = { username: p.username, displayName: p.displayName, rating, delta };
      }
    }

    if (typeof delta === 'number' && delta < 0) {
      if (
        !topLoser ||
        delta < topLoser.delta ||
        (delta === topLoser.delta && (rating ?? -1) > (topLoser.rating ?? -1))
      ) {
        topLoser = { username: p.username, displayName: p.displayName, rating, delta };
      }
    }
  }

  return { ratedCount, leader, topGainer, topLoser };
}

function computeSummary(players, activeDate) {
  let syncedTodayCount = 0;
  let todayMatchesSum = 0;
  let todayMatchesSyncedCount = 0;
  let playedTodayCount = 0;
  for (const p of players) {
    if (p.syncedToday) syncedTodayCount += 1;
    if (typeof p.todayMatches === 'number') {
      todayMatchesSum += p.todayMatches;
      todayMatchesSyncedCount += 1;
      if (p.todayMatches > 0) playedTodayCount += 1;
    }
  }

  const rapid = summarizeFormat(players, 'rapidRating', 'rapidDelta');
  const blitz = summarizeFormat(players, 'blitzRating', 'blitzDelta');
  const bullet = summarizeFormat(players, 'bulletRating', 'bulletDelta');

  return {
    totalPlayers: players.length,
    syncedTodayCount,
    activeDate,
    todayMatchesSum,
    todayMatchesSyncedCount,
    playedTodayCount,
    topRapid: rapid.leader
      ? { username: rapid.leader.username, displayName: rapid.leader.displayName, rapidRating: rapid.leader.rating }
      : null,
    formats: { rapid, blitz, bullet },
  };
}

async function handleGet(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const username = url.searchParams.get('username');
  const dimond = url.searchParams.get('dimond') === '1';
  const fresh = url.searchParams.get('fresh') === '1';

  if (dimond) {
    if (fresh) {
      res.setHeader('Cache-Control', 'no-store');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=60');
    }
    const targetDate = url.searchParams.get('date');
    const report = await getDimondReport(targetDate);
    return res.status(200).json(report);
  }

  if (url.searchParams.get('gm') === '1') {
    const rawUsersParam = url.searchParams.get('usernames');
    const subsetUsernames = rawUsersParam
      ? rawUsersParam.split(',').map((s) => s.trim()).filter(Boolean)
      : null;
    if (fresh || subsetUsernames) {
      res.setHeader('Cache-Control', 'no-store');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=30');
    }
    const targetDate = url.searchParams.get('date');
    const report = await getGmReport(targetDate, { usernames: subsetUsernames, fresh });
    return res.status(200).json(report);
  }

  if (url.searchParams.get('data') === '1') {
    res.setHeader('Cache-Control', 'no-store');
    const fromDate = url.searchParams.get('from');
    const toDate = url.searchParams.get('to');
    if (fromDate || toDate) {
      const panel = await getMultiDateMatchPanel(fromDate, toDate);
      return res.status(200).json(panel);
    }
    const targetDate = url.searchParams.get('date');
    const dataset = await getDailyMatchDataset(targetDate);
    return res.status(200).json(dataset);
  }

  if (username) {
    res.setHeader('Cache-Control', 'no-store');
    const data = await getPlayerHistory(username);
    if (!data) {
      return res.status(404).json({ ok: false, error: 'Player not found in tracker.' });
    }
    return res.status(200).json({ ok: true, ...data });
  }

  if (fresh) {
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=120');
  }

  const { todayDhaka, activeDate, players, lastSync } = await listPlayersWithStats();
  return res.status(200).json({
    ok: true,
    todayDhaka,
    activeDate,
    summary: computeSummary(players, activeDate),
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
  const countryFilter =
    typeof body.countryFilter === 'string' && body.countryFilter.trim()
      ? body.countryFilter.trim().toUpperCase()
      : null;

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
        const bundle = await fetchPlayerBundle(uname, {
          includeProfile: true,
          countryFilter,
          snapshotDate: todayDhaka,
        });
        if (bundle.skippedCountry) {
          results[idx] = {
            username: bundle.username,
            status: 'skipped_country',
            countryCode: bundle.countryCode,
          };
          await sleep(60);
          continue;
        }
        const wasExisting = existingSet.has(bundle.username) || existingSet.has(uname);
        const saved = await upsertPlayerAndSnapshot(bundle, todayDhaka);
        results[idx] = {
          username: saved.username,
          displayName: saved.display_name || saved.username,
          status: wasExisting ? 'updated' : 'added',
          rapidRating: saved.rapid_rating,
          blitzRating: saved.blitz_rating,
          bulletRating: saved.bullet_rating,
          totalMatches: saved.total_matches ?? null,
          todayMatches: saved.today_matches ?? null,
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
  const skippedCountryCount = results.filter((r) => r.status === 'skipped_country').length;
  const failedCount = results.filter((r) => r.status === 'failed').length;

  return res.status(200).json({
    ok: true,
    todayDhaka,
    addedCount,
    updatedCount,
    skippedCountryCount,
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

  try {
    if (req.method === 'GET') {
      return await handleGet(req, res);
    }

    res.setHeader('Cache-Control', 'no-store');

    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    const body = await readJsonBody(req);
    const action = String(body.action || 'add').toLowerCase();

    if (action === 'collect_matches') {
      const result = await collectMatchesBatch({
        date: body.date,
        usernames: body.usernames,
        forceRefresh: Boolean(body.forceRefresh),
      });
      return res.status(200).json(result);
    }

    if (action === 'dimond_add') {
      const rawInput = body.usernames !== undefined ? body.usernames : body.username;
      const result = await addDimondUsernames(rawInput);
      return res.status(200).json(result);
    }

    if (action === 'dimond_remove') {
      const result = await removeDimondUsername(body.username);
      return res.status(200).json(result);
    }

    if (action === 'gm_add') {
      const rawInput = body.usernames !== undefined ? body.usernames : body.username;
      const result = await addGmUsernames(rawInput);
      return res.status(200).json(result);
    }

    if (action === 'gm_remove') {
      const result = await removeGmUsername(body.username);
      return res.status(200).json(result);
    }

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
    const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
    return res.status(status).json({
      ok: false,
      error: err.message || 'Internal server error',
    });
  }
};
