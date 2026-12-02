const {
  handlePreflight,
  readJsonBody,
  extractBearer,
  getRequestUrl,
} = require('../lib/stock-http');
const {
  ASSET_MAP,
  getPriceAt,
  getAllQuotes,
  getCandles,
  fetchLiveSpotAnchors,
} = require('../lib/stock-market');
const {
  getSql,
  ensureSchema,
  getAnchorsMap,
  saveMarketAnchors,
  authenticateToken,
  executeMarketBuy,
  executeMarketSell,
  placeLimitOrder,
  cancelOpenOrder,
  checkAndExecuteOpenOrders,
  setPositionSlTp,
  updateUserBalance,
  resetUserAccount,
  toggleWatchlistSymbol,
  getUserTradingState,
  getLeaderboard,
  recordEquitySnapshot,
} = require('../lib/stock-db');

function serializeAnchors(anchorsMap) {
  const out = {};
  for (const [sym, val] of anchorsMap.entries()) {
    out[sym] = {
      anchorPrice: val.anchorPrice,
      source: val.source,
      updatedAtMs: val.updatedAtMs,
    };
  }
  return out;
}

async function handleGet(req, res) {
  const url = getRequestUrl(req);
  const action = (url.searchParams.get('action') || 'bundle').toLowerCase();
  const symbol = (url.searchParams.get('symbol') || 'AAPL').toUpperCase();
  const timeframe = url.searchParams.get('timeframe') || '5m';
  const count = Number(url.searchParams.get('count') || 90);

  let anchorsMap = await getAnchorsMap();
  if (anchorsMap.size === 0 && action === 'bundle') {
    try {
      const updates = await fetchLiveSpotAnchors();
      if (updates.length > 0) {
        await saveMarketAnchors(updates);
        anchorsMap = await getAnchorsMap();
      }
    } catch (_) {
      // Fallback to calibrated basePrices
    }
  }
  const nowMs = Date.now();

  if (action === 'candles') {
    const candleData = getCandles(symbol, timeframe, count, nowMs, anchorsMap);
    if (!candleData) {
      return res.status(404).json({ ok: false, error: 'Symbol not found' });
    }
    return res.status(200).json({
      ok: true,
      serverNow: nowMs,
      ...candleData,
    });
  }

  const token = extractBearer(req);
  const user = token ? await authenticateToken(token) : null;

  if (action === 'leaderboard') {
    const leaderboard = await getLeaderboard(anchorsMap, user ? user.id : null);
    return res.status(200).json({
      ok: true,
      serverNow: nowMs,
      leaderboard,
    });
  }

  const quotes = getAllQuotes(nowMs, anchorsMap);

  if (action === 'quotes') {
    return res.status(200).json({
      ok: true,
      serverNow: nowMs,
      quotes,
      anchors: serializeAnchors(anchorsMap),
    });
  }

  // Full initial bundle (quotes + candles + optional user state + leaderboard)
  const candleData = ASSET_MAP.has(symbol)
    ? getCandles(symbol, timeframe, count, nowMs, anchorsMap)
    : getCandles('AAPL', timeframe, count, nowMs, anchorsMap);

  let state = null;
  if (user) {
    state = await getUserTradingState(user.id, anchorsMap);
  }

  const includeLeaderboard = url.searchParams.get('leaderboard') === '1';
  const leaderboard = includeLeaderboard
    ? await getLeaderboard(anchorsMap, user ? user.id : null)
    : undefined;

  return res.status(200).json({
    ok: true,
    serverNow: nowMs,
    quotes,
    anchors: serializeAnchors(anchorsMap),
    candles: candleData,
    state,
    leaderboard,
  });
}

async function handlePost(req, res) {
  const body = await readJsonBody(req);
  const action = String(body.action || '').toLowerCase();

  if (action === 'sync_live_prices') {
    const anchorsMap = await getAnchorsMap();
    // Rate-limit upstream live fetches to once per 20 seconds globally
    let latestAnchorMs = 0;
    for (const a of anchorsMap.values()) {
      if (a.updatedAtMs > latestAnchorMs) latestAnchorMs = a.updatedAtMs;
    }

    let syncedCount = 0;
    let freshAnchors = anchorsMap;
    if (Date.now() - latestAnchorMs > 20000) {
      const updates = await fetchLiveSpotAnchors();
      syncedCount = await saveMarketAnchors(updates);
      if (syncedCount > 0) {
        freshAnchors = await getAnchorsMap();
      }
    }

    const nowMs = Date.now();
    return res.status(200).json({
      ok: true,
      serverNow: nowMs,
      syncedCount,
      quotes: getAllQuotes(nowMs, freshAnchors),
      anchors: serializeAnchors(freshAnchors),
    });
  }

  const token = extractBearer(req) || body.token;
  if (!token) {
    return res.status(401).json({ ok: false, error: 'Please log in first.' });
  }
  const user = await authenticateToken(token);
  if (!user) {
    return res.status(401).json({ ok: false, error: 'Session expired. Please sign in again.' });
  }

  await ensureSchema();
  const anchorsMap = await getAnchorsMap();
  const sql = getSql();
  const nowMs = Date.now();

  if (action === 'buy') {
    const symbol = String(body.symbol || '').toUpperCase();
    const orderType = String(body.orderType || 'MARKET').toUpperCase();
    const qty = Number(body.qty);

    if (orderType === 'LIMIT') {
      const order = await placeLimitOrder(user.id, {
        symbol,
        side: 'BUY',
        qty,
        limitPrice: Number(body.limitPrice),
        note: body.note,
      });
      const state = await getUserTradingState(user.id, anchorsMap);
      return res.status(200).json({ ok: true, serverNow: nowMs, order, state });
    }

    const livePrice = getPriceAt(symbol, nowMs, anchorsMap);
    if (!livePrice) {
      return res.status(404).json({ ok: false, error: 'Symbol not found.' });
    }
    const execution = await executeMarketBuy(user.id, {
      symbol,
      qty,
      price: livePrice,
      stopLoss: body.stopLoss ?? null,
      takeProfit: body.takeProfit ?? null,
      note: body.note,
    });
    await recordEquitySnapshot(sql, user.id, anchorsMap);
    const state = await getUserTradingState(user.id, anchorsMap);
    return res.status(200).json({ ok: true, serverNow: nowMs, execution, state });
  }

  if (action === 'sell') {
    const symbol = String(body.symbol || '').toUpperCase();
    const orderType = String(body.orderType || 'MARKET').toUpperCase();
    const qty = Number(body.qty);
    const closeAll = Boolean(body.closeAll);

    if (orderType === 'LIMIT') {
      const order = await placeLimitOrder(user.id, {
        symbol,
        side: 'SELL',
        qty,
        limitPrice: Number(body.limitPrice),
        note: body.note,
      });
      const state = await getUserTradingState(user.id, anchorsMap);
      return res.status(200).json({ ok: true, serverNow: nowMs, order, state });
    }

    const livePrice = getPriceAt(symbol, nowMs, anchorsMap);
    if (!livePrice) {
      return res.status(404).json({ ok: false, error: 'Symbol not found.' });
    }
    const execution = await executeMarketSell(user.id, {
      symbol,
      qty,
      price: livePrice,
      closeAll,
      orderType: 'MARKET',
      note: body.note,
    });
    await recordEquitySnapshot(sql, user.id, anchorsMap);
    const state = await getUserTradingState(user.id, anchorsMap);
    return res.status(200).json({ ok: true, serverNow: nowMs, execution, state });
  }

  if (action === 'cancel_order') {
    const cancelled = await cancelOpenOrder(user.id, body.orderId);
    const state = await getUserTradingState(user.id, anchorsMap);
    return res.status(200).json({ ok: true, serverNow: nowMs, cancelled, state });
  }

  if (action === 'check_orders') {
    const executions = await checkAndExecuteOpenOrders(user.id, anchorsMap);
    const state = await getUserTradingState(user.id, anchorsMap);
    return res.status(200).json({ ok: true, serverNow: nowMs, executions, state });
  }

  if (action === 'set_sl_tp') {
    const updated = await setPositionSlTp(user.id, {
      symbol: body.symbol,
      stopLoss: body.stopLoss ?? null,
      takeProfit: body.takeProfit ?? null,
    });
    const state = await getUserTradingState(user.id, anchorsMap);
    return res.status(200).json({ ok: true, serverNow: nowMs, position: updated, state });
  }

  if (action === 'update_balance') {
    const newBalance = await updateUserBalance(user.id, body.amount, anchorsMap);
    const state = await getUserTradingState(user.id, anchorsMap);
    return res.status(200).json({ ok: true, serverNow: nowMs, balance: newBalance, state });
  }

  if (action === 'reset_account') {
    const newBalance = await resetUserAccount(user.id, body.startingBalance);
    const state = await getUserTradingState(user.id, anchorsMap);
    return res.status(200).json({ ok: true, serverNow: nowMs, balance: newBalance, state });
  }

  if (action === 'toggle_watchlist') {
    const resWatch = await toggleWatchlistSymbol(user.id, body.symbol);
    return res.status(200).json({ ok: true, ...resWatch });
  }

  return res.status(400).json({ ok: false, error: `Unsupported action: ${action}` });
}

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      return await handleGet(req, res);
    }
    if (req.method === 'POST') {
      return await handlePost(req, res);
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    const code = Number(err.statusCode) || 500;
    if (code >= 500) {
      console.error('stock api error:', err);
    }
    return res.status(code).json({
      ok: false,
      error: err.message || 'Server error',
    });
  }
};
