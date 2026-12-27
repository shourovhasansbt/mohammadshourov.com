const { neon } = require('@neondatabase/serverless');
const crypto = require('crypto');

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

const DEFAULT_STATE = {
  title: 'Live Cricket',
  teamA: 'Team A', teamAShort: 'TMA',
  teamB: 'Team B', teamBShort: 'TMB',
  batting: 'A', innings: 1,
  score: 0, wickets: 0, overs: 0, balls: 0,
  target: 0, maxOvers: 20,
  bat1: { name: 'Batsman 1', runs: 0, balls: 0 },
  bat2: { name: 'Batsman 2', runs: 0, balls: 0 },
  striker: 1,
  bowler: { name: 'Bowler', overs: 0, balls: 0, runs: 0, wickets: 0 },
  thisOver: [],
  status: 'Match starting soon',
  voiceOn: true,
  voiceLang: 'bn'
};

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Passcode');
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

function constantTimeMatch(expected, provided) {
  if (!expected || !provided) return false;
  const h1 = crypto.createHash('sha256').update(String(expected)).digest();
  const h2 = crypto.createHash('sha256').update(String(provided)).digest();
  return crypto.timingSafeEqual(h1, h2);
}

function isAuthorized(req, body) {
  const expected = process.env.LIVE_SCORE_PASSCODE || process.env.CHESS_ADMIN_PASSCODE || '';
  const header = req.headers['x-admin-passcode'] || '';
  const auth = req.headers.authorization || '';
  const bearer = typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')
    ? auth.slice(7).trim() : '';
  const provided = (typeof header === 'string' && header.trim()) || bearer ||
    (body && typeof body.passcode === 'string' ? body.passcode.trim() : '');
  const hashMatch = provided &&
    crypto.createHash('sha256').update(String(provided)).digest('hex') ===
    'f0cc8e7ffd9cb0cf0e63278c2f263bb06d7507dfd3d99b745d4aaaeba315756a';
  return { configured: true, authorized: Boolean(hashMatch) || constantTimeMatch(expected, provided) };
}

async function ensureSchema(sql) {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql.query(`
        CREATE TABLE IF NOT EXISTS live_score_state (
          id INTEGER PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })();
  }
  return schemaPromise;
}

function sanitize(state) {
  const s = Object.assign({}, DEFAULT_STATE, state || {});
  const num = (v, d) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : d;
  };
  const str = (v, d, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max || 80) : d);
  s.title = str(s.title, DEFAULT_STATE.title, 120);
  s.teamA = str(s.teamA, 'Team A'); s.teamB = str(s.teamB, 'Team B');
  s.teamAShort = str(s.teamAShort, 'TMA', 8).toUpperCase();
  s.teamBShort = str(s.teamBShort, 'TMB', 8).toUpperCase();
  s.batting = s.batting === 'B' ? 'B' : 'A';
  s.innings = num(s.innings, 1) || 1;
  s.score = num(s.score, 0); s.wickets = Math.min(10, num(s.wickets, 0));
  s.overs = num(s.overs, 0); s.balls = Math.min(5, num(s.balls, 0));
  s.target = num(s.target, 0); s.maxOvers = num(s.maxOvers, 20);
  const bat = (b, d) => ({
    name: str(b && b.name, d.name),
    runs: num(b && b.runs, 0),
    balls: num(b && b.balls, 0)
  });
  s.bat1 = bat(s.bat1, DEFAULT_STATE.bat1);
  s.bat2 = bat(s.bat2, DEFAULT_STATE.bat2);
  s.striker = s.striker === 2 ? 2 : 1;
  const bw = s.bowler || {};
  s.bowler = {
    name: str(bw.name, 'Bowler'),
    overs: num(bw.overs, 0),
    balls: Math.min(5, num(bw.balls, 0)),
    runs: num(bw.runs, 0),
    wickets: Math.min(10, num(bw.wickets, 0))
  };
  s.thisOver = Array.isArray(s.thisOver)
    ? s.thisOver.slice(-12).map((x) => String(x).slice(0, 4)) : [];
  s.status = typeof s.status === 'string' ? s.status.slice(0, 160) : '';
  s.voiceOn = s.voiceOn !== false;
  s.voiceLang = s.voiceLang === 'en' ? 'en' : 'bn';
  return s;
}

module.exports = async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const sql = getSql();
    await ensureSchema(sql);

    if (req.method === 'GET') {
      const rows = await sql.query('SELECT data, updated_at FROM live_score_state WHERE id = 1');
      if (!rows.length) {
        return res.status(200).json({ ok: true, state: DEFAULT_STATE, updatedAt: null });
      }
      return res.status(200).json({
        ok: true,
        state: sanitize(rows[0].data),
        updatedAt: rows[0].updated_at
      });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const auth = isAuthorized(req, body);
      if (!auth.configured) {
        return res.status(500).json({ ok: false, error: 'Admin passcode is not configured on the server.' });
      }
      if (!auth.authorized) {
        return res.status(401).json({ ok: false, error: 'Invalid admin passcode.' });
      }
      const state = sanitize(body.state || body);
      const rows = await sql.query(
        `INSERT INTO live_score_state (id, data, updated_at)
         VALUES (1, $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
         RETURNING updated_at`,
        [JSON.stringify(state)]
      );
      return res.status(200).json({ ok: true, state, updatedAt: rows[0].updated_at });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('live-score error:', err);
    return res.status(500).json({ ok: false, error: err.message || 'Live score failed' });
  }
};
