const crypto = require('crypto');

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Passcode');
}

function handlePreflight(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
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

function extractBearer(req) {
  const auth = req.headers.authorization || req.headers.Authorization || '';
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function extractAdminPasscode(req, body = {}) {
  const headerCode = req.headers['x-admin-passcode'] || req.headers['X-Admin-Passcode'];
  if (typeof headerCode === 'string' && headerCode.trim()) {
    return headerCode.trim();
  }
  const bearer = extractBearer(req);
  if (bearer) return bearer;
  if (body && typeof body.passcode === 'string' && body.passcode.trim()) {
    return body.passcode.trim();
  }
  return '';
}

function isAdminAuthorized(req, body = {}) {
  const expected = process.env.CHESS_ADMIN_PASSCODE;
  if (!expected) {
    return { configured: false, authorized: false };
  }
  const provided = extractAdminPasscode(req, body);
  return {
    configured: true,
    authorized: constantTimeMatch(expected, provided),
  };
}

function isCronAuthorized(req) {
  const cronSecret = process.env.CRON_SECRET;
  const bearer = extractBearer(req);
  if (cronSecret && constantTimeMatch(cronSecret, bearer)) {
    return true;
  }
  return isAdminAuthorized(req).authorized;
}

module.exports = {
  setCors,
  handlePreflight,
  readJsonBody,
  isAdminAuthorized,
  isCronAuthorized,
};
