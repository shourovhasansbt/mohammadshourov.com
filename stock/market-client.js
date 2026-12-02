(() => {
  'use strict';

  const ASSETS = [
    { symbol: 'AAPL', name: 'Apple Inc.', category: 'stock', sector: 'Consumer Tech', basePrice: 351.98, vol: 0.013, marketCap: '5.10T', decimals: 2 },
    { symbol: 'NVDA', name: 'NVIDIA Corp.', category: 'stock', sector: 'Semiconductors', basePrice: 152.73, vol: 0.024, marketCap: '3.74T', decimals: 2 },
    { symbol: 'MSFT', name: 'Microsoft Corp.', category: 'stock', sector: 'Cloud & AI', basePrice: 475.90, vol: 0.012, marketCap: '3.54T', decimals: 2 },
    { symbol: 'TSLA', name: 'Tesla Inc.', category: 'stock', sector: 'EV & Robotics', basePrice: 427.72, vol: 0.029, marketCap: '1.37T', decimals: 2 },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', category: 'stock', sector: 'Search & AI', basePrice: 292.49, vol: 0.015, marketCap: '3.56T', decimals: 2 },
    { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'stock', sector: 'E-Commerce', basePrice: 261.57, vol: 0.016, marketCap: '2.76T', decimals: 2 },
    { symbol: 'META', name: 'Meta Platforms', category: 'stock', sector: 'Social & AI', basePrice: 643.74, vol: 0.018, marketCap: '1.62T', decimals: 2 },
    { symbol: 'AMD', name: 'AMD Inc.', category: 'stock', sector: 'Semiconductors', basePrice: 465.42, vol: 0.025, marketCap: '754B', decimals: 2 },
    { symbol: 'NFLX', name: 'Netflix Inc.', category: 'stock', sector: 'Streaming', basePrice: 60.11, vol: 0.019, marketCap: '258B', decimals: 2 },
    { symbol: 'PLTR', name: 'Palantir Tech', category: 'stock', sector: 'Enterprise AI', basePrice: 182.79, vol: 0.032, marketCap: '418B', decimals: 2 },

    { symbol: 'BTC', name: 'Bitcoin', category: 'crypto', sector: 'Layer 1 Crypto', basePrice: 59688.17, vol: 0.022, marketCap: '1.18T', decimals: 2 },
    { symbol: 'ETH', name: 'Ethereum', category: 'crypto', sector: 'Smart Contracts', basePrice: 1675.28, vol: 0.027, marketCap: '202B', decimals: 2 },
    { symbol: 'SOL', name: 'Solana', category: 'crypto', sector: 'High-Speed L1', basePrice: 72.57, vol: 0.035, marketCap: '35B', decimals: 2 },
    { symbol: 'BNB', name: 'BNB Chain', category: 'crypto', sector: 'Exchange L1', basePrice: 565.32, vol: 0.024, marketCap: '82B', decimals: 2 },

    { symbol: 'SPY', name: 'SPDR S&P 500 ETF', category: 'etf', sector: 'Index ETF', basePrice: 740.53, vol: 0.008, marketCap: '720B', decimals: 2 },
    { symbol: 'QQQ', name: 'Invesco QQQ Trust', category: 'etf', sector: 'Nasdaq 100 ETF', basePrice: 668.77, vol: 0.011, marketCap: '380B', decimals: 2 },
    { symbol: 'GLD', name: 'SPDR Gold Trust', category: 'etf', sector: 'Gold Commodity', basePrice: 335.64, vol: 0.009, marketCap: '96B', decimals: 2 },

    { symbol: 'GP', name: 'Grameenphone Ltd.', category: 'bd', sector: 'DSE · Telecom', basePrice: 2.86, vol: 0.014, marketCap: '$3.86B', decimals: 3 },
    { symbol: 'SQURPHARMA', name: 'Square Pharma', category: 'bd', sector: 'DSE · Pharma', basePrice: 1.94, vol: 0.012, marketCap: '$1.72B', decimals: 3 },
    { symbol: 'BRACBANK', name: 'BRAC Bank PLC', category: 'bd', sector: 'DSE · Banking', basePrice: 0.48, vol: 0.016, marketCap: '$0.85B', decimals: 4 },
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
    return (x / 4294967295) * 2 - 1;
  }

  function smoothNoise(symbolHash, scaleId, tSec, periodSec) {
    const pos = tSec / periodSec;
    const idx0 = Math.floor(pos);
    const frac = pos - idx0;
    const u = frac * frac * (3 - 2 * frac);
    const v0 = seededUnit(symbolHash, scaleId, idx0);
    const v1 = seededUnit(symbolHash, scaleId, idx0 + 1);
    return v0 + (v1 - v0) * u;
  }

  function roundToAsset(val, asset) {
    const factor = Math.pow(10, asset.decimals || 2);
    return Math.round(val * factor) / factor;
  }

  function computeRawPrice(asset, tsMs) {
    const tSec = Math.floor(tsMs / 2000) * 2;
    const sh = hashStringInt(asset.symbol);
    const v = asset.vol;

    const macro = smoothNoise(sh, 11, tSec, 21600) * (v * 2.6);
    const swing = smoothNoise(sh, 23, tSec, 2700) * (v * 1.5);
    const intra = smoothNoise(sh, 37, tSec, 300) * (v * 0.85);
    const micro = smoothNoise(sh, 53, tSec, 30) * (v * 0.35);
    const pulse = seededUnit(sh, 71, Math.floor(tSec / 2)) * (v * 0.14);

    return asset.basePrice * Math.exp(macro + swing + intra + micro + pulse);
  }

  function getPriceAt(symbol, tsMs, anchorsObj) {
    const asset = ASSET_MAP.get(String(symbol || '').toUpperCase());
    if (!asset) return null;

    const rawNow = computeRawPrice(asset, tsMs);
    const anchor = anchorsObj ? anchorsObj[asset.symbol] : null;
    if (anchor && anchor.anchorPrice > 0 && anchor.updatedAtMs > 0) {
      const rawAnchor = computeRawPrice(asset, anchor.updatedAtMs);
      if (rawAnchor > 0) {
        return Math.max(0.0001, roundToAsset(anchor.anchorPrice * (rawNow / rawAnchor), asset));
      }
    }
    return Math.max(0.0001, roundToAsset(rawNow, asset));
  }

  function getAllQuotes(tsMs, anchorsObj) {
    const oneDayAgoMs = tsMs - 24 * 60 * 60 * 1000;
    return ASSETS.map((asset) => {
      const price = getPriceAt(asset.symbol, tsMs, anchorsObj);
      const prev24h = getPriceAt(asset.symbol, oneDayAgoMs, anchorsObj);
      const change = price - prev24h;
      const changePct = prev24h > 0 ? (change / prev24h) * 100 : 0;

      let high24h = Math.max(price, prev24h);
      let low24h = Math.min(price, prev24h);
      const samples = 16;
      for (let i = samples; i >= 1; i--) {
        const sp = getPriceAt(asset.symbol, tsMs - i * ((24 * 60 * 60 * 1000) / samples), anchorsObj);
        if (sp > high24h) high24h = sp;
        if (sp < low24h) low24h = sp;
      }

      const sh = hashStringInt(asset.symbol);
      const volSeed = Math.abs(seededUnit(sh, 99, Math.floor(tsMs / 60000)));
      const volume24h = Math.round((asset.category === 'crypto' ? 850000 : 14000000) * (0.6 + volSeed * 0.9));
      const anchor = anchorsObj ? anchorsObj[asset.symbol] : null;

      return {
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
        source: anchor ? anchor.source : 'sim-engine',
      };
    });
  }

  function getCandles(symbol, timeframe, count, tsMs, anchorsObj) {
    const asset = ASSET_MAP.get(String(symbol || '').toUpperCase());
    if (!asset) return [];
    const stepMs = TIMEFRAME_MS[timeframe] || TIMEFRAME_MS['5m'];
    const safeCount = Math.min(180, Math.max(30, count || 90));
    const currentBucketStart = Math.floor(tsMs / stepMs) * stepMs;
    const sh = hashStringInt(asset.symbol);

    const candles = [];
    for (let i = safeCount - 1; i >= 0; i--) {
      const startMs = currentBucketStart - i * stepMs;
      const endMs = i === 0 ? tsMs : startMs + stepMs - 1000;
      const open = getPriceAt(asset.symbol, startMs, anchorsObj);
      const close = getPriceAt(asset.symbol, endMs, anchorsObj);
      let high = Math.max(open, close);
      let low = Math.min(open, close);

      const subSteps = 6;
      const span = Math.max(2000, endMs - startMs);
      for (let s = 1; s < subSteps; s++) {
        const p = getPriceAt(asset.symbol, startMs + Math.floor((span * s) / subSteps), anchorsObj);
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
    return candles;
  }

  window.StockMarketEngine = {
    ASSETS,
    ASSET_MAP,
    getPriceAt,
    getAllQuotes,
    getCandles,
  };
})();
