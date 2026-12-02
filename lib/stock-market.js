/**
 * Deterministic 24/7 Multi-Asset Market Simulator with Optional Live Anchor Sync.
 * Guarantees consistent live prices & OHLCV candles across server, DB, and multiplayer clients.
 */

const ASSETS = [
  // US Tech & Growth Stocks
  { symbol: 'AAPL', name: 'Apple Inc.', category: 'stock', sector: 'Consumer Tech', basePrice: 351.98, vol: 0.013, marketCap: '5.10T', decimals: 2, binancePair: null, yahooSymbol: 'AAPL' },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', category: 'stock', sector: 'Semiconductors', basePrice: 152.73, vol: 0.024, marketCap: '3.74T', decimals: 2, binancePair: null, yahooSymbol: 'NVDA' },
  { symbol: 'MSFT', name: 'Microsoft Corp.', category: 'stock', sector: 'Cloud & AI', basePrice: 475.90, vol: 0.012, marketCap: '3.54T', decimals: 2, binancePair: null, yahooSymbol: 'MSFT' },
  { symbol: 'TSLA', name: 'Tesla Inc.', category: 'stock', sector: 'EV & Robotics', basePrice: 427.72, vol: 0.029, marketCap: '1.37T', decimals: 2, binancePair: null, yahooSymbol: 'TSLA' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', category: 'stock', sector: 'Search & AI', basePrice: 292.49, vol: 0.015, marketCap: '3.56T', decimals: 2, binancePair: null, yahooSymbol: 'GOOGL' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'stock', sector: 'E-Commerce', basePrice: 261.57, vol: 0.016, marketCap: '2.76T', decimals: 2, binancePair: null, yahooSymbol: 'AMZN' },
  { symbol: 'META', name: 'Meta Platforms', category: 'stock', sector: 'Social & AI', basePrice: 643.74, vol: 0.018, marketCap: '1.62T', decimals: 2, binancePair: null, yahooSymbol: 'META' },
  { symbol: 'AMD', name: 'AMD Inc.', category: 'stock', sector: 'Semiconductors', basePrice: 465.42, vol: 0.025, marketCap: '754B', decimals: 2, binancePair: null, yahooSymbol: 'AMD' },
  { symbol: 'NFLX', name: 'Netflix Inc.', category: 'stock', sector: 'Streaming', basePrice: 60.11, vol: 0.019, marketCap: '258B', decimals: 2, binancePair: null, yahooSymbol: 'NFLX' },
  { symbol: 'PLTR', name: 'Palantir Tech', category: 'stock', sector: 'Enterprise AI', basePrice: 182.79, vol: 0.032, marketCap: '418B', decimals: 2, binancePair: null, yahooSymbol: 'PLTR' },

  // Crypto 24/7
  { symbol: 'BTC', name: 'Bitcoin', category: 'crypto', sector: 'Layer 1 Crypto', basePrice: 59688.17, vol: 0.022, marketCap: '1.18T', decimals: 2, binancePair: 'BTCUSDT', yahooSymbol: 'BTC-USD' },
  { symbol: 'ETH', name: 'Ethereum', category: 'crypto', sector: 'Smart Contracts', basePrice: 1675.28, vol: 0.027, marketCap: '202B', decimals: 2, binancePair: 'ETHUSDT', yahooSymbol: 'ETH-USD' },
  { symbol: 'SOL', name: 'Solana', category: 'crypto', sector: 'High-Speed L1', basePrice: 72.57, vol: 0.035, marketCap: '35B', decimals: 2, binancePair: 'SOLUSDT', yahooSymbol: 'SOL-USD' },
  { symbol: 'BNB', name: 'BNB Chain', category: 'crypto', sector: 'Exchange L1', basePrice: 565.32, vol: 0.024, marketCap: '82B', decimals: 2, binancePair: 'BNBUSDT', yahooSymbol: 'BNB-USD' },

  // ETFs & Commodities
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF', category: 'etf', sector: 'Index ETF', basePrice: 740.53, vol: 0.008, marketCap: '720B', decimals: 2, binancePair: null, yahooSymbol: 'SPY' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', category: 'etf', sector: 'Nasdaq 100 ETF', basePrice: 668.77, vol: 0.011, marketCap: '380B', decimals: 2, binancePair: null, yahooSymbol: 'QQQ' },
  { symbol: 'GLD', name: 'SPDR Gold Trust', category: 'etf', sector: 'Gold Commodity', basePrice: 335.64, vol: 0.009, marketCap: '96B', decimals: 2, binancePair: null, yahooSymbol: 'GLD' },

  // Bangladesh Blue-Chip Demo ADRs (USD denominated for unified multi-asset portfolio)
  { symbol: 'GP', name: 'Grameenphone Ltd.', category: 'bd', sector: 'DSE · Telecom', basePrice: 2.86, vol: 0.014, marketCap: '$3.86B', decimals: 3, binancePair: null, yahooSymbol: null },
  { symbol: 'SQURPHARMA', name: 'Square Pharma', category: 'bd', sector: 'DSE · Pharma', basePrice: 1.94, vol: 0.012, marketCap: '$1.72B', decimals: 3, binancePair: null, yahooSymbol: null },
  { symbol: 'BRACBANK', name: 'BRAC Bank PLC', category: 'bd', sector: 'DSE · Banking', basePrice: 0.48, vol: 0.016, marketCap: '$0.85B', decimals: 4, binancePair: null, yahooSymbol: null },
];

const ASSET_MAP = new Map(ASSETS.map((a) => [a.symbol, a]));

const TIMEFRAME_MS = {
  '1m': 60 * 1000,
  '5m': 5 * 60 * 1000,
  '15m': 15 * 60 * 1000,
  '1H': 60 * 60 * 1000,
  '1D': 24 * 60 * 60 * 1000,
};

function hashStringInt(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededUnit(symbolHash, scaleId, nodeIdx) {
  let x = (symbolHash ^ Math.imul(scaleId, 374761393) ^ Math.imul(nodeIdx, 668265263)) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return (x / 4294967295) * 2 - 1; // [-1, 1]
}

function smoothNoise(symbolHash, scaleId, tSec, periodSec) {
  const pos = tSec / periodSec;
  const idx0 = Math.floor(pos);
  const frac = pos - idx0;
  const u = frac * frac * (3 - 2 * frac); // smoothstep
  const v0 = seededUnit(symbolHash, scaleId, idx0);
  const v1 = seededUnit(symbolHash, scaleId, idx0 + 1);
  return v0 + (v1 - v0) * u;
}

function roundToAsset(val, asset) {
  const factor = Math.pow(10, asset.decimals || 2);
  return Math.round(val * factor) / factor;
}

/**
 * Computes raw unanchored simulated multiplier & price for an asset at timestamp `tsMs`.
 */
function computeRawPrice(asset, tsMs) {
  const tSec = Math.floor(tsMs / 2000) * 2; // crisp 2-second ticks
  const sh = hashStringInt(asset.symbol);
  const v = asset.vol;

  const macro = smoothNoise(sh, 11, tSec, 21600) * (v * 2.6); // 6h swing
  const swing = smoothNoise(sh, 23, tSec, 2700) * (v * 1.5);  // 45m swing
  const intra = smoothNoise(sh, 37, tSec, 300) * (v * 0.85);  // 5m trend
  const micro = smoothNoise(sh, 53, tSec, 30) * (v * 0.35);   // 30s wave
  const pulse = seededUnit(sh, 71, Math.floor(tSec / 2)) * (v * 0.14); // 2s tick

  const logReturn = macro + swing + intra + micro + pulse;
  return asset.basePrice * Math.exp(logReturn);
}

/**
 * Computes live price respecting any database-persisted real market anchor.
 */
function getPriceAt(assetOrSymbol, tsMs = Date.now(), anchorsMap = null) {
  const asset = typeof assetOrSymbol === 'string' ? ASSET_MAP.get(assetOrSymbol.toUpperCase()) : assetOrSymbol;
  if (!asset) return null;

  const rawNow = computeRawPrice(asset, tsMs);
  const anchor = anchorsMap ? anchorsMap.get(asset.symbol) : null;

  if (anchor && anchor.anchorPrice > 0 && anchor.updatedAtMs > 0) {
    const rawAnchor = computeRawPrice(asset, anchor.updatedAtMs);
    if (rawAnchor > 0) {
      const scaled = anchor.anchorPrice * (rawNow / rawAnchor);
      return Math.max(0.0001, roundToAsset(scaled, asset));
    }
  }

  return Math.max(0.0001, roundToAsset(rawNow, asset));
}

function getAllQuotes(tsMs = Date.now(), anchorsMap = null) {
  const oneDayAgoMs = tsMs - 24 * 60 * 60 * 1000;
  const quotes = [];

  for (const asset of ASSETS) {
    const price = getPriceAt(asset, tsMs, anchorsMap);
    const prev24h = getPriceAt(asset, oneDayAgoMs, anchorsMap);
    const change = price - prev24h;
    const changePct = prev24h > 0 ? (change / prev24h) * 100 : 0;

    // Sample 24 points over last 24h for realistic high/low & mini sparkline
    let high24h = Math.max(price, prev24h);
    let low24h = Math.min(price, prev24h);
    const sparkline = [];
    const samples = 18;
    for (let i = samples; i >= 1; i--) {
      const samplePrice = getPriceAt(asset, tsMs - i * ((24 * 60 * 60 * 1000) / samples), anchorsMap);
      if (samplePrice > high24h) high24h = samplePrice;
      if (samplePrice < low24h) low24h = samplePrice;
      sparkline.push(samplePrice);
    }
    sparkline.push(price);

    const sh = hashStringInt(asset.symbol);
    const volSeed = Math.abs(seededUnit(sh, 99, Math.floor(tsMs / 60000)));
    const volume24h = Math.round((asset.category === 'crypto' ? 850000 : 14000000) * (0.6 + volSeed * 0.9));

    const anchor = anchorsMap ? anchorsMap.get(asset.symbol) : null;
    quotes.push({
      symbol: asset.symbol,
      name: asset.name,
      category: asset.category,
      sector: asset.sector,
      marketCap: asset.marketCap,
      decimals: asset.decimals,
      price,
      prev24h: roundToAsset(prev24h, asset),
      change: roundToAsset(change, asset),
      changePct: Number(changePct.toFixed(2)),
      high24h: roundToAsset(high24h, asset),
      low24h: roundToAsset(low24h, asset),
      volume24h,
      sparkline,
      source: anchor ? anchor.source : 'sim-engine',
    });
  }

  return quotes;
}

function getCandles(symbol, timeframe = '5m', count = 90, tsMs = Date.now(), anchorsMap = null) {
  const asset = ASSET_MAP.get(String(symbol || '').toUpperCase());
  if (!asset) return null;

  const tf = TIMEFRAME_MS[timeframe] ? timeframe : '5m';
  const stepMs = TIMEFRAME_MS[tf];
  const safeCount = Math.min(200, Math.max(20, Number(count) || 90));
  const currentBucketStart = Math.floor(tsMs / stepMs) * stepMs;
  const sh = hashStringInt(asset.symbol);

  const candles = [];
  for (let i = safeCount - 1; i >= 0; i--) {
    const startMs = currentBucketStart - i * stepMs;
    const endMs = i === 0 ? tsMs : startMs + stepMs - 1000;
    const open = getPriceAt(asset, startMs, anchorsMap);
    const close = getPriceAt(asset, endMs, anchorsMap);
    let high = Math.max(open, close);
    let low = Math.min(open, close);

    const subSteps = 6;
    const span = Math.max(2000, endMs - startMs);
    for (let s = 1; s < subSteps; s++) {
      const p = getPriceAt(asset, startMs + Math.floor((span * s) / subSteps), anchorsMap);
      if (p > high) high = p;
      if (p < low) low = p;
    }

    const spreadRatio = open > 0 ? Math.abs(high - low) / open : 0.005;
    const vNoise = Math.abs(seededUnit(sh, 131, Math.floor(startMs / stepMs)));
    const volume = Math.round((18000 + spreadRatio * 5500000) * (0.45 + vNoise));

    candles.push({
      time: Math.floor(startMs / 1000),
      open: roundToAsset(open, asset),
      high: roundToAsset(high, asset),
      low: roundToAsset(low, asset),
      close: roundToAsset(close, asset),
      volume,
    });
  }

  return {
    symbol: asset.symbol,
    timeframe: tf,
    candles,
  };
}

/**
 * Best-effort live market spot price sync from public endpoints (Binance + Yahoo Finance).
 * Never throws; returns whatever symbols succeeded so simulation stays reliable 24/7.
 */
async function fetchLiveSpotAnchors() {
  const updates = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    // 1. Fetch Crypto spot prices from Binance public ticker endpoint
    const cryptoAssets = ASSETS.filter((a) => a.binancePair);
    if (cryptoAssets.length > 0) {
      try {
        const symbolsParam = encodeURIComponent(JSON.stringify(cryptoAssets.map((a) => a.binancePair)));
        const resp = await fetch(`https://api.binance.com/api/v3/ticker/price?symbols=${symbolsParam}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (resp.ok) {
          const rows = await resp.json();
          if (Array.isArray(rows)) {
            for (const row of rows) {
              const asset = cryptoAssets.find((a) => a.binancePair === row.symbol);
              const price = Number(row.price);
              if (asset && Number.isFinite(price) && price > 0) {
                updates.push({ symbol: asset.symbol, price, source: 'binance-live' });
              }
            }
          }
        }
      } catch (_) {
        // Fallback to Coinbase / CoinGecko below if Binance unreachable
      }
    }

    // Fallback crypto via CoinGecko if Binance didn't return all crypto
    if (updates.length === 0) {
      try {
        const cgResp = await fetch(
          'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,binancecoin&vs_currencies=usd',
          { signal: controller.signal, headers: { Accept: 'application/json' } }
        );
        if (cgResp.ok) {
          const cg = await cgResp.json();
          const map = { bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL', binancecoin: 'BNB' };
          for (const [id, sym] of Object.entries(map)) {
            const p = Number(cg?.[id]?.usd);
            if (Number.isFinite(p) && p > 0) {
              updates.push({ symbol: sym, price: p, source: 'coingecko-live' });
            }
          }
        }
      } catch (_) {
        // Silent fallback
      }
    }

    // 2. Best-effort US Stocks & ETFs via Yahoo Finance chart API (in small parallel batch)
    const stockAssets = ASSETS.filter((a) => a.yahooSymbol && a.category !== 'crypto');
    await Promise.all(
      stockAssets.map(async (asset) => {
        try {
          const yResp = await fetch(
            `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(asset.yahooSymbol)}?range=1d&interval=5m`,
            {
              signal: controller.signal,
              headers: {
                Accept: 'application/json',
                'User-Agent': 'Mozilla/5.0',
              },
            }
          );
          if (!yResp.ok) return;
          const data = await yResp.json();
          const price = Number(data?.chart?.result?.[0]?.meta?.regularMarketPrice);
          if (Number.isFinite(price) && price > 0) {
            updates.push({ symbol: asset.symbol, price, source: 'yahoo-live' });
          }
        } catch (_) {
          // Graceful fallback to simulated anchor
        }
      })
    );
  } finally {
    clearTimeout(timer);
  }

  return updates;
}

module.exports = {
  ASSETS,
  ASSET_MAP,
  TIMEFRAME_MS,
  getPriceAt,
  getAllQuotes,
  getCandles,
  fetchLiveSpotAnchors,
};
