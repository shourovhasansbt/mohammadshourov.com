/**
 * Deterministic 24/7 Multi-Asset Market Simulator with Batch Live Anchor Sync.
 * 115 curated assets across US Tech/AI, Semiconductors (MU, NVDA, AMD), AI IPOs (ANT),
 * Finance, Healthcare, Consumer, Energy, Crypto, ETFs, and BD DSE Blue-Chips.
 */

const ASSETS = [
  // ── AI, Cloud & Big Tech (19) ────────────────────────────────
  { symbol: 'ANT', name: 'Anthropic, PBC', category: 'stock', sector: 'Frontier AI', basePrice: 111.83, vol: 0.030, marketCap: '240B', decimals: 2, binancePair: null, yahooSymbol: 'ANT' },
  { symbol: 'AAPL', name: 'Apple Inc.', category: 'stock', sector: 'Consumer Tech', basePrice: 351.94, vol: 0.013, marketCap: '5.10T', decimals: 2, binancePair: null, yahooSymbol: 'AAPL' },
  { symbol: 'MSFT', name: 'Microsoft Corp.', category: 'stock', sector: 'Cloud & AI', basePrice: 476.65, vol: 0.012, marketCap: '3.54T', decimals: 2, binancePair: null, yahooSymbol: 'MSFT' },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', category: 'stock', sector: 'AI & GPUs', basePrice: 152.47, vol: 0.024, marketCap: '3.74T', decimals: 2, binancePair: null, yahooSymbol: 'NVDA' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', category: 'stock', sector: 'Search & AI', basePrice: 292.26, vol: 0.015, marketCap: '3.56T', decimals: 2, binancePair: null, yahooSymbol: 'GOOGL' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'stock', sector: 'Cloud & Retail', basePrice: 261.81, vol: 0.016, marketCap: '2.76T', decimals: 2, binancePair: null, yahooSymbol: 'AMZN' },
  { symbol: 'META', name: 'Meta Platforms', category: 'stock', sector: 'Social & AI', basePrice: 644.53, vol: 0.018, marketCap: '1.62T', decimals: 2, binancePair: null, yahooSymbol: 'META' },
  { symbol: 'PLTR', name: 'Palantir Tech', category: 'stock', sector: 'Enterprise AI', basePrice: 182.87, vol: 0.032, marketCap: '418B', decimals: 2, binancePair: null, yahooSymbol: 'PLTR' },
  { symbol: 'ORCL', name: 'Oracle Corp.', category: 'stock', sector: 'Cloud & DB', basePrice: 108.12, vol: 0.017, marketCap: '302B', decimals: 2, binancePair: null, yahooSymbol: 'ORCL' },
  { symbol: 'CRM', name: 'Salesforce Inc.', category: 'stock', sector: 'Enterprise SaaS', basePrice: 195.30, vol: 0.018, marketCap: '188B', decimals: 2, binancePair: null, yahooSymbol: 'CRM' },
  { symbol: 'ADBE', name: 'Adobe Inc.', category: 'stock', sector: 'Creative Cloud', basePrice: 224.41, vol: 0.019, marketCap: '99B', decimals: 2, binancePair: null, yahooSymbol: 'ADBE' },
  { symbol: 'SNOW', name: 'Snowflake Inc.', category: 'stock', sector: 'Data Cloud', basePrice: 298.49, vol: 0.026, marketCap: '100B', decimals: 2, binancePair: null, yahooSymbol: 'SNOW' },
  { symbol: 'NET', name: 'Cloudflare Inc.', category: 'stock', sector: 'Edge & Security', basePrice: 328.36, vol: 0.027, marketCap: '112B', decimals: 2, binancePair: null, yahooSymbol: 'NET' },
  { symbol: 'DDOG', name: 'Datadog Inc.', category: 'stock', sector: 'Observability', basePrice: 187.50, vol: 0.023, marketCap: '64B', decimals: 2, binancePair: null, yahooSymbol: 'DDOG' },
  { symbol: 'CRWD', name: 'CrowdStrike', category: 'stock', sector: 'Cybersecurity', basePrice: 236.73, vol: 0.024, marketCap: '58B', decimals: 2, binancePair: null, yahooSymbol: 'CRWD' },
  { symbol: 'PANW', name: 'Palo Alto Net', category: 'stock', sector: 'Cybersecurity', basePrice: 403.33, vol: 0.019, marketCap: '134B', decimals: 2, binancePair: null, yahooSymbol: 'PANW' },
  { symbol: 'IBM', name: 'IBM Corp.', category: 'stock', sector: 'Enterprise Tech', basePrice: 253.63, vol: 0.013, marketCap: '234B', decimals: 2, binancePair: null, yahooSymbol: 'IBM' },
  { symbol: 'SAP', name: 'SAP SE', category: 'stock', sector: 'Enterprise ERP', basePrice: 206.08, vol: 0.015, marketCap: '241B', decimals: 2, binancePair: null, yahooSymbol: 'SAP' },
  { symbol: 'APP', name: 'AppLovin Corp.', category: 'stock', sector: 'AI AdTech', basePrice: 422.87, vol: 0.031, marketCap: '142B', decimals: 2, binancePair: null, yahooSymbol: 'APP' },

  // ── Semiconductors & Hardware (13) ───────────────────────────
  { symbol: 'MU', name: 'Micron Technology', category: 'stock', sector: 'Memory & HBM', basePrice: 731.05, vol: 0.028, marketCap: '815B', decimals: 2, binancePair: null, yahooSymbol: 'MU' },
  { symbol: 'AMD', name: 'AMD Inc.', category: 'stock', sector: 'Semiconductors', basePrice: 464.70, vol: 0.025, marketCap: '754B', decimals: 2, binancePair: null, yahooSymbol: 'AMD' },
  { symbol: 'AVGO', name: 'Broadcom Inc.', category: 'stock', sector: 'AI Silicon', basePrice: 343.05, vol: 0.021, marketCap: '1.60T', decimals: 2, binancePair: null, yahooSymbol: 'AVGO' },
  { symbol: 'TSM', name: 'TSMC', category: 'stock', sector: 'Foundry', basePrice: 373.94, vol: 0.019, marketCap: '1.94T', decimals: 2, binancePair: null, yahooSymbol: 'TSM' },
  { symbol: 'ASML', name: 'ASML Holding', category: 'stock', sector: 'Lithography', basePrice: 1322.34, vol: 0.020, marketCap: '520B', decimals: 2, binancePair: null, yahooSymbol: 'ASML' },
  { symbol: 'INTC', name: 'Intel Corp.', category: 'stock', sector: 'Semiconductors', basePrice: 61.45, vol: 0.027, marketCap: '264B', decimals: 2, binancePair: null, yahooSymbol: 'INTC' },
  { symbol: 'QCOM', name: 'Qualcomm Inc.', category: 'stock', sector: 'Mobile Chips', basePrice: 168.47, vol: 0.018, marketCap: '187B', decimals: 2, binancePair: null, yahooSymbol: 'QCOM' },
  { symbol: 'ARM', name: 'Arm Holdings', category: 'stock', sector: 'Chip Design', basePrice: 175.06, vol: 0.028, marketCap: '184B', decimals: 2, binancePair: null, yahooSymbol: 'ARM' },
  { symbol: 'TXN', name: 'Texas Instruments', category: 'stock', sector: 'Analog Chips', basePrice: 287.83, vol: 0.015, marketCap: '262B', decimals: 2, binancePair: null, yahooSymbol: 'TXN' },
  { symbol: 'AMAT', name: 'Applied Materials', category: 'stock', sector: 'Semi Equip', basePrice: 334.77, vol: 0.021, marketCap: '275B', decimals: 2, binancePair: null, yahooSymbol: 'AMAT' },
  { symbol: 'MRVL', name: 'Marvell Tech', category: 'stock', sector: 'Data Infra', basePrice: 153.96, vol: 0.025, marketCap: '133B', decimals: 2, binancePair: null, yahooSymbol: 'MRVL' },
  { symbol: 'SMCI', name: 'Super Micro Comp', category: 'stock', sector: 'AI Servers', basePrice: 25.87, vol: 0.036, marketCap: '15B', decimals: 2, binancePair: null, yahooSymbol: 'SMCI' },
  { symbol: 'DELL', name: 'Dell Technologies', category: 'stock', sector: 'AI Hardware', basePrice: 360.54, vol: 0.023, marketCap: '254B', decimals: 2, binancePair: null, yahooSymbol: 'DELL' },

  // ── EV, Auto, Aerospace & Industrial (12) ────────────────────
  { symbol: 'TSLA', name: 'Tesla Inc.', category: 'stock', sector: 'EV & Robotics', basePrice: 426.94, vol: 0.029, marketCap: '1.37T', decimals: 2, binancePair: null, yahooSymbol: 'TSLA' },
  { symbol: 'RIVN', name: 'Rivian Auto', category: 'stock', sector: 'EV', basePrice: 12.31, vol: 0.035, marketCap: '12B', decimals: 2, binancePair: null, yahooSymbol: 'RIVN' },
  { symbol: 'F', name: 'Ford Motor Co.', category: 'stock', sector: 'Automotive', basePrice: 11.63, vol: 0.018, marketCap: '46B', decimals: 2, binancePair: null, yahooSymbol: 'F' },
  { symbol: 'GM', name: 'General Motors', category: 'stock', sector: 'Automotive', basePrice: 82.15, vol: 0.017, marketCap: '92B', decimals: 2, binancePair: null, yahooSymbol: 'GM' },
  { symbol: 'TM', name: 'Toyota Motor', category: 'stock', sector: 'Automotive', basePrice: 212.31, vol: 0.013, marketCap: '286B', decimals: 2, binancePair: null, yahooSymbol: 'TM' },
  { symbol: 'BA', name: 'Boeing Co.', category: 'stock', sector: 'Aerospace', basePrice: 173.28, vol: 0.022, marketCap: '129B', decimals: 2, binancePair: null, yahooSymbol: 'BA' },
  { symbol: 'LMT', name: 'Lockheed Martin', category: 'stock', sector: 'Defense', basePrice: 603.11, vol: 0.012, marketCap: '143B', decimals: 2, binancePair: null, yahooSymbol: 'LMT' },
  { symbol: 'RTX', name: 'RTX Corp.', category: 'stock', sector: 'Defense', basePrice: 203.47, vol: 0.014, marketCap: '270B', decimals: 2, binancePair: null, yahooSymbol: 'RTX' },
  { symbol: 'NOC', name: 'Northrop Grumman', category: 'stock', sector: 'Defense', basePrice: 565.66, vol: 0.013, marketCap: '82B', decimals: 2, binancePair: null, yahooSymbol: 'NOC' },
  { symbol: 'CAT', name: 'Caterpillar Inc.', category: 'stock', sector: 'Machinery', basePrice: 588.95, vol: 0.015, marketCap: '284B', decimals: 2, binancePair: null, yahooSymbol: 'CAT' },
  { symbol: 'DE', name: 'Deere & Co.', category: 'stock', sector: 'AgriTech', basePrice: 642.68, vol: 0.015, marketCap: '175B', decimals: 2, binancePair: null, yahooSymbol: 'DE' },
  { symbol: 'GE', name: 'GE Aerospace', category: 'stock', sector: 'Aerospace', basePrice: 337.10, vol: 0.016, marketCap: '364B', decimals: 2, binancePair: null, yahooSymbol: 'GE' },

  // ── Internet, Media, Gaming & Fintech (18) ───────────────────
  { symbol: 'NFLX', name: 'Netflix Inc.', category: 'stock', sector: 'Streaming', basePrice: 60.16, vol: 0.019, marketCap: '258B', decimals: 2, binancePair: null, yahooSymbol: 'NFLX' },
  { symbol: 'DIS', name: 'Walt Disney Co.', category: 'stock', sector: 'Media', basePrice: 131.06, vol: 0.016, marketCap: '237B', decimals: 2, binancePair: null, yahooSymbol: 'DIS' },
  { symbol: 'SPOT', name: 'Spotify Tech', category: 'stock', sector: 'Audio Stream', basePrice: 633.63, vol: 0.022, marketCap: '127B', decimals: 2, binancePair: null, yahooSymbol: 'SPOT' },
  { symbol: 'SONY', name: 'Sony Group', category: 'stock', sector: 'Entertainment', basePrice: 27.10, vol: 0.016, marketCap: '164B', decimals: 2, binancePair: null, yahooSymbol: 'SONY' },
  { symbol: 'RBLX', name: 'Roblox Corp.', category: 'stock', sector: 'Gaming', basePrice: 56.66, vol: 0.028, marketCap: '37B', decimals: 2, binancePair: null, yahooSymbol: 'RBLX' },
  { symbol: 'TTWO', name: 'Take-Two Inter.', category: 'stock', sector: 'Gaming', basePrice: 241.81, vol: 0.018, marketCap: '42B', decimals: 2, binancePair: null, yahooSymbol: 'TTWO' },
  { symbol: 'UBER', name: 'Uber Tech', category: 'stock', sector: 'Mobility', basePrice: 66.39, vol: 0.021, marketCap: '139B', decimals: 2, binancePair: null, yahooSymbol: 'UBER' },
  { symbol: 'ABNB', name: 'Airbnb Inc.', category: 'stock', sector: 'Travel', basePrice: 185.31, vol: 0.019, marketCap: '116B', decimals: 2, binancePair: null, yahooSymbol: 'ABNB' },
  { symbol: 'BKNG', name: 'Booking Holdings', category: 'stock', sector: 'Travel', basePrice: 152.53, vol: 0.015, marketCap: '172B', decimals: 2, binancePair: null, yahooSymbol: 'BKNG' },
  { symbol: 'SHOP', name: 'Shopify Inc.', category: 'stock', sector: 'E-Commerce', basePrice: 143.15, vol: 0.024, marketCap: '185B', decimals: 2, binancePair: null, yahooSymbol: 'SHOP' },
  { symbol: 'PYPL', name: 'PayPal Holdings', category: 'stock', sector: 'Fintech', basePrice: 59.44, vol: 0.020, marketCap: '59B', decimals: 2, binancePair: null, yahooSymbol: 'PYPL' },
  { symbol: 'XYZ', name: 'Block Inc.', category: 'stock', sector: 'Fintech', basePrice: 80.85, vol: 0.025, marketCap: '50B', decimals: 2, binancePair: null, yahooSymbol: 'XYZ' },
  { symbol: 'COIN', name: 'Coinbase Global', category: 'stock', sector: 'Crypto Exch', basePrice: 108.33, vol: 0.035, marketCap: '27B', decimals: 2, binancePair: null, yahooSymbol: 'COIN' },
  { symbol: 'HOOD', name: 'Robinhood Mkts', category: 'stock', sector: 'Brokerage', basePrice: 75.25, vol: 0.031, marketCap: '66B', decimals: 2, binancePair: null, yahooSymbol: 'HOOD' },
  { symbol: 'SOFI', name: 'SoFi Tech', category: 'stock', sector: 'Digital Bank', basePrice: 13.84, vol: 0.029, marketCap: '15B', decimals: 2, binancePair: null, yahooSymbol: 'SOFI' },
  { symbol: 'RDDT', name: 'Reddit Inc.', category: 'stock', sector: 'Social Media', basePrice: 97.01, vol: 0.032, marketCap: '17B', decimals: 2, binancePair: null, yahooSymbol: 'RDDT' },
  { symbol: 'SNAP', name: 'Snap Inc.', category: 'stock', sector: 'Social Media', basePrice: 5.79, vol: 0.030, marketCap: '9.6B', decimals: 2, binancePair: null, yahooSymbol: 'SNAP' },
  { symbol: 'ZM', name: 'Zoom Comm.', category: 'stock', sector: 'Workspace', basePrice: 90.30, vol: 0.018, marketCap: '27B', decimals: 2, binancePair: null, yahooSymbol: 'ZM' },
  { symbol: 'DOCU', name: 'DocuSign Inc.', category: 'stock', sector: 'SaaS', basePrice: 81.46, vol: 0.020, marketCap: '16B', decimals: 2, binancePair: null, yahooSymbol: 'DOCU' },

  // ── Banking, Payments & Asset Management (11) ────────────────
  { symbol: 'BRKB', name: 'Berkshire Hath. B', category: 'stock', sector: 'Conglomerate', basePrice: 577.15, vol: 0.010, marketCap: '1.24T', decimals: 2, binancePair: null, yahooSymbol: 'BRK-B' },
  { symbol: 'JPM', name: 'JPMorgan Chase', category: 'stock', sector: 'Banking', basePrice: 325.75, vol: 0.013, marketCap: '915B', decimals: 2, binancePair: null, yahooSymbol: 'JPM' },
  { symbol: 'BAC', name: 'Bank of America', category: 'stock', sector: 'Banking', basePrice: 48.79, vol: 0.015, marketCap: '375B', decimals: 2, binancePair: null, yahooSymbol: 'BAC' },
  { symbol: 'WFC', name: 'Wells Fargo', category: 'stock', sector: 'Banking', basePrice: 82.19, vol: 0.015, marketCap: '274B', decimals: 2, binancePair: null, yahooSymbol: 'WFC' },
  { symbol: 'C', name: 'Citigroup Inc.', category: 'stock', sector: 'Banking', basePrice: 119.47, vol: 0.016, marketCap: '225B', decimals: 2, binancePair: null, yahooSymbol: 'C' },
  { symbol: 'GS', name: 'Goldman Sachs', category: 'stock', sector: 'Invest. Bank', basePrice: 849.94, vol: 0.016, marketCap: '268B', decimals: 2, binancePair: null, yahooSymbol: 'GS' },
  { symbol: 'MS', name: 'Morgan Stanley', category: 'stock', sector: 'Invest. Bank', basePrice: 175.25, vol: 0.015, marketCap: '282B', decimals: 2, binancePair: null, yahooSymbol: 'MS' },
  { symbol: 'BLK', name: 'BlackRock Inc.', category: 'stock', sector: 'Asset Mgmt', basePrice: 1171.32, vol: 0.014, marketCap: '174B', decimals: 2, binancePair: null, yahooSymbol: 'BLK' },
  { symbol: 'V', name: 'Visa Inc.', category: 'stock', sector: 'Payments', basePrice: 433.30, vol: 0.011, marketCap: '860B', decimals: 2, binancePair: null, yahooSymbol: 'V' },
  { symbol: 'MA', name: 'Mastercard Inc.', category: 'stock', sector: 'Payments', basePrice: 675.54, vol: 0.012, marketCap: '622B', decimals: 2, binancePair: null, yahooSymbol: 'MA' },
  { symbol: 'AXP', name: 'American Express', category: 'stock', sector: 'Payments', basePrice: 321.00, vol: 0.015, marketCap: '226B', decimals: 2, binancePair: null, yahooSymbol: 'AXP' },

  // ── Healthcare, Pharma & MedTech (9) ─────────────────────────
  { symbol: 'LLY', name: 'Eli Lilly & Co.', category: 'stock', sector: 'Pharma', basePrice: 1409.21, vol: 0.017, marketCap: '1.33T', decimals: 2, binancePair: null, yahooSymbol: 'LLY' },
  { symbol: 'UNH', name: 'UnitedHealth Grp', category: 'stock', sector: 'Healthcare', basePrice: 359.87, vol: 0.015, marketCap: '331B', decimals: 2, binancePair: null, yahooSymbol: 'UNH' },
  { symbol: 'JNJ', name: 'Johnson & Johnson', category: 'stock', sector: 'Healthcare', basePrice: 267.40, vol: 0.010, marketCap: '642B', decimals: 2, binancePair: null, yahooSymbol: 'JNJ' },
  { symbol: 'ABBV', name: 'AbbVie Inc.', category: 'stock', sector: 'Biopharma', basePrice: 286.25, vol: 0.013, marketCap: '505B', decimals: 2, binancePair: null, yahooSymbol: 'ABBV' },
  { symbol: 'MRK', name: 'Merck & Co.', category: 'stock', sector: 'Pharma', basePrice: 142.93, vol: 0.013, marketCap: '362B', decimals: 2, binancePair: null, yahooSymbol: 'MRK' },
  { symbol: 'PFE', name: 'Pfizer Inc.', category: 'stock', sector: 'Pharma', basePrice: 28.59, vol: 0.015, marketCap: '162B', decimals: 2, binancePair: null, yahooSymbol: 'PFE' },
  { symbol: 'TMO', name: 'Thermo Fisher', category: 'stock', sector: 'Life Sciences', basePrice: 705.68, vol: 0.014, marketCap: '269B', decimals: 2, binancePair: null, yahooSymbol: 'TMO' },
  { symbol: 'ISRG', name: 'Intuitive Surg.', category: 'stock', sector: 'MedTech', basePrice: 423.13, vol: 0.017, marketCap: '150B', decimals: 2, binancePair: null, yahooSymbol: 'ISRG' },
  { symbol: 'MRNA', name: 'Moderna Inc.', category: 'stock', sector: 'Biotech', basePrice: 253.26, vol: 0.028, marketCap: '97B', decimals: 2, binancePair: null, yahooSymbol: 'MRNA' },

  // ── Retail, Consumer, Energy & Telecom (14) ──────────────────
  { symbol: 'WMT', name: 'Walmart Inc.', category: 'stock', sector: 'Retail', basePrice: 127.00, vol: 0.011, marketCap: '1.02T', decimals: 2, binancePair: null, yahooSymbol: 'WMT' },
  { symbol: 'COST', name: 'Costco Wholesale', category: 'stock', sector: 'Retail', basePrice: 1090.01, vol: 0.012, marketCap: '483B', decimals: 2, binancePair: null, yahooSymbol: 'COST' },
  { symbol: 'HD', name: 'Home Depot', category: 'stock', sector: 'Home Retail', basePrice: 357.49, vol: 0.013, marketCap: '354B', decimals: 2, binancePair: null, yahooSymbol: 'HD' },
  { symbol: 'TGT', name: 'Target Corp.', category: 'stock', sector: 'Retail', basePrice: 175.84, vol: 0.017, marketCap: '81B', decimals: 2, binancePair: null, yahooSymbol: 'TGT' },
  { symbol: 'NKE', name: 'Nike Inc.', category: 'stock', sector: 'Apparel', basePrice: 35.58, vol: 0.019, marketCap: '53B', decimals: 2, binancePair: null, yahooSymbol: 'NKE' },
  { symbol: 'MCD', name: "McDonald's Corp.", category: 'stock', sector: 'Restaurants', basePrice: 278.20, vol: 0.010, marketCap: '199B', decimals: 2, binancePair: null, yahooSymbol: 'MCD' },
  { symbol: 'SBUX', name: 'Starbucks Corp.', category: 'stock', sector: 'Restaurants', basePrice: 110.87, vol: 0.016, marketCap: '126B', decimals: 2, binancePair: null, yahooSymbol: 'SBUX' },
  { symbol: 'KO', name: 'Coca-Cola Co.', category: 'stock', sector: 'Beverages', basePrice: 94.88, vol: 0.009, marketCap: '408B', decimals: 2, binancePair: null, yahooSymbol: 'KO' },
  { symbol: 'PEP', name: 'PepsiCo Inc.', category: 'stock', sector: 'Consumer', basePrice: 141.93, vol: 0.010, marketCap: '195B', decimals: 2, binancePair: null, yahooSymbol: 'PEP' },
  { symbol: 'PG', name: 'Procter & Gamble', category: 'stock', sector: 'Consumer', basePrice: 174.14, vol: 0.009, marketCap: '409B', decimals: 2, binancePair: null, yahooSymbol: 'PG' },
  { symbol: 'XOM', name: 'Exxon Mobil', category: 'stock', sector: 'Energy', basePrice: 162.97, vol: 0.014, marketCap: '718B', decimals: 2, binancePair: null, yahooSymbol: 'XOM' },
  { symbol: 'CVX', name: 'Chevron Corp.', category: 'stock', sector: 'Energy', basePrice: 215.05, vol: 0.014, marketCap: '392B', decimals: 2, binancePair: null, yahooSymbol: 'CVX' },
  { symbol: 'T', name: 'AT&T Inc.', category: 'stock', sector: 'Telecom', basePrice: 22.98, vol: 0.012, marketCap: '165B', decimals: 2, binancePair: null, yahooSymbol: 'T' },
  { symbol: 'VZ', name: 'Verizon Comm.', category: 'stock', sector: 'Telecom', basePrice: 47.68, vol: 0.011, marketCap: '201B', decimals: 2, binancePair: null, yahooSymbol: 'VZ' },

  // ── Crypto 24/7 (10) ─────────────────────────────────────────
  { symbol: 'BTC', name: 'Bitcoin', category: 'crypto', sector: 'Layer 1 Crypto', basePrice: 59779.99, vol: 0.022, marketCap: '1.18T', decimals: 2, binancePair: 'BTCUSDT', yahooSymbol: 'BTC-USD' },
  { symbol: 'ETH', name: 'Ethereum', category: 'crypto', sector: 'Smart Contracts', basePrice: 1678.06, vol: 0.027, marketCap: '202B', decimals: 2, binancePair: 'ETHUSDT', yahooSymbol: 'ETH-USD' },
  { symbol: 'SOL', name: 'Solana', category: 'crypto', sector: 'High-Speed L1', basePrice: 72.65, vol: 0.035, marketCap: '35B', decimals: 2, binancePair: 'SOLUSDT', yahooSymbol: 'SOL-USD' },
  { symbol: 'BNB', name: 'BNB Chain', category: 'crypto', sector: 'Exchange L1', basePrice: 565.73, vol: 0.024, marketCap: '82B', decimals: 2, binancePair: 'BNBUSDT', yahooSymbol: 'BNB-USD' },
  { symbol: 'XRP', name: 'Ripple XRP', category: 'crypto', sector: 'Payments L1', basePrice: 0.9410, vol: 0.032, marketCap: '54B', decimals: 4, binancePair: 'XRPUSDT', yahooSymbol: 'XRP-USD' },
  { symbol: 'ADA', name: 'Cardano', category: 'crypto', sector: 'Proof of Stake', basePrice: 0.1467, vol: 0.034, marketCap: '5.2B', decimals: 4, binancePair: 'ADAUSDT', yahooSymbol: 'ADA-USD' },
  { symbol: 'DOGE', name: 'Dogecoin', category: 'crypto', sector: 'Meme Coin', basePrice: 0.05889, vol: 0.042, marketCap: '8.6B', decimals: 5, binancePair: 'DOGEUSDT', yahooSymbol: 'DOGE-USD' },
  { symbol: 'AVAX', name: 'Avalanche', category: 'crypto', sector: 'Subnet L1', basePrice: 6.495, vol: 0.036, marketCap: '2.7B', decimals: 3, binancePair: 'AVAXUSDT', yahooSymbol: 'AVAX-USD' },
  { symbol: 'LINK', name: 'Chainlink', category: 'crypto', sector: 'Oracle Network', basePrice: 9.001, vol: 0.033, marketCap: '5.8B', decimals: 3, binancePair: 'LINKUSDT', yahooSymbol: 'LINK-USD' },
  { symbol: 'DOT', name: 'Polkadot', category: 'crypto', sector: 'Interoperability', basePrice: 0.6700, vol: 0.034, marketCap: '1.0B', decimals: 4, binancePair: 'DOTUSDT', yahooSymbol: 'DOT-USD' },

  // ── ETFs & Commodities (6) ───────────────────────────────────
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF', category: 'etf', sector: 'Index ETF', basePrice: 740.53, vol: 0.008, marketCap: '720B', decimals: 2, binancePair: null, yahooSymbol: 'SPY' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', category: 'etf', sector: 'Nasdaq 100 ETF', basePrice: 668.69, vol: 0.011, marketCap: '380B', decimals: 2, binancePair: null, yahooSymbol: 'QQQ' },
  { symbol: 'DIA', name: 'SPDR Dow Jones ETF', category: 'etf', sector: 'Dow 30 ETF', basePrice: 513.62, vol: 0.008, marketCap: '38B', decimals: 2, binancePair: null, yahooSymbol: 'DIA' },
  { symbol: 'IWM', name: 'iShares Russell 2000', category: 'etf', sector: 'Small Cap ETF', basePrice: 277.55, vol: 0.013, marketCap: '78B', decimals: 2, binancePair: null, yahooSymbol: 'IWM' },
  { symbol: 'GLD', name: 'SPDR Gold Trust', category: 'etf', sector: 'Gold Commodity', basePrice: 335.79, vol: 0.009, marketCap: '96B', decimals: 2, binancePair: null, yahooSymbol: 'GLD' },
  { symbol: 'SLV', name: 'iShares Silver Trust', category: 'etf', sector: 'Silver Commodity', basePrice: 40.34, vol: 0.017, marketCap: '19B', decimals: 2, binancePair: null, yahooSymbol: 'SLV' },

  // ── Bangladesh DSE Blue-Chips Demo (6) ───────────────────────
  { symbol: 'GP', name: 'Grameenphone Ltd.', category: 'bd', sector: 'DSE · Telecom', basePrice: 2.860, vol: 0.014, marketCap: '$3.86B', decimals: 3, binancePair: null, yahooSymbol: null },
  { symbol: 'SQURPHARMA', name: 'Square Pharma', category: 'bd', sector: 'DSE · Pharma', basePrice: 1.940, vol: 0.012, marketCap: '$1.72B', decimals: 3, binancePair: null, yahooSymbol: null },
  { symbol: 'BRACBANK', name: 'BRAC Bank PLC', category: 'bd', sector: 'DSE · Banking', basePrice: 0.4800, vol: 0.016, marketCap: '$0.85B', decimals: 4, binancePair: null, yahooSymbol: null },
  { symbol: 'BATBC', name: 'BAT Bangladesh', category: 'bd', sector: 'DSE · Consumer', basePrice: 3.120, vol: 0.011, marketCap: '$1.68B', decimals: 3, binancePair: null, yahooSymbol: null },
  { symbol: 'ROBI', name: 'Robi Axiata PLC', category: 'bd', sector: 'DSE · Telecom', basePrice: 0.2450, vol: 0.018, marketCap: '$1.28B', decimals: 4, binancePair: null, yahooSymbol: null },
  { symbol: 'WALTONHIL', name: 'Walton Hi-Tech', category: 'bd', sector: 'DSE · Electronics', basePrice: 4.550, vol: 0.015, marketCap: '$1.38B', decimals: 3, binancePair: null, yahooSymbol: null },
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

  const logReturn = macro + swing + intra + micro + pulse;
  return asset.basePrice * Math.exp(logReturn);
}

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

    let high24h = Math.max(price, prev24h);
    let low24h = Math.min(price, prev24h);
    const samples = 8;
    for (let i = samples; i >= 1; i--) {
      const samplePrice = getPriceAt(asset, tsMs - i * ((24 * 60 * 60 * 1000) / samples), anchorsMap);
      if (samplePrice > high24h) high24h = samplePrice;
      if (samplePrice < low24h) low24h = samplePrice;
    }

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
 * Fast batched spot price sync using Binance batch ticker + Yahoo Finance Spark (20 symbols/req).
 */
async function fetchLiveSpotAnchors() {
  const updates = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const tasks = [];

    // 1. Batch Crypto spot prices from Binance (1 request for all 10 coins)
    const cryptoAssets = ASSETS.filter((a) => a.binancePair);
    if (cryptoAssets.length > 0) {
      tasks.push(
        (async () => {
          let gotCrypto = false;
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
                    gotCrypto = true;
                  }
                }
              }
            }
          } catch (_) {
            // Fall back to CoinGecko below
          }

          if (!gotCrypto) {
            try {
              const cgResp = await fetch(
                'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,binancecoin,ripple,cardano,dogecoin,avalanche-2,chainlink,polkadot&vs_currencies=usd',
                { signal: controller.signal, headers: { Accept: 'application/json' } }
              );
              if (cgResp.ok) {
                const cg = await cgResp.json();
                const map = {
                  bitcoin: 'BTC',
                  ethereum: 'ETH',
                  solana: 'SOL',
                  binancecoin: 'BNB',
                  ripple: 'XRP',
                  cardano: 'ADA',
                  dogecoin: 'DOGE',
                  'avalanche-2': 'AVAX',
                  chainlink: 'LINK',
                  polkadot: 'DOT',
                };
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
        })()
      );
    }

    // 2. Batch Stocks & ETFs via Yahoo Spark API (chunks of 20 -> ~5 requests total!)
    const stockAssets = ASSETS.filter((a) => a.yahooSymbol && a.category !== 'crypto');
    const yahooToAsset = new Map(stockAssets.map((a) => [a.yahooSymbol, a]));
    const yahooSyms = stockAssets.map((a) => a.yahooSymbol);

    for (let i = 0; i < yahooSyms.length; i += 20) {
      const chunk = yahooSyms.slice(i, i + 20);
      tasks.push(
        (async () => {
          try {
            const url = `https://query1.finance.yahoo.com/v8/finance/spark?symbols=${encodeURIComponent(chunk.join(','))}&range=1d&interval=5m`;
            const resp = await fetch(url, {
              signal: controller.signal,
              headers: {
                Accept: 'application/json',
                'User-Agent': 'Mozilla/5.0',
              },
            });
            if (!resp.ok) return;
            const data = await resp.json();
            if (!data || typeof data !== 'object') return;
            for (const [ySym, info] of Object.entries(data)) {
              const asset = yahooToAsset.get(ySym);
              if (!asset) continue;
              const closes = Array.isArray(info?.close) ? info.close.filter((n) => typeof n === 'number' && n > 0) : [];
              const price = closes.length > 0 ? closes[closes.length - 1] : Number(info?.chartPreviousClose);
              if (Number.isFinite(price) && price > 0) {
                updates.push({ symbol: asset.symbol, price, source: 'yahoo-live' });
              }
            }
          } catch (_) {
            // Silent fallback to calibrated base prices
          }
        })()
      );
    }

    await Promise.all(tasks);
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
