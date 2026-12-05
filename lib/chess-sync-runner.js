const {
  getDhakaDateString,
  getPlayersForSync,
  upsertPlayerAndSnapshot,
  createSyncRun,
  finishSyncRun,
} = require('./chess-db');
const { fetchPlayerBundle, sleep } = require('./chess-api');

const PROFILE_REFRESH_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function needsProfileRefresh(player, forceProfileRefresh) {
  if (forceProfileRefresh) return true;
  if (!player.profile_synced_at) return true;
  const age = Date.now() - new Date(player.profile_synced_at).getTime();
  return !Number.isFinite(age) || age > PROFILE_REFRESH_AGE_MS;
}

/**
 * Syncs a list of queued DB players against Chess.com API with polite concurrency and a time budget.
 */
async function runPlayerSync({
  triggerType = 'manual',
  usernames = null,
  onlyUnsyncedToday = false,
  forceProfileRefresh = false,
  concurrency = 2,
  staggerMs = 120,
  timeBudgetMs = 48000,
  recordRun = true,
} = {}) {
  const startedMs = Date.now();
  const todayDhaka = getDhakaDateString();
  const queue = await getPlayersForSync({ usernames, onlyUnsyncedToday, todayDhaka });

  if (queue.length === 0) {
    return {
      todayDhaka,
      total: 0,
      synced: 0,
      failed: 0,
      skippedBudget: 0,
      results: [],
      durationMs: Date.now() - startedMs,
    };
  }

  const run = recordRun ? await createSyncRun(triggerType, queue.length) : null;

  let nextIndex = 0;
  let synced = 0;
  let failed = 0;
  let skippedBudget = 0;
  const results = [];

  async function worker(workerIdx) {
    if (workerIdx > 0 && staggerMs > 0) {
      await sleep(workerIdx * staggerMs);
    }

    while (true) {
      if (Date.now() - startedMs >= timeBudgetMs) {
        return;
      }
      const idx = nextIndex;
      nextIndex += 1;
      if (idx >= queue.length) {
        return;
      }

      const player = queue[idx];
      try {
        const includeProfile = needsProfileRefresh(player, forceProfileRefresh);
        const bundle = await fetchPlayerBundle(player.username, {
          includeProfile,
          existing: player,
          snapshotDate: todayDhaka,
        });
        await upsertPlayerAndSnapshot(bundle, todayDhaka);
        synced += 1;
        results.push({
          username: player.username,
          ok: true,
          rapidRating: bundle.rapidRating,
          blitzRating: bundle.blitzRating,
          bulletRating: bundle.bulletRating,
          totalMatches: bundle.totalMatches,
          todayMatches: bundle.todayMatches,
        });
      } catch (err) {
        failed += 1;
        results.push({
          username: player.username,
          ok: false,
          error: err.message || 'Sync failed',
          code: err.code || 'ERROR',
        });
      }

      if (staggerMs > 0) {
        await sleep(staggerMs);
      }
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, queue.length));
  await Promise.all(Array.from({ length: workerCount }, (_, i) => worker(i)));

  skippedBudget = Math.max(0, queue.length - synced - failed);
  const status =
    skippedBudget > 0 ? 'partial' : failed > 0 && synced === 0 ? 'failed' : failed > 0 ? 'completed_with_errors' : 'completed';

  if (run) {
    const failedItems = results.filter((r) => !r.ok).slice(0, 20);
    await finishSyncRun(run.id, {
      status,
      playersSynced: synced,
      playersFailed: failed,
      details: {
        todayDhaka,
        skippedBudget,
        failedPlayers: failedItems,
      },
    });
  }

  return {
    todayDhaka,
    status,
    total: queue.length,
    synced,
    failed,
    skippedBudget,
    results,
    durationMs: Date.now() - startedMs,
  };
}

module.exports = {
  runPlayerSync,
};
