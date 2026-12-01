const { runPlayerSync } = require('../lib/chess-sync-runner');
const { handlePreflight, isCronAuthorized } = require('../lib/chess-http');

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (!isCronAuthorized(req)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized cron trigger.' });
  }

  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const forceAll = url.searchParams.get('force') === '1';

    const summary = await runPlayerSync({
      triggerType: 'cron',
      onlyUnsyncedToday: !forceAll,
      forceProfileRefresh: false,
      concurrency: 2,
      staggerMs: 130,
      timeBudgetMs: 50000,
      recordRun: true,
    });

    return res.status(200).json({ ok: true, ...summary });
  } catch (err) {
    console.error('chess-cron error:', err);
    return res.status(500).json({
      ok: false,
      error: err.message || 'Cron sync failed',
    });
  }
};
