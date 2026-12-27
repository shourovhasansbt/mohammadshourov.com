const { neon } = require('@neondatabase/serverless');

let cachedSql = null;
let schemaPromise = null;

function getSql() {
  if (cachedSql) return cachedSql;
  const connStr =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL;
  if (!connStr) throw new Error('DATABASE_URL environment variable is not configured.');
  cachedSql = neon(connStr);
  return cachedSql;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

async function ensureSchema(sql) {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql.query(`
        CREATE TABLE IF NOT EXISTS page_counters (
          page TEXT NOT NULL,
          event TEXT NOT NULL,
          count BIGINT NOT NULL DEFAULT 0,
          PRIMARY KEY (page, event)
        );
      `);
    })();
  }
  return schemaPromise;
}

async function readCounts(sql) {
  const rows = await sql.query(
    `SELECT event, count FROM page_counters WHERE page = 'chessxfootball'`
  );
  const counts = { visits: 0, downloads: 0 };
  for (const r of rows) {
    if (r.event === 'visit') counts.visits = Number(r.count);
    if (r.event === 'download') counts.downloads = Number(r.count);
  }
  return counts;
}

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const sql = getSql();
    await ensureSchema(sql);
    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
      const event = body && body.event === 'download' ? 'download' : 'visit';
      await sql.query(
        `INSERT INTO page_counters (page, event, count) VALUES ('chessxfootball', $1, 1)
         ON CONFLICT (page, event) DO UPDATE SET count = page_counters.count + 1`,
        [event]
      );
    }
    const counts = await readCounts(sql);
    return res.status(200).json({ ok: true, ...counts });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e && e.message || e) });
  }
};
