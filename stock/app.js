(() => {
  'use strict';

  const API_BASE =
    window.location.hostname.endsWith('.vercel.app') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? window.location.origin
      : 'https://mohammadshourovcom.vercel.app';

  const STORAGE_TOKEN = 'shourov_stock_token_v1';
  const STORAGE_THEME = 'shourov_stock_theme_v1';
  const STORAGE_LANG = 'shourov_stock_lang_v1';
  const STORAGE_SOUND = 'shourov_stock_sound_v1';
  const STORAGE_BDT = 'shourov_stock_bdt_v1';
  const BDT_RATE = 120;

  const I18N = {
    en: {
      heroBadge: 'PAPER TRADING TERMINAL · VERCEL + NEON POSTGRES',
      heroTitle1: 'Trade smarter.',
      heroTitle2: 'Zero real-money risk.',
      heroSub:
        'Practice live stock, crypto, ETF & DSE demo trading with real-time candlestick charts, Limit & Stop-Loss/Take-Profit orders, analytics, and a live multiplayer leaderboard.',
      instantDemo: 'Start Instant Demo ($10,000)',
      feat1: 'Candles, MA7/MA25 & Volume',
      feat2: 'Market, Limit, SL & TP',
      feat3: 'Multiplayer Leaderboard',
      feat4: 'Saved in Neon PostgreSQL',
      liveMarketSnap: 'LIVE MARKET SNAPSHOT',
      signIn: 'Sign In',
      createAccount: 'Create Account',
      usernameLabel: 'Username',
      passwordLabel: 'Password',
      signInBtn: 'Sign In to Terminal →',
      chooseUsername: 'Choose Username',
      choosePassword: 'Password',
      startingCapital: 'Starting Virtual Capital (USD)',
      createAccountBtn: 'Create Trading Account →',
      orDivider: 'OR',
      quickDemoBtn: '⚡ Try 1-Click Guest Demo ($10,000)',
      paperTerminal: 'PAPER TRADING TERMINAL',
      totalEquity: 'TOTAL EQUITY',
      buyingPower: 'BUYING POWER',
      unrealizedPnl: 'UNREALIZED P&L',
      realizedPnl: 'REALIZED P&L',
      syncPrices: 'Sync Live',
      walletBtn: 'Balance',
      logout: 'Logout',
      marketsTitle: 'MARKETS',
      catAll: 'All',
      catStocks: 'Stocks',
      catCrypto: 'Crypto',
      high24: '24H HIGH',
      low24: '24H LOW',
      vol24: '24H VOL',
      mcap: 'MCAP',
      candles: 'Candles',
      area: 'Area',
      tabPositions: 'Positions',
      tabOrders: 'Open Orders',
      tabHistory: 'Trade History',
      tabAnalytics: 'Analytics',
      tabLeaderboard: '🏆 Leaderboard',
      colAsset: 'Asset',
      colQty: 'Shares',
      colAvg: 'Avg Cost',
      colLive: 'Live Price',
      colValue: 'Value',
      colPnl: 'Unrealized P&L',
      colRisk: 'SL / TP',
      colActions: 'Quick Trade',
      leaderboardSub: 'Live multiplayer rankings across all traders in Neon PostgreSQL',
      orderTicket: 'ORDER TICKET',
      buySide: 'BUY',
      sellSide: 'SELL',
      marketOrder: 'Market',
      limitOrder: 'Limit',
      limitPriceLabel: 'Limit Price (USD)',
      sharesLabel: 'Quantity (Shares)',
      usdAmountLabel: 'Order Amount ($ USD)',
      riskProtection: 'Risk Protection (Optional)',
      estShares: 'Est. Shares',
      execPrice: 'Exec. Price',
      estTotal: 'Est. Total',
      availCash: 'Available Cash',
      availShares: 'Available Shares',
      feeLabel: 'Paper Fee',
      walletTitle: 'Demo Wallet & Account Controls',
      walletDesc: 'Adjust your virtual cash balance anytime or reset your entire portfolio for a fresh trading run.',
      setCashLabel: 'Set Cash Balance (USD)',
      updateBtn: 'Update',
      resetTitle: 'Reset Entire Portfolio',
      resetDesc: 'Clears all open positions, pending orders & trade history and restarts with fresh cash.',
      resetBtn: 'Reset Account',
      equityCurve: 'PORTFOLIO EQUITY CURVE',
      perfStats: 'PERFORMANCE & ALLOCATION',
    },
    bn: {
      heroBadge: 'পেপার ট্রেডিং টার্মিনাল · ভার্সেল + নিয়ন পোস্টগ্রেস',
      heroTitle1: 'স্মার্ট ট্রেডিং শিখুন।',
      heroTitle2: 'আসল টাকা ঝুঁকি ছাড়াই।',
      heroSub:
        'লাইভ ক্যান্ডেলস্টিক চার্ট, লিমিট অর্ডার, স্টপ-লস/টেক-প্রফিট, পোর্টফোলিও অ্যানালিটিক্স এবং মাল্টিপ্লেয়ার লিডারবোর্ডের সাথে রিয়েল-টাইম ডেমো ট্রেডিং করুন।',
      instantDemo: 'তাৎক্ষণিক ডেমো শুরু করুন ($10,000)',
      feat1: 'ক্যান্ডেল, MA7/MA25 ও ভলিউম',
      feat2: 'মার্কেট, লিমিট, SL ও TP',
      feat3: 'মাল্টিপ্লেয়ার লিডারবোর্ড',
      feat4: 'নিয়ন পোস্টগ্রেস ডাটাবেস',
      liveMarketSnap: 'লাইভ মার্কেট স্ন্যাপশট',
      signIn: 'লগইন',
      createAccount: 'নতুন অ্যাকাউন্ট',
      usernameLabel: 'ইউজারনেম',
      passwordLabel: 'পাসওয়ার্ড',
      signInBtn: 'টার্মিনালে প্রবেশ করুন →',
      chooseUsername: 'ইউজারনেম দিন',
      choosePassword: 'পাসওয়ার্ড দিন',
      startingCapital: 'শুরুর ভার্চুয়াল ব্যালেন্স (USD)',
      createAccountBtn: 'অ্যাকাউন্ট তৈরি করুন →',
      orDivider: 'অথবা',
      quickDemoBtn: '⚡ ১-ক্লিকে গেস্ট ডেমো চালু করুন ($10,000)',
      paperTerminal: 'ডেমো ট্রেডিং টার্মিনাল',
      totalEquity: 'মোট পোর্টফোলিও',
      buyingPower: 'নগদ ব্যালেন্স',
      unrealizedPnl: 'চলমান লাভ/ক্ষতি',
      realizedPnl: 'অর্জিত লাভ/ক্ষতি',
      syncPrices: 'লাইভ সিঙ্ক',
      walletBtn: 'ব্যালেন্স',
      logout: 'লগআউট',
      marketsTitle: 'মার্কেট ওয়াচ',
      catAll: 'সব',
      catStocks: 'স্টক',
      catCrypto: 'ক্রিপ্টো',
      high24: '২৪ঘঃ সর্বোচ্চ',
      low24: '২৪ঘঃ সর্বনিম্ন',
      vol24: 'ভলিউম',
      mcap: 'মার্কেট ক্যাপ',
      candles: 'ক্যান্ডেল',
      area: 'এরিয়া',
      tabPositions: 'পজিশন',
      tabOrders: 'ওপেন অর্ডার',
      tabHistory: 'ট্রেড হিস্ট্রি',
      tabAnalytics: 'অ্যানালিটিক্স',
      tabLeaderboard: '🏆 লিডারবোর্ড',
      colAsset: 'স্টক/কয়েন',
      colQty: 'শেয়ার',
      colAvg: 'গড় দাম',
      colLive: 'বর্তমান দাম',
      colValue: 'মোট মূল্য',
      colPnl: 'লাভ / ক্ষতি',
      colRisk: 'SL / TP',
      colActions: 'কুইক ট্রেড',
      leaderboardSub: 'সব ট্রেডারের রিয়েল-টাইম র‍্যাংকিং (Neon PostgreSQL)',
      orderTicket: 'অর্ডার টিকিট',
      buySide: 'কিনুন (BUY)',
      sellSide: 'বিক্রি (SELL)',
      marketOrder: 'মার্কেট',
      limitOrder: 'লিমিট',
      limitPriceLabel: 'লিমিট প্রাইস (USD)',
      sharesLabel: 'পরিমাণ (শেয়ার)',
      usdAmountLabel: 'টাকার পরিমাণ ($ USD)',
      riskProtection: 'রিস্ক প্রোটেকশন (ঐচ্ছিক)',
      estShares: 'আনুমানিক শেয়ার',
      execPrice: 'অর্ডার প্রাইস',
      estTotal: 'মোট খরচ',
      availCash: 'নগদ ক্যাশ',
      availShares: 'উপলব্ধ শেয়ার',
      feeLabel: 'ডেমো ফি',
      walletTitle: 'ডেমো ওয়ালেট ও ব্যালেন্স কন্ট্রোল',
      walletDesc: 'যেকোনো সময় আপনার ডেমো ব্যালেন্স পরিবর্তন করুন অথবা পোর্টফোলিও রিসেট করুন।',
      setCashLabel: 'নতুন ব্যালেন্স সেট করুন (USD)',
      updateBtn: 'আপডেট',
      resetTitle: 'সম্পূর্ণ পোর্টফোলিও রিসেট',
      resetDesc: 'সব পজিশন, অর্ডার ও হিস্ট্রি মুছে নতুন ব্যালেন্স দিয়ে শুরু করবে।',
      resetBtn: 'রিসেট করুন',
      equityCurve: 'পোর্টফোলিও ইক্যুইটি গ্রাফ',
      perfStats: 'পারফরম্যান্স ও বণ্টন',
    },
  };

  const state = {
    token: localStorage.getItem(STORAGE_TOKEN) || '',
    theme: localStorage.getItem(STORAGE_THEME) || 'dark',
    lang: localStorage.getItem(STORAGE_LANG) || 'en',
    sound: localStorage.getItem(STORAGE_SOUND) !== 'off',
    showBdt: localStorage.getItem(STORAGE_BDT) === 'on',

    clockOffsetMs: 0,
    anchors: {},
    quotes: [],
    prevPrices: new Map(),

    selectedSymbol: 'AAPL',
    marketCategory: 'all',
    marketSearch: '',

    chartType: 'candle',
    timeframe: '5m',
    showMa7: true,
    showMa25: true,
    showVol: true,
    candles: [],
    hoverIndex: -1,

    orderSide: 'BUY',
    orderType: 'MARKET',
    inputMode: 'qty', // 'qty' | 'usd'

    user: null,
    positions: [],
    openOrders: [],
    orderHistory: [],
    watchlist: ['ANT', 'MU', 'NVDA', 'AAPL', 'TSLA', 'BTC', 'ETH', 'SPY'],
    equityHistory: [],
    stats: { totalTrades: 0, closedSellCount: 0, winRate: 0 },
    leaderboard: [],

    activeLedgerTab: 'positions',
    historyFilter: 'ALL',
    checkingOrders: false,
    editingSlTpSymbol: null,
    busy: false,
  };

  const els = {
    authView: document.getElementById('authView'),
    terminalView: document.getElementById('terminalView'),
    authLangBtn: document.getElementById('authLangBtn'),
    authThemeBtn: document.getElementById('authThemeBtn'),
    authPreviewCards: document.getElementById('authPreviewCards'),
    tabLogin: document.getElementById('tabLogin'),
    tabRegister: document.getElementById('tabRegister'),
    loginForm: document.getElementById('loginForm'),
    registerForm: document.getElementById('registerForm'),
    loginUsername: document.getElementById('loginUsername'),
    loginPassword: document.getElementById('loginPassword'),
    regUsername: document.getElementById('regUsername'),
    regPassword: document.getElementById('regPassword'),
    regBalance: document.getElementById('regBalance'),
    authAlert: document.getElementById('authAlert'),
    instantDemoBtn: document.getElementById('instantDemoBtn'),
    authCardDemoBtn: document.getElementById('authCardDemoBtn'),

    tickerTrack: document.getElementById('tickerTrack'),
    kpiEquity: document.getElementById('kpiEquity'),
    kpiCash: document.getElementById('kpiCash'),
    kpiUnrealized: document.getElementById('kpiUnrealized'),
    kpiRealized: document.getElementById('kpiRealized'),
    syncLiveBtn: document.getElementById('syncLiveBtn'),
    syncIcon: document.getElementById('syncIcon'),
    openWalletBtn: document.getElementById('openWalletBtn'),
    bdtToggleBtn: document.getElementById('bdtToggleBtn'),
    termLangBtn: document.getElementById('termLangBtn'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    termThemeBtn: document.getElementById('termThemeBtn'),
    navUsername: document.getElementById('navUsername'),
    logoutBtn: document.getElementById('logoutBtn'),

    marketSearchInput: document.getElementById('marketSearchInput'),
    marketCountTag: document.getElementById('marketCountTag'),
    catTabs: document.getElementById('catTabs'),
    marketList: document.getElementById('marketList'),

    selAvatar: document.getElementById('selAvatar'),
    selSymbol: document.getElementById('selSymbol'),
    selSector: document.getElementById('selSector'),
    selSource: document.getElementById('selSource'),
    selWatchBtn: document.getElementById('selWatchBtn'),
    selName: document.getElementById('selName'),
    selPrice: document.getElementById('selPrice'),
    selChange: document.getElementById('selChange'),
    selHigh: document.getElementById('selHigh'),
    selLow: document.getElementById('selLow'),
    selVol: document.getElementById('selVol'),
    selMcap: document.getElementById('selMcap'),

    chartTypeGroup: document.getElementById('chartTypeGroup'),
    timeframeGroup: document.getElementById('timeframeGroup'),
    toggleMa7Btn: document.getElementById('toggleMa7Btn'),
    toggleMa25Btn: document.getElementById('toggleMa25Btn'),
    toggleVolBtn: document.getElementById('toggleVolBtn'),

    ohlcO: document.getElementById('ohlcO'),
    ohlcH: document.getElementById('ohlcH'),
    ohlcL: document.getElementById('ohlcL'),
    ohlcC: document.getElementById('ohlcC'),
    ohlcV: document.getElementById('ohlcV'),
    chartPosBanner: document.getElementById('chartPosBanner'),
    canvasStage: document.getElementById('canvasStage'),
    priceCanvas: document.getElementById('priceCanvas'),

    cntPositions: document.getElementById('cntPositions'),
    cntOrders: document.getElementById('cntOrders'),
    positionsTbody: document.getElementById('positionsTbody'),
    openOrdersTbody: document.getElementById('openOrdersTbody'),
    historyTbody: document.getElementById('historyTbody'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    equityCanvas: document.getElementById('equityCanvas'),
    analyticsReturnBadge: document.getElementById('analyticsReturnBadge'),
    statReturn: document.getElementById('statReturn'),
    statWinRate: document.getElementById('statWinRate'),
    statTotalTrades: document.getElementById('statTotalTrades'),
    statClosedSells: document.getElementById('statClosedSells'),
    allocBars: document.getElementById('allocBars'),
    leaderboardTbody: document.getElementById('leaderboardTbody'),
    refreshLeaderboardBtn: document.getElementById('refreshLeaderboardBtn'),

    ticketSymbolTag: document.getElementById('ticketSymbolTag'),
    sideBuyBtn: document.getElementById('sideBuyBtn'),
    sideSellBtn: document.getElementById('sideSellBtn'),
    typeMarketBtn: document.getElementById('typeMarketBtn'),
    typeLimitBtn: document.getElementById('typeLimitBtn'),
    limitPriceWrap: document.getElementById('limitPriceWrap'),
    orderLimitPrice: document.getElementById('orderLimitPrice'),
    orderInputLabel: document.getElementById('orderInputLabel'),
    modeQtyBtn: document.getElementById('modeQtyBtn'),
    modeUsdBtn: document.getElementById('modeUsdBtn'),
    orderInputVal: document.getElementById('orderInputVal'),
    ticketSlTpBox: document.getElementById('ticketSlTpBox'),
    ticketSl: document.getElementById('ticketSl'),
    ticketTp: document.getElementById('ticketTp'),
    sumShares: document.getElementById('sumShares'),
    sumPrice: document.getElementById('sumPrice'),
    sumTotal: document.getElementById('sumTotal'),
    sumAvailLabel: document.getElementById('sumAvailLabel'),
    sumAvail: document.getElementById('sumAvail'),
    submitOrderBtn: document.getElementById('submitOrderBtn'),
    orderForm: document.getElementById('orderForm'),
    holdingMini: document.getElementById('holdingMini'),
    holdMiniQty: document.getElementById('holdMiniQty'),
    holdMiniAvg: document.getElementById('holdMiniAvg'),
    holdMiniPnl: document.getElementById('holdMiniPnl'),
    quickSellHalfBtn: document.getElementById('quickSellHalfBtn'),
    quickSellAllBtn: document.getElementById('quickSellAllBtn'),

    walletModal: document.getElementById('walletModal'),
    closeWalletBtn: document.getElementById('closeWalletBtn'),
    walletAmountInput: document.getElementById('walletAmountInput'),
    saveBalanceBtn: document.getElementById('saveBalanceBtn'),
    resetAccountBtn: document.getElementById('resetAccountBtn'),

    slTpModal: document.getElementById('slTpModal'),
    slTpSym: document.getElementById('slTpSym'),
    slTpCurrentInfo: document.getElementById('slTpCurrentInfo'),
    modalSlInput: document.getElementById('modalSlInput'),
    modalTpInput: document.getElementById('modalTpInput'),
    clearSlTpBtn: document.getElementById('clearSlTpBtn'),
    closeSlTpBtn: document.getElementById('closeSlTpBtn'),
    slTpForm: document.getElementById('slTpForm'),

    mobileNav: document.getElementById('mobileNav'),
    toastStack: document.getElementById('toastStack'),
  };

  function getServerNowMs() {
    return Date.now() + state.clockOffsetMs;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatPrice(val, symbol) {
    const asset = window.StockMarketEngine.ASSET_MAP.get(symbol);
    const dec = asset ? asset.decimals : 2;
    const num = Number(val);
    if (!Number.isFinite(num)) return '$0.00';
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function formatMoney(val, withSign = false) {
    const num = Number(val) || 0;
    const abs = Math.abs(num);
    const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const prefix = num < 0 ? '-$' : withSign && num > 0 ? '+$' : '$';
    if (state.showBdt && abs >= 0.01) {
      const bdt = Math.round(abs * BDT_RATE).toLocaleString('en-US');
      return `${prefix}${formatted} (৳${bdt})`;
    }
    return `${prefix}${formatted}`;
  }

  function formatShortMoney(val, withSign = false) {
    const num = Number(val) || 0;
    const abs = Math.abs(num);
    const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const prefix = num < 0 ? '-$' : withSign && num > 0 ? '+$' : '$';
    return `${prefix}${formatted}`;
  }

  function formatQty(val) {
    const num = Number(val) || 0;
    return Number(num.toFixed(6)).toString();
  }

  function formatCompact(n) {
    const num = Number(n) || 0;
    if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
    if (num >= 1e3) return (num / 1e3).toFixed(1) + 'K';
    return String(num);
  }

  function playChime(type = 'buy') {
    if (!state.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const now = ctx.currentTime;
      if (type === 'error') {
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
      } else if (type === 'sell') {
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      } else {
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);
      }
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
      setTimeout(() => ctx.close(), 300);
    } catch (_) {
      // Ignore audio restrictions
    }
  }

  function showToast(msg, type = 'success') {
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = msg;
    els.toastStack.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transform = 'translateY(8px)';
      div.style.transition = 'all 0.2s ease';
      setTimeout(() => div.remove(), 220);
    }, 3400);
  }

  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem(STORAGE_THEME, state.theme);
    const label = state.theme === 'dark' ? '☀ Light' : '☾ Dark';
    els.authThemeBtn.textContent = label;
    els.termThemeBtn.textContent = state.theme === 'dark' ? '☀' : '☾';
    drawChart();
    drawEquityChart();
  }

  function applyLanguage(lang) {
    state.lang = lang === 'bn' ? 'bn' : 'en';
    localStorage.setItem(STORAGE_LANG, state.lang);
    const dict = I18N[state.lang];
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (dict[key]) node.textContent = dict[key];
    });
    els.authLangBtn.textContent = state.lang === 'en' ? 'EN / বাং' : 'বাং / EN';
    els.termLangBtn.textContent = state.lang === 'en' ? 'EN' : 'বাং';
    updateOrderTicketSummary();
  }

  function applySoundAndBdtUI() {
    els.soundToggleBtn.textContent = state.sound ? '🔊' : '🔇';
    els.bdtToggleBtn.classList.toggle('active', state.showBdt);
    els.bdtToggleBtn.textContent = state.showBdt ? '$ + ৳' : '$ USD';
  }

  async function apiFetch(path, { method = 'GET', body = null } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const resp = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.ok === false) {
      const err = new Error(data.error || `Request failed (${resp.status})`);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function applyServerState(payload) {
    if (!payload) return;
    if (payload.serverNow) {
      state.clockOffsetMs = payload.serverNow - Date.now();
    }
    if (payload.anchors) {
      state.anchors = payload.anchors;
    }
    if (payload.state) {
      state.user = payload.state.user;
      state.positions = payload.state.positions || [];
      state.openOrders = payload.state.openOrders || [];
      state.orderHistory = payload.state.orderHistory || [];
      state.watchlist = payload.state.watchlist || [];
      state.equityHistory = payload.state.equityHistory || [];
      state.stats = payload.state.stats || { totalTrades: 0, closedSellCount: 0, winRate: 0 };
    }
    if (Array.isArray(payload.leaderboard)) {
      state.leaderboard = payload.leaderboard;
    }
  }

  function setAuthAlert(msg = '', type = 'error') {
    if (!msg) {
      els.authAlert.hidden = true;
      els.authAlert.textContent = '';
      return;
    }
    els.authAlert.hidden = false;
    els.authAlert.className = `auth-alert ${type}`;
    els.authAlert.textContent = msg;
  }

  function showAuthScreen() {
    els.authView.hidden = false;
    els.terminalView.hidden = true;
    renderAuthPreview();
  }

  function showTerminalScreen() {
    els.authView.hidden = true;
    els.terminalView.hidden = false;
    if (state.user) {
      els.navUsername.textContent = state.user.displayName || state.user.username;
    }
    refreshLocalQuotesAndCharts();
    renderAllTerminal();
  }

  function refreshLocalQuotesAndCharts() {
    const nowMs = getServerNowMs();
    for (const q of state.quotes) {
      state.prevPrices.set(q.symbol, q.price);
    }
    state.quotes = window.StockMarketEngine.getAllQuotes(nowMs, state.anchors);
    state.candles = window.StockMarketEngine.getCandles(
      state.selectedSymbol,
      state.timeframe,
      96,
      nowMs,
      state.anchors
    );
  }

  function getQuote(symbol) {
    return state.quotes.find((q) => q.symbol === symbol) || null;
  }

  function getPosition(symbol) {
    return state.positions.find((p) => p.symbol === symbol) || null;
  }

  function renderAuthPreview() {
    if (!els.authPreviewCards || els.authView.hidden) return;
    if (state.quotes.length === 0) refreshLocalQuotesAndCharts();
    const featured = ['ANT', 'MU', 'NVDA', 'BTC'];
    els.authPreviewCards.innerHTML = featured
      .map((sym) => {
        const q = getQuote(sym);
        if (!q) return '';
        const cls = q.changePct >= 0 ? 'pos' : 'neg';
        const sign = q.changePct >= 0 ? '+' : '';
        return `
          <div class="preview-card">
            <div class="preview-card-top">
              <span>${q.symbol}</span>
              <span class="mono ${cls}">${sign}${q.changePct.toFixed(2)}%</span>
            </div>
            <div class="preview-card-px mono">${formatPrice(q.price, q.symbol)}</div>
          </div>
        `;
      })
      .join('');
  }

  function renderTickerTape() {
    const featuredSyms = [
      'ANT', 'MU', 'NVDA', 'AAPL', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META', 'AMD',
      'AVGO', 'PLTR', 'LLY', 'JPM', 'COIN', 'BTC', 'ETH', 'SOL', 'SPY', 'QQQ', 'GP', 'SQURPHARMA'
    ];
    const qMap = new Map(state.quotes.map((q) => [q.symbol, q]));
    const tapeQuotes = featuredSyms.map((s) => qMap.get(s)).filter(Boolean);
    els.tickerTrack.innerHTML = tapeQuotes
      .map((q) => {
        const cls = q.changePct >= 0 ? 'pos' : 'neg';
        const sign = q.changePct >= 0 ? '+' : '';
        return `
          <div class="ticker-item" data-pick-sym="${q.symbol}">
            <b>${q.symbol}</b>
            <span class="mono">${formatPrice(q.price, q.symbol)}</span>
            <span class="mono ${cls}">${sign}${q.changePct.toFixed(2)}%</span>
          </div>
        `;
      })
      .join('');
  }

  function renderMarketList() {
    const term = state.marketSearch.trim().toLowerCase();
    const watchSet = new Set(state.watchlist);
    const filtered = state.quotes.filter((q) => {
      if (state.marketCategory === 'watch' && !watchSet.has(q.symbol)) return false;
      if (
        state.marketCategory !== 'all' &&
        state.marketCategory !== 'watch' &&
        q.category !== state.marketCategory
      ) {
        return false;
      }
      if (term) {
        return (
          q.symbol.toLowerCase().includes(term) ||
          q.name.toLowerCase().includes(term) ||
          q.sector.toLowerCase().includes(term)
        );
      }
      return true;
    });

    if (els.marketCountTag) {
      els.marketCountTag.textContent = `(${filtered.length})`;
    }
    if (filtered.length === 0) {
      els.marketList.innerHTML = `<div class="empty-cell">No matching assets</div>`;
      return;
    }

    els.marketList.innerHTML = filtered
      .map((q) => {
        const active = q.symbol === state.selectedSymbol ? 'active' : '';
        const starred = watchSet.has(q.symbol);
        const prev = state.prevPrices.get(q.symbol);
        const flashCls = prev && q.price > prev ? 'flash-up' : prev && q.price < prev ? 'flash-down' : '';
        const chgCls = q.changePct >= 0 ? 'pos' : 'neg';
        const sign = q.changePct >= 0 ? '+' : '';
        return `
          <div class="m-row ${active}" data-select-sym="${q.symbol}">
            <button type="button" class="m-star ${starred ? 'starred' : ''}" data-star-sym="${q.symbol}" title="Watchlist">
              ${starred ? '★' : '☆'}
            </button>
            <div class="m-info">
              <div class="m-sym-line">
                <span class="m-sym">${q.symbol}</span>
                <span class="m-cat-tag">${q.category === 'bd' ? 'DSE' : q.category}</span>
              </div>
              <div class="m-name">${escapeHtml(q.name)}</div>
            </div>
            <div class="m-right">
              <div class="m-px mono ${flashCls}">${formatPrice(q.price, q.symbol)}</div>
              <div class="m-chg mono ${chgCls}">${sign}${q.changePct.toFixed(2)}%</div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderSelectedHeader() {
    const q = getQuote(state.selectedSymbol);
    if (!q) return;
    const isStarred = state.watchlist.includes(q.symbol);

    els.selAvatar.textContent = q.symbol.slice(0, 4);
    els.selSymbol.textContent = q.symbol;
    els.selSector.textContent = q.sector;
    els.selSource.textContent = q.source === 'sim-engine' ? '24/7 LIVE SIM' : q.source.toUpperCase();
    els.selSource.className = `source-badge ${q.source !== 'sim-engine' ? 'live' : ''}`;
    els.selWatchBtn.textContent = isStarred ? '★' : '☆';
    els.selWatchBtn.className = `star-btn ${isStarred ? 'starred' : ''}`;
    els.selName.textContent = q.name;

    els.selPrice.textContent = formatPrice(q.price, q.symbol);
    const cls = q.changePct >= 0 ? 'pos' : 'neg';
    const sign = q.change >= 0 ? '+' : '-';
    const pctSign = q.changePct >= 0 ? '+' : '';
    els.selChange.className = `asset-change mono ${cls}`;
    els.selChange.textContent = `${sign}${formatPrice(Math.abs(q.change), q.symbol)} (${pctSign}${q.changePct.toFixed(2)}%)`;

    els.selHigh.textContent = formatPrice(q.high24h, q.symbol);
    els.selLow.textContent = formatPrice(q.low24h, q.symbol);
    els.selVol.textContent = formatCompact(q.volume24h);
    els.selMcap.textContent = q.marketCap;

    els.ticketSymbolTag.textContent = q.symbol;

    const pos = getPosition(q.symbol);
    if (pos) {
      const livePnl = (q.price - pos.avgPrice) * pos.qty;
      const livePct = pos.avgPrice > 0 ? ((q.price - pos.avgPrice) / pos.avgPrice) * 100 : 0;
      els.chartPosBanner.hidden = false;
      els.chartPosBanner.textContent = `Holding ${formatQty(pos.qty)} @ ${formatPrice(pos.avgPrice, q.symbol)} (${formatShortMoney(livePnl, true)} / ${livePct >= 0 ? '+' : ''}${livePct.toFixed(2)}%)`;
      els.chartPosBanner.className = `pos-banner ${livePnl >= 0 ? 'pos' : 'neg'}`;
    } else {
      els.chartPosBanner.hidden = true;
    }

    updateOhlcvReadout();
  }

  function updateOhlcvReadout() {
    if (state.candles.length === 0) return;
    const idx =
      state.hoverIndex >= 0 && state.hoverIndex < state.candles.length
        ? state.hoverIndex
        : state.candles.length - 1;
    const c = state.candles[idx];
    const sym = state.selectedSymbol;
    els.ohlcO.textContent = formatPrice(c.open, sym);
    els.ohlcH.textContent = formatPrice(c.high, sym);
    els.ohlcL.textContent = formatPrice(c.low, sym);
    els.ohlcC.textContent = formatPrice(c.close, sym);
    els.ohlcV.textContent = formatCompact(c.volume);
  }

  function calcSma(candles, period) {
    const out = new Array(candles.length).fill(null);
    let sum = 0;
    for (let i = 0; i < candles.length; i++) {
      sum += candles[i].close;
      if (i >= period) sum -= candles[i - period].close;
      if (i >= period - 1) out[i] = sum / period;
    }
    return out;
  }

  function drawChart() {
    const canvas = els.priceCanvas;
    const stage = els.canvasStage;
    if (!canvas || !stage || els.terminalView.hidden) return;

    const rect = stage.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const candles = state.candles;
    if (!candles || candles.length === 0) return;

    const styles = getComputedStyle(document.documentElement);
    const cGrid = styles.getPropertyValue('--border').trim() || 'rgba(148,163,184,0.14)';
    const cText = styles.getPropertyValue('--text-muted').trim() || '#64748b';
    const cUp = styles.getPropertyValue('--emerald').trim() || '#10b981';
    const cDown = styles.getPropertyValue('--crimson').trim() || '#ef4444';
    const cAccent = styles.getPropertyValue('--accent').trim() || '#3b82f6';
    const cAmber = styles.getPropertyValue('--amber').trim() || '#f59e0b';
    const cCyan = styles.getPropertyValue('--cyan').trim() || '#22d3ee';

    ctx.clearRect(0, 0, w, h);

    const padLeft = 10;
    const padRight = 74;
    const padTop = 14;
    const padBottom = 24;
    const plotW = Math.max(40, w - padLeft - padRight);
    const volH = state.showVol ? Math.floor((h - padTop - padBottom) * 0.2) : 0;
    const plotH = Math.max(60, h - padTop - padBottom - volH - (state.showVol ? 8 : 0));

    let minP = Infinity;
    let maxP = -Infinity;
    let maxV = 1;
    for (const c of candles) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
      if (c.volume > maxV) maxV = c.volume;
    }

    const pos = getPosition(state.selectedSymbol);
    if (pos) {
      if (pos.avgPrice > 0) {
        minP = Math.min(minP, pos.avgPrice);
        maxP = Math.max(maxP, pos.avgPrice);
      }
      if (pos.stopLoss) minP = Math.min(minP, pos.stopLoss);
      if (pos.takeProfit) maxP = Math.max(maxP, pos.takeProfit);
    }

    const range = Math.max(maxP - minP, maxP * 0.002);
    minP -= range * 0.08;
    maxP += range * 0.08;

    const priceToY = (p) => padTop + ((maxP - p) / (maxP - minP)) * plotH;
    const stepX = plotW / candles.length;
    const idxToX = (i) => padLeft + (i + 0.5) * stepX;

    // Horizontal grid & price labels
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const gridRows = 5;
    for (let g = 0; g <= gridRows; g++) {
      const y = padTop + (plotH * g) / gridRows;
      const px = maxP - ((maxP - minP) * g) / gridRows;
      ctx.strokeStyle = cGrid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = cText;
      ctx.fillText(formatPrice(px, state.selectedSymbol).replace('$', ''), padLeft + plotW + 6, y);
    }

    // Time labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const timeStep = Math.max(1, Math.floor(candles.length / 6));
    for (let i = 0; i < candles.length; i += timeStep) {
      const x = idxToX(i);
      const d = new Date(candles[i].time * 1000);
      const label =
        state.timeframe === '1D'
          ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      ctx.fillStyle = cText;
      ctx.fillText(label, x, h - padBottom + 6);
    }

    // Volume bars
    if (state.showVol && volH > 0) {
      const volBaseY = padTop + plotH + 8 + volH;
      const barW = Math.max(2, stepX * 0.62);
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const x = idxToX(i) - barW / 2;
        const bh = Math.max(2, (c.volume / maxV) * volH);
        ctx.fillStyle = c.close >= c.open ? 'rgba(16,185,129,0.28)' : 'rgba(239,68,68,0.28)';
        ctx.fillRect(x, volBaseY - bh, barW, bh);
      }
    }

    // Price series: Candles or Area
    if (state.chartType === 'area') {
      const last = candles[candles.length - 1];
      const first = candles[0];
      const areaColor = last.close >= first.open ? cUp : cDown;

      const grad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
      grad.addColorStop(0, last.close >= first.open ? 'rgba(16,185,129,0.28)' : 'rgba(239,68,68,0.28)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.beginPath();
      candles.forEach((c, i) => {
        const x = idxToX(i);
        const y = priceToY(c.close);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = areaColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.lineTo(idxToX(candles.length - 1), padTop + plotH);
      ctx.lineTo(idxToX(0), padTop + plotH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    } else {
      const bodyW = Math.max(2, Math.min(11, stepX * 0.65));
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const x = idxToX(i);
        const isUp = c.close >= c.open;
        const color = isUp ? cUp : cDown;

        // Wick
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, priceToY(c.high));
        ctx.lineTo(x, priceToY(c.low));
        ctx.stroke();

        // Body
        const yOpen = priceToY(c.open);
        const yClose = priceToY(c.close);
        const top = Math.min(yOpen, yClose);
        const bh = Math.max(1.5, Math.abs(yClose - yOpen));
        ctx.fillStyle = color;
        ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
      }
    }

    // Moving Averages
    const drawMaLine = (values, color) => {
      ctx.beginPath();
      let started = false;
      values.forEach((v, i) => {
        if (v === null) return;
        const x = idxToX(i);
        const y = priceToY(v);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    };
    if (state.showMa7) drawMaLine(calcSma(candles, 7), cAmber);
    if (state.showMa25) drawMaLine(calcSma(candles, 25), cCyan);

    // Position Entry / SL / TP Overlay Lines
    const drawOverlayLine = (price, color, label) => {
      if (!price || price < minP || price > maxP) return;
      const y = priceToY(price);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = color;
      ctx.fillRect(padLeft + 6, y - 9, 86, 16);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, padLeft + 10, y - 1);
    };

    if (pos) {
      drawOverlayLine(pos.avgPrice, cAccent, `AVG ${formatPrice(pos.avgPrice, state.selectedSymbol)}`);
      if (pos.stopLoss) drawOverlayLine(pos.stopLoss, cDown, `SL ${formatPrice(pos.stopLoss, state.selectedSymbol)}`);
      if (pos.takeProfit) drawOverlayLine(pos.takeProfit, cUp, `TP ${formatPrice(pos.takeProfit, state.selectedSymbol)}`);
    }

    // Current Price Line + Pill
    const lastCandle = candles[candles.length - 1];
    const lastY = priceToY(lastCandle.close);
    const liveCol = lastCandle.close >= lastCandle.open ? cUp : cDown;
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = liveCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, lastY);
    ctx.lineTo(padLeft + plotW, lastY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = liveCol;
    ctx.fillRect(padLeft + plotW + 2, lastY - 10, padRight - 6, 20);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10.5px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatPrice(lastCandle.close, state.selectedSymbol).replace('$', ''), padLeft + plotW + 6, lastY);

    // Interactive Crosshair
    if (state.hoverIndex >= 0 && state.hoverIndex < candles.length) {
      const hc = candles[state.hoverIndex];
      const hx = idxToX(state.hoverIndex);
      const hy = priceToY(hc.close);

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(148,163,184,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, padTop + plotH);
      ctx.moveTo(padLeft, hy);
      ctx.lineTo(padLeft + plotW, hy);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEquityChart() {
    const canvas = els.equityCanvas;
    if (!canvas || els.terminalView.hidden || state.activeLedgerTab !== 'analytics') return;
    const parent = canvas.parentElement;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const pts = [...state.equityHistory];
    const curEq = computeTotalEquity();
    if (state.user) {
      pts.push({ equity: curEq, recordedAt: new Date().toISOString() });
    }
    if (pts.length < 2) {
      ctx.fillStyle = '#64748b';
      ctx.font = '12px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Make trades to build your equity curve', w / 2, h / 2);
      return;
    }

    let minE = Math.min(...pts.map((p) => p.equity));
    let maxE = Math.max(...pts.map((p) => p.equity));
    const span = Math.max(maxE - minE, maxE * 0.02, 10);
    minE -= span * 0.12;
    maxE += span * 0.12;

    const padX = 12;
    const padY = 14;
    const pw = w - padX * 2;
    const ph = h - padY * 2;
    const up = pts[pts.length - 1].equity >= pts[0].equity;
    const stroke = up ? '#10b981' : '#ef4444';

    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = padX + (i / (pts.length - 1)) * pw;
      const y = padY + ((maxE - p.equity) / (maxE - minE)) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.lineTo(padX + pw, padY + ph);
    ctx.lineTo(padX, padY + ph);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, padY, 0, padY + ph);
    grad.addColorStop(0, up ? 'rgba(16,185,129,0.28)' : 'rgba(239,68,68,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fill();
  }

  function computeTotalEquity() {
    if (!state.user) return 0;
    let holdingsVal = 0;
    for (const p of state.positions) {
      const q = getQuote(p.symbol);
      const livePx = q ? q.price : p.avgPrice;
      holdingsVal += p.qty * livePx;
    }
    return (state.user.balance || 0) + (state.user.reservedCash || 0) + holdingsVal;
  }

  function renderHeaderKpis() {
    if (!state.user) return;
    let holdingsVal = 0;
    let costBasis = 0;
    for (const p of state.positions) {
      const q = getQuote(p.symbol);
      const px = q ? q.price : p.avgPrice;
      holdingsVal += p.qty * px;
      costBasis += p.qty * p.avgPrice;
    }
    const unrealized = holdingsVal - costBasis;
    const cash = state.user.balance || 0;
    const reserved = state.user.reservedCash || 0;
    const equity = cash + reserved + holdingsVal;
    const realized = state.user.realizedPnl || 0;

    els.kpiEquity.textContent = formatMoney(equity);
    els.kpiCash.textContent = formatMoney(cash);
    els.kpiUnrealized.textContent = formatMoney(unrealized, true);
    els.kpiUnrealized.className = `kpi-val mono ${unrealized >= 0 ? 'pos' : 'neg'}`;
    els.kpiRealized.textContent = formatMoney(realized, true);
    els.kpiRealized.className = `kpi-val mono ${realized >= 0 ? 'pos' : 'neg'}`;
  }

  function renderPositions() {
    els.cntPositions.textContent = String(state.positions.length);
    if (state.positions.length === 0) {
      els.positionsTbody.innerHTML = `<tr><td colspan="8" class="empty-cell">No open positions yet. Buy any stock or crypto from the Order Ticket →</td></tr>`;
      return;
    }

    els.positionsTbody.innerHTML = state.positions
      .map((p) => {
        const q = getQuote(p.symbol);
        const livePx = q ? q.price : p.avgPrice;
        const val = p.qty * livePx;
        const pnl = (livePx - p.avgPrice) * p.qty;
        const pct = p.avgPrice > 0 ? ((livePx - p.avgPrice) / p.avgPrice) * 100 : 0;
        const cls = pnl >= 0 ? 'pos' : 'neg';
        const sign = pnl >= 0 ? '+' : '';
        const slTpTxt =
          p.stopLoss || p.takeProfit
            ? `${p.stopLoss ? 'SL ' + formatPrice(p.stopLoss, p.symbol) : ''}${p.stopLoss && p.takeProfit ? ' / ' : ''}${p.takeProfit ? 'TP ' + formatPrice(p.takeProfit, p.symbol) : ''}`
            : '—';

        return `
          <tr>
            <td>
              <button type="button" class="mini-act" data-select-sym="${p.symbol}"><strong>${p.symbol}</strong></button>
            </td>
            <td class="num mono">${formatQty(p.qty)}</td>
            <td class="num mono">${formatPrice(p.avgPrice, p.symbol)}</td>
            <td class="num mono">${formatPrice(livePx, p.symbol)}</td>
            <td class="num mono">${formatShortMoney(val)}</td>
            <td class="num mono ${cls}">${formatShortMoney(pnl, true)} (${sign}${pct.toFixed(2)}%)</td>
            <td class="mono muted-sm">${slTpTxt}</td>
            <td class="num">
              <div class="inline-actions">
                <button type="button" class="mini-act" data-edit-sltp="${p.symbol}">SL/TP</button>
                <button type="button" class="mini-act" data-quick-sell="${p.symbol}" data-pct="0.5">50%</button>
                <button type="button" class="mini-act danger" data-quick-sell="${p.symbol}" data-pct="1">Sell All</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderOpenOrders() {
    els.cntOrders.textContent = String(state.openOrders.length);
    if (state.openOrders.length === 0) {
      els.openOrdersTbody.innerHTML = `<tr><td colspan="8" class="empty-cell">No pending limit orders. Switch Order Ticket to Limit to set target entry/exit prices.</td></tr>`;
      return;
    }

    els.openOrdersTbody.innerHTML = state.openOrders
      .map((o) => {
        const q = getQuote(o.symbol);
        const livePx = q ? q.price : 0;
        const sideCls = o.side === 'BUY' ? 'buy' : 'sell';
        return `
          <tr>
            <td><strong>${o.symbol}</strong></td>
            <td><span class="side-pill ${sideCls}">${o.side}</span></td>
            <td>${o.orderType}</td>
            <td class="num mono">${formatQty(o.qty)}</td>
            <td class="num mono">${formatPrice(o.limitPrice, o.symbol)}</td>
            <td class="num mono">${formatPrice(livePx, o.symbol)}</td>
            <td class="num mono">${formatShortMoney(o.totalAmount)}</td>
            <td class="num">
              <button type="button" class="mini-act danger" data-cancel-order="${o.id}">Cancel</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderHistory() {
    const list = state.orderHistory.filter((o) => {
      if (state.historyFilter === 'ALL') return true;
      return o.side === state.historyFilter;
    });
    if (list.length === 0) {
      els.historyTbody.innerHTML = `<tr><td colspan="7" class="empty-cell">No matching trade history yet.</td></tr>`;
      return;
    }

    els.historyTbody.innerHTML = list
      .map((o) => {
        const dt = new Date(o.filledAt || o.createdAt);
        const timeStr = dt.toLocaleString('en-GB', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const sideCls = o.side === 'BUY' ? 'buy' : o.side === 'SELL' ? 'sell' : 'deposit';
        const pnlHtml =
          o.side === 'SELL' && o.status === 'FILLED'
            ? `<span class="${o.realizedPnl >= 0 ? 'pos' : 'neg'}">${formatShortMoney(o.realizedPnl, true)}</span>`
            : '—';
        return `
          <tr>
            <td class="muted-sm mono">${timeStr}</td>
            <td><strong>${o.symbol}</strong></td>
            <td><span class="side-pill ${sideCls}">${o.side} · ${o.orderType}</span></td>
            <td class="num mono">${o.symbol === 'USD' ? '—' : formatQty(o.qty)}</td>
            <td class="num mono">${o.executedPrice ? formatPrice(o.executedPrice, o.symbol) : '—'}</td>
            <td class="num mono">${formatShortMoney(o.totalAmount)}</td>
            <td class="num mono">${pnlHtml}</td>
          </tr>
        `;
      })
      .join('');
  }

  function renderAnalytics() {
    if (!state.user) return;
    const totalEq = computeTotalEquity();
    const startBal = state.user.startingBalance || 10000;
    const retDollar = totalEq - startBal;
    const retPct = startBal > 0 ? (retDollar / startBal) * 100 : 0;

    els.analyticsReturnBadge.textContent = `${retPct >= 0 ? '+' : ''}${retPct.toFixed(2)}%`;
    els.analyticsReturnBadge.className = `mono ${retPct >= 0 ? 'pos' : 'neg'}`;
    els.statReturn.textContent = formatShortMoney(retDollar, true);
    els.statReturn.className = `mono ${retDollar >= 0 ? 'pos' : 'neg'}`;
    els.statWinRate.textContent = `${state.stats.winRate}%`;
    els.statTotalTrades.textContent = String(state.stats.totalTrades);
    els.statClosedSells.textContent = String(state.stats.closedSellCount);

    // Allocation bars
    const slices = [
      { label: 'Cash + Reserved', value: (state.user.balance || 0) + (state.user.reservedCash || 0) },
      ...state.positions.map((p) => {
        const q = getQuote(p.symbol);
        return { label: p.symbol, value: p.qty * (q ? q.price : p.avgPrice) };
      }),
    ].filter((s) => s.value > 0);
    slices.sort((a, b) => b.value - a.value);

    const denom = Math.max(totalEq, 1);
    els.allocBars.innerHTML = slices
      .slice(0, 6)
      .map((s) => {
        const pct = Math.min(100, (s.value / denom) * 100);
        return `
          <div class="alloc-row">
            <div class="alloc-row-top">
              <span><strong>${escapeHtml(s.label)}</strong></span>
              <span class="mono">${formatShortMoney(s.value)} (${pct.toFixed(1)}%)</span>
            </div>
            <div class="alloc-track"><div class="alloc-fill" style="width:${pct.toFixed(1)}%"></div></div>
          </div>
        `;
      })
      .join('');

    drawEquityChart();
  }

  function renderLeaderboard() {
    if (state.leaderboard.length === 0) {
      els.leaderboardTbody.innerHTML = `<tr><td colspan="6" class="empty-cell">Click Refresh to load leaderboard rankings…</td></tr>`;
      return;
    }
    els.leaderboardTbody.innerHTML = state.leaderboard
      .map((r) => {
        const medal = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : `#${r.rank}`;
        const retCls = r.returnPct >= 0 ? 'pos' : 'neg';
        const sign = r.returnPct >= 0 ? '+' : '';
        return `
          <tr ${r.isYou ? 'style="background:var(--accent-soft)"' : ''}>
            <td class="mono"><strong>${medal}</strong></td>
            <td>
              <strong>${escapeHtml(r.displayName)}</strong>
              ${r.isYou ? '<span class="side-pill deposit">YOU</span>' : ''}
            </td>
            <td class="num mono">${formatShortMoney(r.totalEquity)}</td>
            <td class="num mono ${retCls}">${sign}${r.returnPct.toFixed(2)}%</td>
            <td class="num mono ${r.realizedPnl >= 0 ? 'pos' : 'neg'}">${formatShortMoney(r.realizedPnl, true)}</td>
            <td class="num mono">${r.trades}</td>
          </tr>
        `;
      })
      .join('');
  }

  function getOrderTicketComputed() {
    const q = getQuote(state.selectedSymbol);
    const spotPrice = q ? q.price : 0;
    const isLimit = state.orderType === 'LIMIT';
    const limitPx = Number(els.orderLimitPrice.value);
    const execPrice = isLimit && limitPx > 0 ? limitPx : spotPrice;
    const rawVal = Number(els.orderInputVal.value) || 0;

    let shares = 0;
    let total = 0;
    if (state.inputMode === 'usd') {
      total = Math.max(0, rawVal);
      shares = execPrice > 0 ? total / execPrice : 0;
    } else {
      shares = Math.max(0, rawVal);
      total = shares * execPrice;
    }

    return { spotPrice, execPrice, shares, total };
  }

  function updateOrderTicketSummary() {
    const sym = state.selectedSymbol;
    const pos = getPosition(sym);
    const { execPrice, shares, total } = getOrderTicketComputed();
    const dict = I18N[state.lang];

    els.sumShares.textContent = shares.toFixed(4);
    els.sumPrice.textContent = formatPrice(execPrice, sym);
    els.sumTotal.textContent = formatShortMoney(total);

    if (state.orderSide === 'BUY') {
      els.sumAvailLabel.textContent = dict.availCash;
      els.sumAvail.textContent = formatShortMoney(state.user ? state.user.balance : 0);
      els.submitOrderBtn.className = 'btn btn-emerald btn-lg btn-block';
      els.submitOrderBtn.textContent = state.orderType === 'LIMIT' ? `PLACE LIMIT BUY ${sym}` : `BUY ${sym}`;
      els.ticketSlTpBox.hidden = state.orderType !== 'MARKET';
    } else {
      const availQty = pos ? pos.availableQty : 0;
      els.sumAvailLabel.textContent = dict.availShares;
      els.sumAvail.textContent = `${formatQty(availQty)} ${sym}`;
      els.submitOrderBtn.className = 'btn btn-danger btn-lg btn-block';
      els.submitOrderBtn.textContent = state.orderType === 'LIMIT' ? `PLACE LIMIT SELL ${sym}` : `SELL ${sym}`;
      els.ticketSlTpBox.hidden = true;
    }

    if (pos) {
      const q = getQuote(sym);
      const livePx = q ? q.price : pos.avgPrice;
      const pnl = (livePx - pos.avgPrice) * pos.qty;
      els.holdingMini.hidden = false;
      els.holdMiniQty.textContent = `${formatQty(pos.qty)} ${sym}`;
      els.holdMiniAvg.textContent = formatPrice(pos.avgPrice, sym);
      els.holdMiniPnl.textContent = formatShortMoney(pnl, true);
      els.holdMiniPnl.className = `mono ${pnl >= 0 ? 'pos' : 'neg'}`;
    } else {
      els.holdingMini.hidden = true;
    }
  }

  function renderAllTerminal() {
    renderTickerTape();
    renderMarketList();
    renderSelectedHeader();
    drawChart();
    renderHeaderKpis();
    renderPositions();
    renderOpenOrders();
    renderHistory();
    renderAnalytics();
    renderLeaderboard();
    updateOrderTicketSummary();
  }

  function selectAsset(symbol) {
    if (!window.StockMarketEngine.ASSET_MAP.has(symbol)) return;
    state.selectedSymbol = symbol;
    state.hoverIndex = -1;
    const q = getQuote(symbol);
    els.orderLimitPrice.value = q ? q.price : '';
    refreshLocalQuotesAndCharts();
    renderMarketList();
    renderSelectedHeader();
    drawChart();
    updateOrderTicketSummary();

    if (window.innerWidth <= 960) {
      switchMobilePanel('chart');
    }
  }

  function switchMobilePanel(target) {
    document.querySelectorAll('[data-mobile-panel]').forEach((el) => {
      el.classList.toggle('active-mobile-panel', el.getAttribute('data-mobile-panel') === target);
    });
    document.querySelectorAll('.mnav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-mob-target') === target);
    });
    if (target === 'chart') {
      requestAnimationFrame(() => drawChart());
    }
  }

  function switchLedgerTab(tab) {
    state.activeLedgerTab = tab;
    document.querySelectorAll('.ledger-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
    });
    document.querySelectorAll('.ledger-pane').forEach((pane) => {
      pane.hidden = pane.id !== `pane-${tab}`;
    });
    if (tab === 'analytics') {
      requestAnimationFrame(() => drawEquityChart());
    } else if (tab === 'leaderboard' && state.leaderboard.length === 0) {
      fetchLeaderboard();
    }
  }

  async function fetchLeaderboard() {
    try {
      const data = await apiFetch('/api/stock?action=leaderboard');
      applyServerState(data);
      renderLeaderboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function checkTriggeredOrdersIfNeeded() {
    if (!state.token || !state.user || state.checkingOrders) return;
    const nowMs = getServerNowMs();
    let shouldCheck = false;

    for (const o of state.openOrders) {
      const px = window.StockMarketEngine.getPriceAt(o.symbol, nowMs, state.anchors);
      if (!px) continue;
      if (o.side === 'BUY' && px <= o.limitPrice) shouldCheck = true;
      if (o.side === 'SELL' && px >= o.limitPrice) shouldCheck = true;
    }

    for (const p of state.positions) {
      if (!p.stopLoss && !p.takeProfit) continue;
      const px = window.StockMarketEngine.getPriceAt(p.symbol, nowMs, state.anchors);
      if (!px) continue;
      if (p.stopLoss && px <= p.stopLoss) shouldCheck = true;
      if (p.takeProfit && px >= p.takeProfit) shouldCheck = true;
    }

    if (!shouldCheck) return;
    state.checkingOrders = true;
    try {
      const res = await apiFetch('/api/stock', {
        method: 'POST',
        body: { action: 'check_orders' },
      });
      applyServerState(res);
      if (Array.isArray(res.executions) && res.executions.length > 0) {
        playChime('buy');
        for (const ex of res.executions) {
          showToast(
            `${ex.type.replace('_', ' ')}: ${formatQty(ex.qty)} ${ex.symbol} @ ${formatPrice(ex.price, ex.symbol)}`,
            'info'
          );
        }
        renderAllTerminal();
      }
    } catch (_) {
      // Retry on next tick
    } finally {
      state.checkingOrders = false;
    }
  }

  // ── Event Handlers ───────────────────────────────────────────
  function bindEvents() {
    els.authThemeBtn.addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark'));
    els.termThemeBtn.addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark'));
    els.authLangBtn.addEventListener('click', () => applyLanguage(state.lang === 'en' ? 'bn' : 'en'));
    els.termLangBtn.addEventListener('click', () => applyLanguage(state.lang === 'en' ? 'bn' : 'en'));

    els.soundToggleBtn.addEventListener('click', () => {
      state.sound = !state.sound;
      localStorage.setItem(STORAGE_SOUND, state.sound ? 'on' : 'off');
      applySoundAndBdtUI();
    });

    els.bdtToggleBtn.addEventListener('click', () => {
      state.showBdt = !state.showBdt;
      localStorage.setItem(STORAGE_BDT, state.showBdt ? 'on' : 'off');
      applySoundAndBdtUI();
      renderHeaderKpis();
    });

    // Auth Tabs
    els.tabLogin.addEventListener('click', () => {
      els.tabLogin.classList.add('active');
      els.tabRegister.classList.remove('active');
      els.loginForm.hidden = false;
      els.registerForm.hidden = true;
      setAuthAlert('');
    });
    els.tabRegister.addEventListener('click', () => {
      els.tabRegister.classList.add('active');
      els.tabLogin.classList.remove('active');
      els.registerForm.hidden = false;
      els.loginForm.hidden = true;
      setAuthAlert('');
    });

    document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.getAttribute('data-toggle-pass'));
        if (input) input.type = input.type === 'password' ? 'text' : 'password';
      });
    });

    // Login
    els.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setAuthAlert('');
      try {
        const res = await apiFetch('/api/stock-auth', {
          method: 'POST',
          body: {
            action: 'login',
            username: els.loginUsername.value.trim(),
            password: els.loginPassword.value,
          },
        });
        state.token = res.token;
        localStorage.setItem(STORAGE_TOKEN, res.token);
        await bootstrapTerminal();
        showToast(`Welcome back, ${res.user.displayName}!`);
      } catch (err) {
        setAuthAlert(err.message, 'error');
      }
    });

    // Register
    els.registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setAuthAlert('');
      try {
        const res = await apiFetch('/api/stock-auth', {
          method: 'POST',
          body: {
            action: 'register',
            username: els.regUsername.value.trim(),
            password: els.regPassword.value,
            initialBalance: Number(els.regBalance.value) || 10000,
          },
        });
        state.token = res.token;
        localStorage.setItem(STORAGE_TOKEN, res.token);
        await bootstrapTerminal();
        showToast(`Account created with ${formatShortMoney(res.user.balance)}!`);
      } catch (err) {
        setAuthAlert(err.message, 'error');
      }
    });

    // 1-Click Instant Demo
    const handleInstantDemo = async () => {
      setAuthAlert('');
      try {
        els.instantDemoBtn.disabled = true;
        els.authCardDemoBtn.disabled = true;
        const res = await apiFetch('/api/stock-auth', {
          method: 'POST',
          body: { action: 'demo' },
        });
        state.token = res.token;
        localStorage.setItem(STORAGE_TOKEN, res.token);
        await bootstrapTerminal();
        showToast(`Demo ready! Trading as ${res.user.displayName} ($10,000)`);
      } catch (err) {
        setAuthAlert(err.message, 'error');
      } finally {
        els.instantDemoBtn.disabled = false;
        els.authCardDemoBtn.disabled = false;
      }
    };
    els.instantDemoBtn.addEventListener('click', handleInstantDemo);
    els.authCardDemoBtn.addEventListener('click', handleInstantDemo);

    // Logout
    els.logoutBtn.addEventListener('click', async () => {
      try {
        await apiFetch('/api/stock-auth', { method: 'POST', body: { action: 'logout' } });
      } catch (_) {
        // Ignore network errors on logout
      }
      state.token = '';
      state.user = null;
      localStorage.removeItem(STORAGE_TOKEN);
      showAuthScreen();
    });

    // Sync Live Prices
    els.syncLiveBtn.addEventListener('click', async () => {
      try {
        els.syncLiveBtn.disabled = true;
        const res = await apiFetch('/api/stock', {
          method: 'POST',
          body: { action: 'sync_live_prices' },
        });
        applyServerState(res);
        refreshLocalQuotesAndCharts();
        renderAllTerminal();
        showToast(
          res.syncedCount > 0
            ? `Synced ${res.syncedCount} live market spot anchors!`
            : 'Market anchors are already up to date.'
        );
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        els.syncLiveBtn.disabled = false;
      }
    });

    // Ticker & Market Delegation
    els.tickerTrack.addEventListener('click', (e) => {
      const item = e.target.closest('[data-pick-sym]');
      if (item) selectAsset(item.getAttribute('data-pick-sym'));
    });

    els.marketSearchInput.addEventListener('input', () => {
      state.marketSearch = els.marketSearchInput.value;
      renderMarketList();
    });

    els.catTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-tab');
      if (!btn) return;
      state.marketCategory = btn.getAttribute('data-cat');
      els.catTabs.querySelectorAll('.cat-tab').forEach((b) => b.classList.toggle('active', b === btn));
      renderMarketList();
    });

    els.marketList.addEventListener('click', async (e) => {
      const starBtn = e.target.closest('[data-star-sym]');
      if (starBtn) {
        e.stopPropagation();
        const sym = starBtn.getAttribute('data-star-sym');
        await toggleWatchlist(sym);
        return;
      }
      const row = e.target.closest('[data-select-sym]');
      if (row) selectAsset(row.getAttribute('data-select-sym'));
    });

    els.selWatchBtn.addEventListener('click', () => toggleWatchlist(state.selectedSymbol));

    // Chart Controls
    els.chartTypeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chart-type]');
      if (!btn) return;
      state.chartType = btn.getAttribute('data-chart-type');
      els.chartTypeGroup.querySelectorAll('.tool-chip').forEach((b) => b.classList.toggle('active', b === btn));
      drawChart();
    });

    els.timeframeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tf]');
      if (!btn) return;
      state.timeframe = btn.getAttribute('data-tf');
      els.timeframeGroup.querySelectorAll('.tool-chip').forEach((b) => b.classList.toggle('active', b === btn));
      refreshLocalQuotesAndCharts();
      drawChart();
    });

    els.toggleMa7Btn.addEventListener('click', () => {
      state.showMa7 = !state.showMa7;
      els.toggleMa7Btn.classList.toggle('active', state.showMa7);
      drawChart();
    });
    els.toggleMa25Btn.addEventListener('click', () => {
      state.showMa25 = !state.showMa25;
      els.toggleMa25Btn.classList.toggle('active', state.showMa25);
      drawChart();
    });
    els.toggleVolBtn.addEventListener('click', () => {
      state.showVol = !state.showVol;
      els.toggleVolBtn.classList.toggle('active', state.showVol);
      drawChart();
    });

    // Canvas Crosshair Hover
    els.priceCanvas.addEventListener('mousemove', (e) => {
      if (state.candles.length === 0) return;
      const rect = els.priceCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const plotW = Math.max(40, rect.width - 84);
      const rel = (x - 10) / plotW;
      const idx = Math.floor(rel * state.candles.length);
      if (idx >= 0 && idx < state.candles.length) {
        state.hoverIndex = idx;
        updateOhlcvReadout();
        drawChart();
      }
    });
    els.priceCanvas.addEventListener('mouseleave', () => {
      state.hoverIndex = -1;
      updateOhlcvReadout();
      drawChart();
    });

    // Order Ticket Controls
    els.sideBuyBtn.addEventListener('click', () => {
      state.orderSide = 'BUY';
      els.sideBuyBtn.classList.add('active');
      els.sideSellBtn.classList.remove('active');
      updateOrderTicketSummary();
    });
    els.sideSellBtn.addEventListener('click', () => {
      state.orderSide = 'SELL';
      els.sideSellBtn.classList.add('active');
      els.sideBuyBtn.classList.remove('active');
      updateOrderTicketSummary();
    });

    els.typeMarketBtn.addEventListener('click', () => {
      state.orderType = 'MARKET';
      els.typeMarketBtn.classList.add('active');
      els.typeLimitBtn.classList.remove('active');
      els.limitPriceWrap.hidden = true;
      updateOrderTicketSummary();
    });
    els.typeLimitBtn.addEventListener('click', () => {
      state.orderType = 'LIMIT';
      els.typeLimitBtn.classList.add('active');
      els.typeMarketBtn.classList.remove('active');
      els.limitPriceWrap.hidden = false;
      const q = getQuote(state.selectedSymbol);
      if (q && !els.orderLimitPrice.value) {
        els.orderLimitPrice.value = q.price;
      }
      updateOrderTicketSummary();
    });

    document.querySelectorAll('[data-lim-pct]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pct = Number(btn.getAttribute('data-lim-pct'));
        const q = getQuote(state.selectedSymbol);
        if (!q) return;
        const asset = window.StockMarketEngine.ASSET_MAP.get(q.symbol);
        const dec = asset ? asset.decimals : 2;
        els.orderLimitPrice.value = (q.price * (1 + pct)).toFixed(dec);
        updateOrderTicketSummary();
      });
    });

    els.modeQtyBtn.addEventListener('click', () => {
      if (state.inputMode === 'qty') return;
      const { shares } = getOrderTicketComputed();
      state.inputMode = 'qty';
      els.modeQtyBtn.classList.add('active');
      els.modeUsdBtn.classList.remove('active');
      els.orderInputLabel.textContent = I18N[state.lang].sharesLabel;
      els.orderInputVal.value = shares > 0 ? Number(shares.toFixed(4)) : 1;
      updateOrderTicketSummary();
    });
    els.modeUsdBtn.addEventListener('click', () => {
      if (state.inputMode === 'usd') return;
      const { total } = getOrderTicketComputed();
      state.inputMode = 'usd';
      els.modeUsdBtn.classList.add('active');
      els.modeQtyBtn.classList.remove('active');
      els.orderInputLabel.textContent = I18N[state.lang].usdAmountLabel;
      els.orderInputVal.value = total > 0 ? Number(total.toFixed(2)) : 100;
      updateOrderTicketSummary();
    });

    els.orderInputVal.addEventListener('input', updateOrderTicketSummary);
    els.orderLimitPrice.addEventListener('input', updateOrderTicketSummary);

    document.querySelectorAll('[data-alloc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pct = Number(btn.getAttribute('data-alloc'));
        const q = getQuote(state.selectedSymbol);
        const execPrice =
          state.orderType === 'LIMIT' && Number(els.orderLimitPrice.value) > 0
            ? Number(els.orderLimitPrice.value)
            : q
              ? q.price
              : 0;
        if (execPrice <= 0) return;

        if (state.orderSide === 'BUY') {
          const budget = ((state.user ? state.user.balance : 0) * pct) * (pct === 1 ? 0.999 : 1);
          if (state.inputMode === 'usd') {
            els.orderInputVal.value = Math.max(0, Math.floor(budget * 100) / 100);
          } else {
            els.orderInputVal.value = Math.max(0, Math.floor((budget / execPrice) * 10000) / 10000);
          }
        } else {
          const pos = getPosition(state.selectedSymbol);
          const avail = pos ? pos.availableQty : 0;
          const sellQty = Math.floor(avail * pct * 1000000) / 1000000;
          if (state.inputMode === 'usd') {
            els.orderInputVal.value = Math.floor(sellQty * execPrice * 100) / 100;
          } else {
            els.orderInputVal.value = sellQty;
          }
        }
        updateOrderTicketSummary();
      });
    });

    // Submit Buy / Sell Order
    els.orderForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busy) return;
      const { shares } = getOrderTicketComputed();
      if (!Number.isFinite(shares) || shares < 0.0001) {
        showToast('Enter a valid quantity (min 0.0001 shares).', 'error');
        return;
      }

      const payload = {
        action: state.orderSide === 'BUY' ? 'buy' : 'sell',
        symbol: state.selectedSymbol,
        orderType: state.orderType,
        qty: Number(shares.toFixed(6)),
      };

      if (state.orderType === 'LIMIT') {
        const lp = Number(els.orderLimitPrice.value);
        if (!Number.isFinite(lp) || lp <= 0) {
          showToast('Enter a valid limit price.', 'error');
          return;
        }
        payload.limitPrice = lp;
      } else if (state.orderSide === 'BUY') {
        if (els.ticketSl.value) payload.stopLoss = Number(els.ticketSl.value);
        if (els.ticketTp.value) payload.takeProfit = Number(els.ticketTp.value);
      }

      try {
        state.busy = true;
        els.submitOrderBtn.disabled = true;
        const res = await apiFetch('/api/stock', { method: 'POST', body: payload });
        applyServerState(res);
        playChime(state.orderSide === 'BUY' ? 'buy' : 'sell');
        if (res.execution) {
          const ex = res.execution;
          const pnlMsg =
            ex.side === 'SELL' ? ` · P&L ${formatShortMoney(ex.tradePnl, true)}` : '';
          showToast(`${ex.side} ${formatQty(ex.qty)} ${ex.symbol} @ ${formatPrice(ex.price, ex.symbol)}${pnlMsg}`);
        } else if (res.order) {
          showToast(`Limit ${res.order.side} placed for ${formatQty(res.order.qty)} ${res.order.symbol}`);
        }
        els.ticketSl.value = '';
        els.ticketTp.value = '';
        renderAllTerminal();
      } catch (err) {
        playChime('error');
        showToast(err.message, 'error');
      } finally {
        state.busy = false;
        els.submitOrderBtn.disabled = false;
      }
    });

    // Quick Sell buttons in Ticket & Positions Table
    els.quickSellHalfBtn.addEventListener('click', () => quickSellPosition(state.selectedSymbol, 0.5));
    els.quickSellAllBtn.addEventListener('click', () => quickSellPosition(state.selectedSymbol, 1));

    els.positionsTbody.addEventListener('click', (e) => {
      const symBtn = e.target.closest('[data-select-sym]');
      if (symBtn) {
        selectAsset(symBtn.getAttribute('data-select-sym'));
        return;
      }
      const sltpBtn = e.target.closest('[data-edit-sltp]');
      if (sltpBtn) {
        openSlTpModal(sltpBtn.getAttribute('data-edit-sltp'));
        return;
      }
      const sellBtn = e.target.closest('[data-quick-sell]');
      if (sellBtn) {
        quickSellPosition(sellBtn.getAttribute('data-quick-sell'), Number(sellBtn.getAttribute('data-pct')));
      }
    });

    els.openOrdersTbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-cancel-order]');
      if (!btn) return;
      try {
        btn.disabled = true;
        const res = await apiFetch('/api/stock', {
          method: 'POST',
          body: { action: 'cancel_order', orderId: Number(btn.getAttribute('data-cancel-order')) },
        });
        applyServerState(res);
        renderAllTerminal();
        showToast('Open order cancelled.', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Ledger Tabs & History Filters
    document.querySelectorAll('.ledger-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchLedgerTab(btn.getAttribute('data-tab')));
    });

    document.querySelectorAll('[data-hist-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.historyFilter = btn.getAttribute('data-hist-filter');
        document.querySelectorAll('[data-hist-filter]').forEach((b) => b.classList.toggle('active', b === btn));
        renderHistory();
      });
    });

    els.exportCsvBtn.addEventListener('click', exportHistoryCsv);
    els.refreshLeaderboardBtn.addEventListener('click', fetchLeaderboard);

    // Wallet Modal
    els.openWalletBtn.addEventListener('click', () => {
      els.walletAmountInput.value = state.user ? Number(state.user.balance.toFixed(2)) : 10000;
      els.walletModal.hidden = false;
    });
    els.closeWalletBtn.addEventListener('click', () => (els.walletModal.hidden = true));
    els.walletModal.addEventListener('click', (e) => {
      if (e.target === els.walletModal) els.walletModal.hidden = true;
    });

    document.querySelectorAll('[data-preset-bal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        els.walletAmountInput.value = btn.getAttribute('data-preset-bal');
      });
    });

    els.saveBalanceBtn.addEventListener('click', async () => {
      const amt = Number(els.walletAmountInput.value);
      if (!Number.isFinite(amt) || amt < 0) {
        showToast('Please enter a valid non-negative balance.', 'error');
        return;
      }
      try {
        els.saveBalanceBtn.disabled = true;
        const res = await apiFetch('/api/stock', {
          method: 'POST',
          body: { action: 'update_balance', amount: amt },
        });
        applyServerState(res);
        renderAllTerminal();
        els.walletModal.hidden = true;
        showToast(`Cash balance updated to ${formatShortMoney(amt)}!`);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        els.saveBalanceBtn.disabled = false;
      }
    });

    els.resetAccountBtn.addEventListener('click', async () => {
      const startAmt = Number(els.walletAmountInput.value) >= 100 ? Number(els.walletAmountInput.value) : 10000;
      try {
        els.resetAccountBtn.disabled = true;
        const res = await apiFetch('/api/stock', {
          method: 'POST',
          body: { action: 'reset_account', startingBalance: startAmt },
        });
        applyServerState(res);
        renderAllTerminal();
        els.walletModal.hidden = true;
        showToast(`Portfolio reset with ${formatShortMoney(startAmt)}!`);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        els.resetAccountBtn.disabled = false;
      }
    });

    // SL/TP Modal
    els.closeSlTpBtn.addEventListener('click', () => (els.slTpModal.hidden = true));
    els.slTpModal.addEventListener('click', (e) => {
      if (e.target === els.slTpModal) els.slTpModal.hidden = true;
    });
    els.clearSlTpBtn.addEventListener('click', () => {
      els.modalSlInput.value = '';
      els.modalTpInput.value = '';
    });
    els.slTpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.editingSlTpSymbol) return;
      try {
        const res = await apiFetch('/api/stock', {
          method: 'POST',
          body: {
            action: 'set_sl_tp',
            symbol: state.editingSlTpSymbol,
            stopLoss: els.modalSlInput.value ? Number(els.modalSlInput.value) : null,
            takeProfit: els.modalTpInput.value ? Number(els.modalTpInput.value) : null,
          },
        });
        applyServerState(res);
        renderAllTerminal();
        els.slTpModal.hidden = true;
        showToast(`Updated risk triggers for ${state.editingSlTpSymbol}.`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Mobile Nav
    els.mobileNav.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mob-target]');
      if (btn) switchMobilePanel(btn.getAttribute('data-mob-target'));
    });

    // Responsive Canvas Redraw
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        drawChart();
        drawEquityChart();
      }).observe(els.canvasStage);
    }
    window.addEventListener('resize', () => {
      drawChart();
      drawEquityChart();
    });
  }

  async function toggleWatchlist(symbol) {
    try {
      const res = await apiFetch('/api/stock', {
        method: 'POST',
        body: { action: 'toggle_watchlist', symbol },
      });
      state.watchlist = res.watchlist || [];
      renderMarketList();
      renderSelectedHeader();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function quickSellPosition(symbol, pct) {
    const pos = getPosition(symbol);
    if (!pos || pos.availableQty <= 0) {
      showToast('No available shares to sell.', 'error');
      return;
    }
    const closeAll = pct >= 1 && pos.reservedQty <= 0.000001;
    const qty = closeAll ? pos.availableQty : Math.floor(pos.availableQty * pct * 1000000) / 1000000;
    try {
      const res = await apiFetch('/api/stock', {
        method: 'POST',
        body: {
          action: 'sell',
          symbol,
          orderType: 'MARKET',
          qty,
          closeAll,
        },
      });
      applyServerState(res);
      playChime('sell');
      renderAllTerminal();
      if (res.execution) {
        showToast(
          `Sold ${formatQty(res.execution.qty)} ${symbol} · P&L ${formatShortMoney(res.execution.tradePnl, true)}`
        );
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function openSlTpModal(symbol) {
    const pos = getPosition(symbol);
    const q = getQuote(symbol);
    if (!pos) return;
    state.editingSlTpSymbol = symbol;
    els.slTpSym.textContent = symbol;
    els.slTpCurrentInfo.textContent = `Live: ${formatPrice(q ? q.price : pos.avgPrice, symbol)} · Avg Entry: ${formatPrice(pos.avgPrice, symbol)}`;
    els.modalSlInput.value = pos.stopLoss || '';
    els.modalTpInput.value = pos.takeProfit || '';
    els.slTpModal.hidden = false;
  }

  function exportHistoryCsv() {
    if (state.orderHistory.length === 0) {
      showToast('No trade history to export.', 'info');
      return;
    }
    const headers = ['Time', 'Symbol', 'Side', 'Type', 'Status', 'Qty', 'Price', 'Total', 'RealizedPnL'];
    const lines = [headers.join(',')];
    for (const o of state.orderHistory) {
      lines.push(
        [
          new Date(o.filledAt || o.createdAt).toISOString(),
          o.symbol,
          o.side,
          o.orderType,
          o.status,
          o.qty,
          o.executedPrice || '',
          o.totalAmount,
          o.realizedPnl,
        ].join(',')
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shourov-trade-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function bootstrapTerminal() {
    const data = await apiFetch(
      `/api/stock?action=bundle&symbol=${encodeURIComponent(state.selectedSymbol)}&timeframe=${encodeURIComponent(state.timeframe)}&leaderboard=1`
    );
    applyServerState(data);
    if (!state.user) {
      localStorage.removeItem(STORAGE_TOKEN);
      state.token = '';
      showAuthScreen();
      return;
    }
    showTerminalScreen();
  }

  async function init() {
    applyTheme(state.theme);
    applyLanguage(state.lang);
    applySoundAndBdtUI();
    bindEvents();

    // Instant local preview even before network completes
    refreshLocalQuotesAndCharts();
    renderAuthPreview();

    if (state.token) {
      try {
        await bootstrapTerminal();
      } catch (_) {
        state.token = '';
        localStorage.removeItem(STORAGE_TOKEN);
        showAuthScreen();
      }
    } else {
      // Also fetch latest server anchors/clock for auth preview
      try {
        const qData = await apiFetch('/api/stock?action=quotes');
        applyServerState(qData);
        refreshLocalQuotesAndCharts();
        renderAuthPreview();
      } catch (_) {
        // Fallback smoothly to deterministic client preview
      }
      showAuthScreen();
    }

    // 2-second live market tick loop
    setInterval(() => {
      refreshLocalQuotesAndCharts();
      if (!els.authView.hidden) {
        renderAuthPreview();
      }
      if (!els.terminalView.hidden && state.user) {
        renderTickerTape();
        renderMarketList();
        renderSelectedHeader();
        drawChart();
        renderHeaderKpis();
        renderPositions();
        renderOpenOrders();
        updateOrderTicketSummary();
        checkTriggeredOrdersIfNeeded();
      }
    }, 2000);

    // Light server anchor sync every 15s
    setInterval(async () => {
      if (els.terminalView.hidden || !state.token) return;
      try {
        const qData = await apiFetch('/api/stock?action=quotes');
        applyServerState(qData);
      } catch (_) {
        // Silent background retry
      }
    }, 15000);
  }

  init();
})();
