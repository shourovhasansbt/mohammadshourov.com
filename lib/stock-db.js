const { neon } = require('@neondatabase/serverless');
const { hashPassword, verifyPassword, generateToken, hashToken } = require('./stock-http');
const { ASSET_MAP, getPriceAt, getAllQuotes } = require('./stock-market');

let cachedSql = null;
let schemaPromise = null;

function getSql() {
  if (cachedSql) return cachedSql;
  const connStr =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL;
  if (!connStr) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }
  cachedSql = neon(connStr);
  return cachedSql;
}

async function ensureSchema() {
  if (schemaPromise) return schemaPromise;
  const sql = getSql();
  schemaPromise = (async () => {
    await sql.query(`
      CREATE TABLE IF NOT EXISTS stock_users (
        id SERIAL PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        balance NUMERIC(18, 4) NOT NULL DEFAULT 10000.0000,
        starting_balance NUMERIC(18, 4) NOT NULL DEFAULT 10000.0000,
        realized_pnl NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS stock_sessions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES stock_users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await sql.query(`
      CREATE INDEX IF NOT EXISTS idx_stock_sessions_user ON stock_sessions (user_id);
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS stock_positions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES stock_users(id) ON DELETE CASCADE,
        symbol TEXT NOT NULL,
        qty NUMERIC(18, 6) NOT NULL,
        avg_price NUMERIC(18, 6) NOT NULL,
        stop_loss NUMERIC(18, 6),
        take_profit NUMERIC(18, 6),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (user_id, symbol)
      );
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS stock_orders (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES stock_users(id) ON DELETE CASCADE,
        symbol TEXT NOT NULL,
        side TEXT NOT NULL,
        order_type TEXT NOT NULL,
        status TEXT NOT NULL,
        qty NUMERIC(18, 6) NOT NULL,
        limit_price NUMERIC(18, 6),
        executed_price NUMERIC(18, 6),
        total_amount NUMERIC(18, 4) NOT NULL DEFAULT 0,
        realized_pnl NUMERIC(18, 4) NOT NULL DEFAULT 0,
        note TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        filled_at TIMESTAMPTZ
      );
    `);

    await sql.query(`
      CREATE INDEX IF NOT EXISTS idx_stock_orders_user_created
      ON stock_orders (user_id, created_at DESC);
    `);

    await sql.query(`
      CREATE INDEX IF NOT EXISTS idx_stock_orders_user_status
      ON stock_orders (user_id, status);
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS stock_watchlist (
        user_id INTEGER NOT NULL REFERENCES stock_users(id) ON DELETE CASCADE,
        symbol TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, symbol)
      );
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS stock_equity_points (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES stock_users(id) ON DELETE CASCADE,
        equity NUMERIC(18, 4) NOT NULL,
        cash NUMERIC(18, 4) NOT NULL,
        recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await sql.query(`
      CREATE INDEX IF NOT EXISTS idx_stock_equity_user_time
      ON stock_equity_points (user_id, recorded_at DESC);
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS stock_market_anchors (
        symbol TEXT PRIMARY KEY,
        anchor_price NUMERIC(18, 6) NOT NULL,
        source TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });
  return schemaPromise;
}

async function withSchemaFallback(fn) {
  const sql = getSql();
  try {
    return await fn(sql);
  } catch (err) {
    if (err && err.code === '42P01') {
      await ensureSchema();
      return fn(sql);
    }
    throw err;
  }
}

function roundMoney(v) {
  return Math.round(Number(v) * 10000) / 10000;
}

function roundQty(v) {
  return Math.round(Number(v) * 1000000) / 1000000;
}

function normalizeUsername(raw) {
  const display = String(raw || '').trim();
  const normalized = display.toLowerCase();
  if (!/^[a-z0-9_.-]{3,28}$/.test(normalized)) {
    return { valid: false, normalized, display };
  }
  return { valid: true, normalized, display };
}

async function createSessionForUser(sql, userId) {
  const token = generateToken();
  const tokenHash = hashToken(token);
  await sql.query(
    `INSERT INTO stock_sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '30 days');`,
    [userId, tokenHash]
  );
  // Housekeeping: prune expired sessions for this user
  await sql.query(
    `DELETE FROM stock_sessions WHERE user_id = $1 AND expires_at < NOW();`,
    [userId]
  );
  return token;
}

async function registerUser({ username, password, initialBalance = 10000, isDemo = false }) {
  await ensureSchema();
  const sql = getSql();

  const parsed = normalizeUsername(username);
  if (!parsed.valid) {
    throw new Error('Username must be 3–28 characters (letters, numbers, _, ., -).');
  }
  if (!password || String(password).length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }

  const startBal = Math.min(10000000, Math.max(100, Number(initialBalance) || 10000));
  const passHash = hashPassword(password);

  const existing = await sql.query(
    `SELECT id FROM stock_users WHERE username = $1;`,
    [parsed.normalized]
  );
  if (existing.length > 0) {
    const err = new Error('This username is already taken.');
    err.statusCode = 409;
    throw err;
  }

  const rows = await sql.query(
    `INSERT INTO stock_users (username, display_name, password_hash, balance, starting_balance, is_demo)
     VALUES ($1, $2, $3, $4, $4, $5)
     RETURNING id, username, display_name, balance, starting_balance, realized_pnl, is_demo, created_at;`,
    [parsed.normalized, parsed.display, passHash, startBal, Boolean(isDemo)]
  );
  const user = rows[0];

  // Seed default watchlist for fresh users
  const defaultWatch = ['ANT', 'MU', 'NVDA', 'AAPL', 'TSLA', 'BTC', 'ETH', 'SPY'];
  for (const sym of defaultWatch) {
    await sql.query(
      `INSERT INTO stock_watchlist (user_id, symbol) VALUES ($1, $2) ON CONFLICT DO NOTHING;`,
      [user.id, sym]
    );
  }

  await sql.query(
    `INSERT INTO stock_equity_points (user_id, equity, cash) VALUES ($1, $2, $2);`,
    [user.id, startBal]
  );

  const token = await createSessionForUser(sql, user.id);
  return { user: formatUserRow(user), token };
}

async function loginUser({ username, password }) {
  await ensureSchema();
  const sql = getSql();
  const normalized = String(username || '').trim().toLowerCase();
  if (!normalized || !password) {
    const err = new Error('Username and password are required.');
    err.statusCode = 400;
    throw err;
  }

  const rows = await sql.query(
    `SELECT id, username, display_name, password_hash, balance, starting_balance, realized_pnl, is_demo, created_at
     FROM stock_users WHERE username = $1;`,
    [normalized]
  );
  if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
    const err = new Error('Invalid username or password.');
    err.statusCode = 401;
    throw err;
  }

  const user = rows[0];
  const token = await createSessionForUser(sql, user.id);
  return { user: formatUserRow(user), token };
}

async function createInstantDemoUser() {
  await ensureSchema();
  const suffix = Math.random().toString(36).slice(2, 7);
  const username = `trader_${suffix}`;
  const password = generateToken().slice(0, 16);
  return registerUser({ username, password, initialBalance: 10000, isDemo: true });
}

async function authenticateToken(token) {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const rows = await withSchemaFallback((sql) =>
    sql.query(
      `SELECT u.id, u.username, u.display_name, u.balance, u.starting_balance, u.realized_pnl, u.is_demo, u.created_at
       FROM stock_sessions s
       JOIN stock_users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW()
       LIMIT 1;`,
      [tokenHash]
    )
  );
  if (rows.length === 0) return null;
  return formatUserRow(rows[0]);
}

async function logoutToken(token) {
  if (!token) return;
  const tokenHash = hashToken(token);
  await withSchemaFallback((sql) =>
    sql.query(`DELETE FROM stock_sessions WHERE token_hash = $1;`, [tokenHash])
  );
}

function formatUserRow(row) {
  return {
    id: Number(row.id),
    username: row.username,
    displayName: row.display_name || row.username,
    balance: Number(row.balance),
    startingBalance: Number(row.starting_balance),
    realizedPnl: Number(row.realized_pnl),
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
  };
}

async function getAnchorsMap() {
  const rows = await withSchemaFallback((sql) =>
    sql.query(`SELECT symbol, anchor_price, source, updated_at FROM stock_market_anchors;`)
  );
  const map = new Map();
  for (const r of rows) {
    map.set(r.symbol, {
      symbol: r.symbol,
      anchorPrice: Number(r.anchor_price),
      source: r.source,
      updatedAtMs: new Date(r.updated_at).getTime(),
    });
  }
  return map;
}

async function saveMarketAnchors(updates) {
  if (!Array.isArray(updates) || updates.length === 0) return 0;
  await ensureSchema();
  const sql = getSql();

  const symbols = [];
  const prices = [];
  const sources = [];
  for (const u of updates) {
    if (!ASSET_MAP.has(u.symbol) || !Number.isFinite(u.price) || u.price <= 0) continue;
    symbols.push(u.symbol);
    prices.push(u.price);
    sources.push(u.source || 'live-sync');
  }
  if (symbols.length === 0) return 0;

  await sql.query(
    `INSERT INTO stock_market_anchors (symbol, anchor_price, source, updated_at)
     SELECT u.symbol, u.anchor_price, u.source, NOW()
     FROM UNNEST($1::text[], $2::numeric[], $3::text[]) AS u(symbol, anchor_price, source)
     ON CONFLICT (symbol) DO UPDATE SET
       anchor_price = EXCLUDED.anchor_price,
       source = EXCLUDED.source,
       updated_at = NOW();`,
    [symbols, prices, sources]
  );
  return symbols.length;
}

async function recordEquitySnapshot(sql, userId, anchorsMap) {
  const [userRows, posRows, openBuyRows] = await Promise.all([
    sql.query(`SELECT balance FROM stock_users WHERE id = $1;`, [userId]),
    sql.query(`SELECT symbol, qty FROM stock_positions WHERE user_id = $1 AND qty > 0.000001;`, [userId]),
    sql.query(
      `SELECT COALESCE(SUM(total_amount), 0) AS reserved
       FROM stock_orders
       WHERE user_id = $1 AND side = 'BUY' AND status = 'OPEN';`,
      [userId]
    ),
  ]);
  if (userRows.length === 0) return;

  const cash = Number(userRows[0].balance);
  const reservedCash = Number(openBuyRows[0]?.reserved || 0);
  const nowMs = Date.now();
  let holdingsVal = 0;
  for (const p of posRows) {
    const px = getPriceAt(p.symbol, nowMs, anchorsMap) || 0;
    holdingsVal += Number(p.qty) * px;
  }
  const totalEquity = roundMoney(cash + reservedCash + holdingsVal);

  await sql.query(
    `INSERT INTO stock_equity_points (user_id, equity, cash) VALUES ($1, $2, $3);`,
    [userId, totalEquity, cash]
  );

  // Keep last 120 points per user
  await sql.query(
    `DELETE FROM stock_equity_points
     WHERE user_id = $1
       AND id NOT IN (
         SELECT id FROM stock_equity_points
         WHERE user_id = $1
         ORDER BY recorded_at DESC, id DESC
         LIMIT 120
       );`,
    [userId]
  );
}

async function executeMarketBuy(userId, { symbol, qty, price, stopLoss = null, takeProfit = null, note = null }) {
  await ensureSchema();
  const sql = getSql();
  const sym = String(symbol || '').toUpperCase();
  if (!ASSET_MAP.has(sym)) throw new Error('Unknown asset symbol.');

  const safeQty = roundQty(qty);
  const safePrice = Number(price);
  if (!Number.isFinite(safeQty) || safeQty < 0.0001) throw new Error('Quantity must be at least 0.0001.');
  if (!Number.isFinite(safePrice) || safePrice <= 0) throw new Error('Invalid execution price.');

  const totalCost = roundMoney(safeQty * safePrice);
  if (totalCost < 0.01) throw new Error('Minimum order value is $0.01.');

  const sl = stopLoss !== null && stopLoss !== '' && Number(stopLoss) > 0 ? Number(stopLoss) : null;
  const tp = takeProfit !== null && takeProfit !== '' && Number(takeProfit) > 0 ? Number(takeProfit) : null;
  if (sl !== null && sl >= safePrice) throw new Error('Stop-Loss must be below current buy price.');
  if (tp !== null && tp <= safePrice) throw new Error('Take-Profit must be above current buy price.');

  const rows = await sql.query(
    `WITH deducted AS (
       UPDATE stock_users
       SET balance = ROUND((balance - $2::numeric)::numeric, 4),
           updated_at = NOW()
       WHERE id = $1 AND balance >= $2::numeric
       RETURNING id, balance
     ),
     upserted_pos AS (
       INSERT INTO stock_positions (user_id, symbol, qty, avg_price, stop_loss, take_profit, updated_at)
       SELECT id, $3, $4::numeric, $5::numeric, $6::numeric, $7::numeric, NOW() FROM deducted
       ON CONFLICT (user_id, symbol) DO UPDATE SET
         avg_price = ROUND((((stock_positions.qty * stock_positions.avg_price) + ($4::numeric * $5::numeric))
                            / (stock_positions.qty + $4::numeric))::numeric, 6),
         qty = ROUND((stock_positions.qty + $4::numeric)::numeric, 6),
         stop_loss = COALESCE(EXCLUDED.stop_loss, stock_positions.stop_loss),
         take_profit = COALESCE(EXCLUDED.take_profit, stock_positions.take_profit),
         updated_at = NOW()
       RETURNING symbol, qty, avg_price, stop_loss, take_profit
     ),
     inserted_order AS (
       INSERT INTO stock_orders (user_id, symbol, side, order_type, status, qty, executed_price, total_amount, realized_pnl, note, filled_at)
       SELECT id, $3, 'BUY', 'MARKET', 'FILLED', $4::numeric, $5::numeric, $2::numeric, 0, $8, NOW() FROM deducted
       RETURNING id, filled_at
     )
     SELECT
       d.balance AS new_balance,
       p.qty AS new_qty,
       p.avg_price AS new_avg_price,
       p.stop_loss,
       p.take_profit,
       o.id AS order_id,
       o.filled_at
     FROM deducted d
     JOIN upserted_pos p ON TRUE
     JOIN inserted_order o ON TRUE;`,
    [userId, totalCost, sym, safeQty, safePrice, sl, tp, note || 'Market Buy']
  );

  if (rows.length === 0) {
    const err = new Error('Insufficient buying power for this order.');
    err.statusCode = 400;
    throw err;
  }

  return {
    orderId: Number(rows[0].order_id),
    symbol: sym,
    side: 'BUY',
    orderType: 'MARKET',
    qty: safeQty,
    price: safePrice,
    totalCost,
    newBalance: Number(rows[0].new_balance),
    positionQty: Number(rows[0].new_qty),
    avgPrice: Number(rows[0].new_avg_price),
  };
}

async function executeMarketSell(userId, { symbol, qty, price, closeAll = false, orderType = 'MARKET', note = null }) {
  await ensureSchema();
  const sql = getSql();
  const sym = String(symbol || '').toUpperCase();
  if (!ASSET_MAP.has(sym)) throw new Error('Unknown asset symbol.');

  const safeQty = closeAll ? 0 : roundQty(qty);
  const safePrice = Number(price);
  if (!closeAll && (!Number.isFinite(safeQty) || safeQty < 0.0001)) {
    throw new Error('Sell quantity must be at least 0.0001.');
  }
  if (!Number.isFinite(safePrice) || safePrice <= 0) throw new Error('Invalid execution price.');

  const [sellRows] = await sql.transaction([
    sql.query(
      `WITH locked_pos AS (
         SELECT
           sp.id,
           sp.qty,
           sp.avg_price,
           COALESCE((
             SELECT SUM(o.qty)
             FROM stock_orders o
             WHERE o.user_id = $1 AND o.symbol = $2 AND o.side = 'SELL' AND o.status = 'OPEN'
           ), 0) AS reserved_qty
         FROM stock_positions sp
         WHERE sp.user_id = $1 AND sp.symbol = $2
         FOR UPDATE OF sp
       ),
       eligible AS (
         SELECT
           id,
           qty,
           avg_price,
           (qty - reserved_qty) AS avail_qty,
           CASE
             WHEN $6::boolean THEN (qty - reserved_qty)
             ELSE LEAST($3::numeric, (qty - reserved_qty))
           END AS exec_qty
         FROM locked_pos
         WHERE (qty - reserved_qty) > 0.000001
           AND ($6::boolean OR (qty - reserved_qty) >= ($3::numeric - 0.000001))
       ),
       updated_pos AS (
         UPDATE stock_positions sp
         SET
           qty = CASE
             WHEN (e.qty - e.exec_qty) <= 0.000001 THEN 0
             ELSE ROUND((e.qty - e.exec_qty)::numeric, 6)
           END,
           updated_at = NOW()
         FROM eligible e
         WHERE sp.id = e.id AND e.exec_qty > 0.000001
         RETURNING sp.qty AS remaining_qty, e.exec_qty, e.avg_price
       ),
       credited_user AS (
         UPDATE stock_users su
         SET
           balance = ROUND((su.balance + ROUND((up.exec_qty * $4::numeric)::numeric, 4))::numeric, 4),
           realized_pnl = ROUND((su.realized_pnl + ROUND(((($4::numeric - up.avg_price) * up.exec_qty))::numeric, 4))::numeric, 4),
           updated_at = NOW()
         FROM updated_pos up
         WHERE su.id = $1
         RETURNING
           su.balance AS new_balance,
           su.realized_pnl AS total_realized_pnl,
           ROUND(((($4::numeric - up.avg_price) * up.exec_qty))::numeric, 4) AS trade_pnl,
           ROUND((up.exec_qty * $4::numeric)::numeric, 4) AS proceeds
       ),
       inserted_order AS (
         INSERT INTO stock_orders (user_id, symbol, side, order_type, status, qty, executed_price, total_amount, realized_pnl, note, filled_at)
         SELECT $1, $2, 'SELL', $5, 'FILLED', up.exec_qty, $4::numeric, cu.proceeds, cu.trade_pnl, $7, NOW()
         FROM updated_pos up
         JOIN credited_user cu ON TRUE
         RETURNING id, filled_at
       )
       SELECT
         cu.new_balance,
         cu.total_realized_pnl,
         cu.trade_pnl,
         cu.proceeds,
         up.exec_qty,
         up.remaining_qty,
         up.avg_price,
         io.id AS order_id,
         io.filled_at
       FROM credited_user cu
       JOIN updated_pos up ON TRUE
       JOIN inserted_order io ON TRUE;`,
      [userId, sym, safeQty, safePrice, orderType, Boolean(closeAll), note || 'Market Sell']
    ),
    sql.query(
      `DELETE FROM stock_positions WHERE user_id = $1 AND symbol = $2 AND qty <= 0.000001;`,
      [userId, sym]
    ),
  ]);

  if (sellRows.length === 0) {
    const err = new Error('Insufficient available shares to sell (check open limit sell orders).');
    err.statusCode = 400;
    throw err;
  }

  const r = sellRows[0];
  return {
    orderId: Number(r.order_id),
    symbol: sym,
    side: 'SELL',
    orderType,
    qty: Number(r.exec_qty),
    price: safePrice,
    proceeds: Number(r.proceeds),
    tradePnl: Number(r.trade_pnl),
    newBalance: Number(r.new_balance),
    remainingQty: Number(r.remaining_qty),
  };
}

async function placeLimitOrder(userId, { symbol, side, qty, limitPrice, note = null }) {
  await ensureSchema();
  const sql = getSql();
  const sym = String(symbol || '').toUpperCase();
  const cleanSide = String(side || '').toUpperCase();
  if (!ASSET_MAP.has(sym)) throw new Error('Unknown asset symbol.');
  if (cleanSide !== 'BUY' && cleanSide !== 'SELL') throw new Error('Order side must be BUY or SELL.');

  const safeQty = roundQty(qty);
  const safeLimit = Number(limitPrice);
  if (!Number.isFinite(safeQty) || safeQty < 0.0001) throw new Error('Quantity must be at least 0.0001.');
  if (!Number.isFinite(safeLimit) || safeLimit <= 0) throw new Error('Limit price must be greater than 0.');

  const totalAmount = roundMoney(safeQty * safeLimit);
  if (totalAmount < 0.01) throw new Error('Minimum limit order value is $0.01.');

  if (cleanSide === 'BUY') {
    const rows = await sql.query(
      `WITH deducted AS (
         UPDATE stock_users
         SET balance = ROUND((balance - $2::numeric)::numeric, 4),
             updated_at = NOW()
         WHERE id = $1 AND balance >= $2::numeric
         RETURNING id, balance
       ),
       inserted AS (
         INSERT INTO stock_orders (user_id, symbol, side, order_type, status, qty, limit_price, total_amount, note)
         SELECT id, $3, 'BUY', 'LIMIT', 'OPEN', $4::numeric, $5::numeric, $2::numeric, $6
         FROM deducted
         RETURNING id, symbol, side, order_type, status, qty, limit_price, total_amount, created_at
       )
       SELECT i.*, d.balance AS new_balance
       FROM inserted i
       JOIN deducted d ON TRUE;`,
      [userId, totalAmount, sym, safeQty, safeLimit, note || `Limit Buy @ $${safeLimit}`]
    );
    if (rows.length === 0) {
      const err = new Error('Insufficient buying power to reserve for this Limit Buy order.');
      err.statusCode = 400;
      throw err;
    }
    return rows[0];
  }

  // LIMIT SELL: ensure available unreserved shares >= safeQty
  const rows = await sql.query(
    `WITH pos AS (
       SELECT
         sp.qty,
         COALESCE((
           SELECT SUM(o.qty)
           FROM stock_orders o
           WHERE o.user_id = $1 AND o.symbol = $2 AND o.side = 'SELL' AND o.status = 'OPEN'
         ), 0) AS reserved_qty
       FROM stock_positions sp
       WHERE sp.user_id = $1 AND sp.symbol = $2
       FOR UPDATE OF sp
     ),
     inserted AS (
       INSERT INTO stock_orders (user_id, symbol, side, order_type, status, qty, limit_price, total_amount, note)
       SELECT $1, $2, 'SELL', 'LIMIT', 'OPEN', $3::numeric, $4::numeric, $5::numeric, $6
       FROM pos
       WHERE (pos.qty - pos.reserved_qty) >= ($3::numeric - 0.000001)
       RETURNING id, symbol, side, order_type, status, qty, limit_price, total_amount, created_at
     )
     SELECT * FROM inserted;`,
    [userId, sym, safeQty, safeLimit, totalAmount, note || `Limit Sell @ $${safeLimit}`]
  );

  if (rows.length === 0) {
    const err = new Error('Insufficient available shares for this Limit Sell order.');
    err.statusCode = 400;
    throw err;
  }
  return rows[0];
}

async function cancelOpenOrder(userId, orderId) {
  await ensureSchema();
  const sql = getSql();
  const id = Number(orderId);
  if (!Number.isInteger(id) || id <= 0) throw new Error('Invalid order id.');

  const rows = await sql.query(
    `WITH cancelled AS (
       UPDATE stock_orders
       SET status = 'CANCELLED'
       WHERE id = $1 AND user_id = $2 AND status = 'OPEN'
       RETURNING id, symbol, side, total_amount
     ),
     refunded AS (
       UPDATE stock_users su
       SET balance = ROUND((su.balance + CASE WHEN c.side = 'BUY' THEN c.total_amount ELSE 0 END)::numeric, 4),
           updated_at = NOW()
       FROM cancelled c
       WHERE su.id = $2
       RETURNING su.balance
     )
     SELECT c.id, c.symbol, c.side, c.total_amount, r.balance AS new_balance
     FROM cancelled c
     JOIN refunded r ON TRUE;`,
    [id, userId]
  );

  if (rows.length === 0) {
    const err = new Error('Open order not found or already executed.');
    err.statusCode = 404;
    throw err;
  }
  return rows[0];
}

async function checkAndExecuteOpenOrders(userId, anchorsMap) {
  await ensureSchema();
  const sql = getSql();
  const nowMs = Date.now();
  const executions = [];

  // 1. Check pending LIMIT orders
  const openOrders = await sql.query(
    `SELECT id, symbol, side, qty, limit_price, total_amount
     FROM stock_orders
     WHERE user_id = $1 AND status = 'OPEN'
     ORDER BY id ASC;`,
    [userId]
  );

  for (const ord of openOrders) {
    const livePrice = getPriceAt(ord.symbol, nowMs, anchorsMap);
    if (!livePrice) continue;
    const limitPx = Number(ord.limit_price);
    const qty = Number(ord.qty);

    if (ord.side === 'BUY' && livePrice <= limitPx) {
      const execTotal = roundMoney(qty * livePrice);
      const refund = Math.max(0, roundMoney(Number(ord.total_amount) - execTotal));

      const filled = await sql.query(
        `WITH claimed AS (
           UPDATE stock_orders
           SET status = 'FILLED',
               executed_price = $3::numeric,
               total_amount = $4::numeric,
               filled_at = NOW(),
               note = COALESCE(note, '') || ' (Triggered)'
           WHERE id = $1 AND user_id = $2 AND status = 'OPEN'
           RETURNING id, symbol, qty
         ),
         refunded_user AS (
           UPDATE stock_users su
           SET balance = ROUND((su.balance + $5::numeric)::numeric, 4),
               updated_at = NOW()
           FROM claimed c
           WHERE su.id = $2
           RETURNING su.balance
         ),
         upserted_pos AS (
           INSERT INTO stock_positions (user_id, symbol, qty, avg_price, updated_at)
           SELECT $2, c.symbol, c.qty, $3::numeric, NOW() FROM claimed c
           ON CONFLICT (user_id, symbol) DO UPDATE SET
             avg_price = ROUND((((stock_positions.qty * stock_positions.avg_price) + (EXCLUDED.qty * $3::numeric))
                                / (stock_positions.qty + EXCLUDED.qty))::numeric, 6),
             qty = ROUND((stock_positions.qty + EXCLUDED.qty)::numeric, 6),
             updated_at = NOW()
           RETURNING symbol
         )
         SELECT c.id, c.symbol, c.qty, r.balance AS new_balance
         FROM claimed c
         JOIN refunded_user r ON TRUE
         JOIN upserted_pos p ON TRUE;`,
        [ord.id, userId, livePrice, execTotal, refund]
      );

      if (filled.length > 0) {
        executions.push({
          type: 'LIMIT_BUY',
          symbol: ord.symbol,
          qty,
          price: livePrice,
          orderId: ord.id,
        });
      }
    } else if (ord.side === 'SELL' && livePrice >= limitPx) {
      const [filled] = await sql.transaction([
        sql.query(
          `WITH locked_pos AS (
             SELECT sp.id, sp.qty, sp.avg_price, sp.symbol
             FROM stock_positions sp
             JOIN stock_orders o ON o.symbol = sp.symbol AND o.id = $1 AND o.user_id = $2 AND o.status = 'OPEN'
             WHERE sp.user_id = $2 AND sp.qty >= (o.qty - 0.000001)
             FOR UPDATE OF sp
           ),
           claimed AS (
             UPDATE stock_orders o
             SET status = 'FILLED',
                 executed_price = $3::numeric,
                 total_amount = ROUND((o.qty * $3::numeric)::numeric, 4),
                 realized_pnl = ROUND((($3::numeric - lp.avg_price) * o.qty)::numeric, 4),
                 filled_at = NOW(),
                 note = COALESCE(o.note, '') || ' (Triggered)'
             FROM locked_pos lp
             WHERE o.id = $1 AND o.user_id = $2 AND o.status = 'OPEN'
             RETURNING o.id, o.symbol, o.qty AS sell_qty, o.realized_pnl, lp.id AS pos_id, lp.qty AS pos_qty
           ),
           upd_pos AS (
             UPDATE stock_positions sp
             SET qty = CASE WHEN (c.pos_qty - c.sell_qty) <= 0.000001 THEN 0 ELSE ROUND((c.pos_qty - c.sell_qty)::numeric, 6) END,
                 updated_at = NOW()
             FROM claimed c
             WHERE sp.id = c.pos_id
             RETURNING sp.id
           ),
           cred_user AS (
             UPDATE stock_users su
             SET balance = ROUND((su.balance + ROUND((c.sell_qty * $3::numeric)::numeric, 4))::numeric, 4),
                 realized_pnl = ROUND((su.realized_pnl + c.realized_pnl)::numeric, 4),
                 updated_at = NOW()
             FROM claimed c
             WHERE su.id = $2
             RETURNING su.balance
           )
           SELECT cu.balance, c.realized_pnl, c.sell_qty
           FROM claimed c
           JOIN upd_pos up ON TRUE
           JOIN cred_user cu ON TRUE;`,
          [ord.id, userId, livePrice]
        ),
        sql.query(
          `DELETE FROM stock_positions WHERE user_id = $1 AND symbol = $2 AND qty <= 0.000001;`,
          [userId, ord.symbol]
        ),
      ]);

      if (filled.length > 0) {
        executions.push({
          type: 'LIMIT_SELL',
          symbol: ord.symbol,
          qty: Number(filled[0].sell_qty),
          price: livePrice,
          tradePnl: Number(filled[0].realized_pnl),
          orderId: ord.id,
        });
      }
    }
  }

  // 2. Check Position Stop-Loss / Take-Profit triggers
  const slTpPositions = await sql.query(
    `SELECT symbol, qty, avg_price, stop_loss, take_profit
     FROM stock_positions
     WHERE user_id = $1 AND qty > 0.000001 AND (stop_loss IS NOT NULL OR take_profit IS NOT NULL);`,
    [userId]
  );

  for (const pos of slTpPositions) {
    const livePrice = getPriceAt(pos.symbol, nowMs, anchorsMap);
    if (!livePrice) continue;
    const sl = pos.stop_loss !== null ? Number(pos.stop_loss) : null;
    const tp = pos.take_profit !== null ? Number(pos.take_profit) : null;

    let triggerType = null;
    if (sl !== null && livePrice <= sl) {
      triggerType = 'STOP_LOSS';
    } else if (tp !== null && livePrice >= tp) {
      triggerType = 'TAKE_PROFIT';
    }

    if (triggerType) {
      try {
        const res = await executeMarketSell(userId, {
          symbol: pos.symbol,
          price: livePrice,
          closeAll: true,
          orderType: triggerType,
          note: triggerType === 'STOP_LOSS' ? `Stop-Loss triggered @ $${sl}` : `Take-Profit triggered @ $${tp}`,
        });
        executions.push({
          type: triggerType,
          symbol: pos.symbol,
          qty: res.qty,
          price: livePrice,
          tradePnl: res.tradePnl,
          orderId: res.orderId,
        });
      } catch (_) {
        // Skip if shares locked in open limit sell order
      }
    }
  }

  if (executions.length > 0) {
    await recordEquitySnapshot(sql, userId, anchorsMap);
  }

  return executions;
}

async function setPositionSlTp(userId, { symbol, stopLoss, takeProfit }) {
  await ensureSchema();
  const sql = getSql();
  const sym = String(symbol || '').toUpperCase();
  const sl = stopLoss !== null && stopLoss !== '' && Number(stopLoss) > 0 ? Number(stopLoss) : null;
  const tp = takeProfit !== null && takeProfit !== '' && Number(takeProfit) > 0 ? Number(takeProfit) : null;

  const rows = await sql.query(
    `UPDATE stock_positions
     SET stop_loss = $3::numeric, take_profit = $4::numeric, updated_at = NOW()
     WHERE user_id = $1 AND symbol = $2 AND qty > 0.000001
     RETURNING symbol, qty, avg_price, stop_loss, take_profit;`,
    [userId, sym, sl, tp]
  );

  if (rows.length === 0) {
    const err = new Error('Open position not found for this symbol.');
    err.statusCode = 404;
    throw err;
  }
  return rows[0];
}

async function updateUserBalance(userId, amount, anchorsMap) {
  await ensureSchema();
  const sql = getSql();
  const val = roundMoney(amount);
  if (!Number.isFinite(val) || val < 0 || val > 100000000) {
    throw new Error('Please enter a valid balance between $0 and $100,000,000.');
  }

  const [rows] = await sql.transaction([
    sql.query(
      `UPDATE stock_users
       SET balance = $2::numeric,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, balance, starting_balance;`,
      [userId, val]
    ),
    sql.query(
      `INSERT INTO stock_orders (user_id, symbol, side, order_type, status, qty, executed_price, total_amount, note, filled_at)
       VALUES ($1, 'USD', 'DEPOSIT', 'BALANCE_SET', 'FILLED', 1, $2::numeric, $2::numeric, $3, NOW());`,
      [userId, val, `Cash balance set to $${val.toFixed(2)}`]
    ),
  ]);

  await recordEquitySnapshot(sql, userId, anchorsMap);
  return Number(rows[0].balance);
}

async function resetUserAccount(userId, startingCash = 10000) {
  await ensureSchema();
  const sql = getSql();
  const val = Math.min(10000000, Math.max(100, roundMoney(startingCash || 10000)));

  await sql.transaction([
    sql.query(`DELETE FROM stock_positions WHERE user_id = $1;`, [userId]),
    sql.query(`DELETE FROM stock_orders WHERE user_id = $1;`, [userId]),
    sql.query(`DELETE FROM stock_equity_points WHERE user_id = $1;`, [userId]),
    sql.query(
      `UPDATE stock_users
       SET balance = $2::numeric,
           starting_balance = $2::numeric,
           realized_pnl = 0,
           updated_at = NOW()
       WHERE id = $1;`,
      [userId, val]
    ),
    sql.query(
      `INSERT INTO stock_equity_points (user_id, equity, cash) VALUES ($1, $2::numeric, $2::numeric);`,
      [userId, val]
    ),
    sql.query(
      `INSERT INTO stock_orders (user_id, symbol, side, order_type, status, qty, executed_price, total_amount, note, filled_at)
       VALUES ($1, 'USD', 'DEPOSIT', 'RESET', 'FILLED', 1, $2::numeric, $2::numeric, $3, NOW());`,
      [userId, val, `Account reset with $${val.toFixed(2)} starting capital`]
    ),
  ]);

  return val;
}

async function toggleWatchlistSymbol(userId, symbol) {
  await ensureSchema();
  const sql = getSql();
  const sym = String(symbol || '').toUpperCase();
  if (!ASSET_MAP.has(sym)) throw new Error('Unknown asset symbol.');

  const existing = await sql.query(
    `SELECT 1 FROM stock_watchlist WHERE user_id = $1 AND symbol = $2;`,
    [userId, sym]
  );

  let watched = false;
  if (existing.length > 0) {
    await sql.query(`DELETE FROM stock_watchlist WHERE user_id = $1 AND symbol = $2;`, [userId, sym]);
    watched = false;
  } else {
    await sql.query(`INSERT INTO stock_watchlist (user_id, symbol) VALUES ($1, $2) ON CONFLICT DO NOTHING;`, [userId, sym]);
    watched = true;
  }

  const all = await sql.query(
    `SELECT symbol FROM stock_watchlist WHERE user_id = $1 ORDER BY created_at ASC;`,
    [userId]
  );
  return { symbol: sym, watched, watchlist: all.map((r) => r.symbol) };
}

async function getUserTradingState(userId, anchorsMap) {
  const sql = getSql();
  const [userRows, posRows, orderRows, watchRows, equityRows] = await Promise.all([
    sql.query(
      `SELECT id, username, display_name, balance, starting_balance, realized_pnl, is_demo, created_at
       FROM stock_users WHERE id = $1;`,
      [userId]
    ),
    sql.query(
      `SELECT symbol, qty, avg_price, stop_loss, take_profit, updated_at
       FROM stock_positions
       WHERE user_id = $1 AND qty > 0.000001
       ORDER BY symbol ASC;`,
      [userId]
    ),
    sql.query(
      `SELECT id, symbol, side, order_type, status, qty, limit_price, executed_price, total_amount, realized_pnl, note, created_at, filled_at
       FROM stock_orders
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 100;`,
      [userId]
    ),
    sql.query(
      `SELECT symbol FROM stock_watchlist WHERE user_id = $1 ORDER BY created_at ASC;`,
      [userId]
    ),
    sql.query(
      `SELECT equity, cash, recorded_at
       FROM stock_equity_points
       WHERE user_id = $1
       ORDER BY recorded_at ASC, id ASC
       LIMIT 120;`,
      [userId]
    ),
  ]);

  if (userRows.length === 0) return null;

  const user = formatUserRow(userRows[0]);
  const openOrders = [];
  const orderHistory = [];
  let reservedCash = 0;
  const reservedSharesBySymbol = {};

  for (const o of orderRows) {
    const formatted = {
      id: Number(o.id),
      symbol: o.symbol,
      side: o.side,
      orderType: o.order_type,
      status: o.status,
      qty: Number(o.qty),
      limitPrice: o.limit_price !== null ? Number(o.limit_price) : null,
      executedPrice: o.executed_price !== null ? Number(o.executed_price) : null,
      totalAmount: Number(o.total_amount),
      realizedPnl: Number(o.realized_pnl),
      note: o.note || '',
      createdAt: o.created_at,
      filledAt: o.filled_at,
    };
    if (o.status === 'OPEN') {
      openOrders.push(formatted);
      if (o.side === 'BUY') reservedCash += formatted.totalAmount;
      if (o.side === 'SELL') {
        reservedSharesBySymbol[o.symbol] = (reservedSharesBySymbol[o.symbol] || 0) + formatted.qty;
      }
    } else {
      orderHistory.push(formatted);
    }
  }

  const nowMs = Date.now();
  const positions = posRows.map((p) => {
    const qty = Number(p.qty);
    const avgPrice = Number(p.avg_price);
    const currentPrice = getPriceAt(p.symbol, nowMs, anchorsMap) || avgPrice;
    const marketValue = roundMoney(qty * currentPrice);
    const costBasis = roundMoney(qty * avgPrice);
    const unrealizedPnl = roundMoney(marketValue - costBasis);
    const unrealizedPct = costBasis > 0 ? Number(((unrealizedPnl / costBasis) * 100).toFixed(2)) : 0;
    const reservedQty = reservedSharesBySymbol[p.symbol] || 0;
    return {
      symbol: p.symbol,
      qty,
      availableQty: Math.max(0, roundQty(qty - reservedQty)),
      reservedQty: roundQty(reservedQty),
      avgPrice,
      currentPrice,
      marketValue,
      costBasis,
      unrealizedPnl,
      unrealizedPct,
      stopLoss: p.stop_loss !== null ? Number(p.stop_loss) : null,
      takeProfit: p.take_profit !== null ? Number(p.take_profit) : null,
      updatedAt: p.updated_at,
    };
  });

  // Compute trade stats
  const closedSells = orderHistory.filter((o) => o.side === 'SELL' && o.status === 'FILLED');
  const winCount = closedSells.filter((o) => o.realizedPnl > 0).length;
  const winRate = closedSells.length > 0 ? Number(((winCount / closedSells.length) * 100).toFixed(1)) : 0;
  const totalTrades = orderHistory.filter((o) => o.status === 'FILLED' && (o.side === 'BUY' || o.side === 'SELL')).length;

  return {
    user: {
      ...user,
      reservedCash: roundMoney(reservedCash),
    },
    positions,
    openOrders,
    orderHistory,
    watchlist: watchRows.map((w) => w.symbol),
    equityHistory: equityRows.map((e) => ({
      equity: Number(e.equity),
      cash: Number(e.cash),
      recordedAt: e.recorded_at,
    })),
    stats: {
      totalTrades,
      closedSellCount: closedSells.length,
      winRate,
    },
  };
}

async function getLeaderboard(anchorsMap, currentUserId = null) {
  const quotes = getAllQuotes(Date.now(), anchorsMap);
  const priceMap = new Map(quotes.map((q) => [q.symbol, q.price]));

  const [users, positions, openBuys, tradeCounts] = await withSchemaFallback((sql) =>
    Promise.all([
      sql.query(
        `SELECT id, username, display_name, balance, starting_balance, realized_pnl, is_demo, created_at
         FROM stock_users
         ORDER BY updated_at DESC
         LIMIT 100;`
      ),
      sql.query(
        `SELECT user_id, symbol, qty
         FROM stock_positions
         WHERE qty > 0.000001;`
      ),
      sql.query(
        `SELECT user_id, COALESCE(SUM(total_amount), 0) AS reserved
         FROM stock_orders
         WHERE side = 'BUY' AND status = 'OPEN'
         GROUP BY user_id;`
      ),
      sql.query(
        `SELECT user_id, COUNT(*)::int AS cnt
         FROM stock_orders
         WHERE status = 'FILLED' AND side IN ('BUY', 'SELL')
         GROUP BY user_id;`
      ),
    ])
  );

  const posByUser = new Map();
  for (const p of positions) {
    const uid = Number(p.user_id);
    const val = Number(p.qty) * (priceMap.get(p.symbol) || 0);
    posByUser.set(uid, (posByUser.get(uid) || 0) + val);
  }

  const reservedByUser = new Map(openBuys.map((r) => [Number(r.user_id), Number(r.reserved)]));
  const tradesByUser = new Map(tradeCounts.map((r) => [Number(r.user_id), Number(r.cnt)]));

  const ranked = users.map((u) => {
    const uid = Number(u.id);
    const cash = Number(u.balance);
    const reserved = reservedByUser.get(uid) || 0;
    const holdings = posByUser.get(uid) || 0;
    const totalEquity = roundMoney(cash + reserved + holdings);
    const startBal = Number(u.starting_balance) || 10000;
    const returnDollar = roundMoney(totalEquity - startBal);
    const returnPct = startBal > 0 ? Number(((returnDollar / startBal) * 100).toFixed(2)) : 0;
    return {
      userId: uid,
      username: u.username,
      displayName: u.display_name || u.username,
      isDemo: Boolean(u.is_demo),
      isYou: currentUserId === uid,
      totalEquity,
      realizedPnl: Number(u.realized_pnl),
      returnDollar,
      returnPct,
      trades: tradesByUser.get(uid) || 0,
    };
  });

  ranked.sort((a, b) => b.returnPct - a.returnPct || b.totalEquity - a.totalEquity);
  return ranked.slice(0, 30).map((row, idx) => ({ rank: idx + 1, ...row }));
}

module.exports = {
  getSql,
  ensureSchema,
  getAnchorsMap,
  saveMarketAnchors,
  registerUser,
  loginUser,
  createInstantDemoUser,
  authenticateToken,
  logoutToken,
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
};
