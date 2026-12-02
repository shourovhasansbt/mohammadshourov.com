const {
  handlePreflight,
  readJsonBody,
  extractBearer,
} = require('../lib/stock-http');
const {
  registerUser,
  loginUser,
  createInstantDemoUser,
  authenticateToken,
  logoutToken,
} = require('../lib/stock-db');

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      const token = extractBearer(req);
      if (!token) {
        return res.status(401).json({ ok: false, error: 'Missing authorization token.' });
      }
      const user = await authenticateToken(token);
      if (!user) {
        return res.status(401).json({ ok: false, error: 'Session expired or invalid.' });
      }
      return res.status(200).json({ ok: true, user });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    const body = await readJsonBody(req);
    const action = String(body.action || '').toLowerCase();

    if (action === 'register') {
      const { user, token } = await registerUser({
        username: body.username,
        password: body.password,
        initialBalance: body.initialBalance,
      });
      return res.status(201).json({ ok: true, user, token });
    }

    if (action === 'login') {
      const { user, token } = await loginUser({
        username: body.username,
        password: body.password,
      });
      return res.status(200).json({ ok: true, user, token });
    }

    if (action === 'demo') {
      const { user, token } = await createInstantDemoUser();
      return res.status(201).json({ ok: true, user, token });
    }

    if (action === 'logout') {
      const token = extractBearer(req) || body.token;
      await logoutToken(token);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: `Unsupported auth action: ${action}` });
  } catch (err) {
    const code = Number(err.statusCode) || 500;
    if (code >= 500) {
      console.error('stock-auth error:', err);
    }
    return res.status(code).json({
      ok: false,
      error: err.message || 'Authentication failed',
    });
  }
};
