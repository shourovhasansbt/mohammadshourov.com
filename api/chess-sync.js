const { runPlayerSync } = require('../lib/chess-sync-runner');
const { handlePreflight, readJsonBody, isAdminAuthorized } = require('../lib/chess-http');

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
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

    const usernames = Array.isArray(body.usernames) && body.usernames.length > 0
      ? body.usernames
      : (typeof body.username === 'string' && body.username.trim() ? [body.username.trim()] : null);

    const recordRun = body.recordRun !== false;
    const forceProfileRefresh = Boolean(body.refreshProfiles);

    const summary = await runPlayerSync({
      triggerType: 'manual',
      usernames,
      onlyUnsyncedToday: Boolean(body.onlyUnsyncedToday),
      forceProfileRefresh,
      concurrency: 2,
      staggerMs: 120,
      timeBudgetMs: 48000,
      recordRun,
    });

    return res.status(200).json({ ok: true, ...summary });
  } catch (err) {
    console.error('chess-sync error:', err);
    return res.status(500).json({
      ok: false,
      error: err.message || 'Sync failed',
    });
  }
};
