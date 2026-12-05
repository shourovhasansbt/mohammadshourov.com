const CHESS_API_BASE = 'https://api.chess.com/pub/player';
const CHESS_USER_AGENT =
  'MohammadShourovChessTracker/1.0 (contact: shourovhasansbt@github; url: https://mohammadshourov.com/chess)';

const USERNAME_REGEX = /^[a-z0-9][a-z0-9_-]{0,48}[a-z0-9]$|^[a-z0-9]{2}$/i;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Extracts and deduplicates Chess.com usernames from raw text, URLs, @handles, or arrays.
 */
function parseUsernamesInput(input) {
  const rawList = Array.isArray(input)
    ? input.flatMap((item) => String(item || '').split(/[\s,;]+/))
    : String(input || '').split(/[\s,;]+/);

  const valid = [];
  const invalid = [];
  const seen = new Set();

  for (const rawToken of rawList) {
    let token = rawToken.trim();
    if (!token) continue;

    const urlMatch = token.match(/chess\.com\/(?:member|players)\/([^/?#]+)/i);
    if (urlMatch) {
      token = urlMatch[1];
    }
    token = token.replace(/^@+/, '').toLowerCase();

    if (!USERNAME_REGEX.test(token)) {
      invalid.push(rawToken.trim());
      continue;
    }
    if (!seen.has(token)) {
      seen.add(token);
      valid.push(token);
    }
  }

  return { valid, invalid };
}

/**
 * Fetches a Chess.com PubAPI URL with User-Agent, timeout, and 429/5xx exponential backoff.
 */
async function fetchChessJson(url, { retries = 3, timeoutMs = 8000 } = {}) {
  let attempt = 0;

  while (attempt <= retries) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': CHESS_USER_AGENT,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status === 404) {
        const err = new Error('Player not found on Chess.com');
        err.code = 'NOT_FOUND';
        err.status = 404;
        throw err;
      }
      if (res.status === 410) {
        const err = new Error('Player account is closed on Chess.com');
        err.code = 'CLOSED';
        err.status = 410;
        throw err;
      }

      if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
        if (attempt >= retries) {
          const err = new Error(`Chess.com API returned HTTP ${res.status}`);
          err.code = res.status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_ERROR';
          err.status = res.status;
          throw err;
        }
        const retryAfterSec = Number(res.headers.get('retry-after'));
        const backoffMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(retryAfterSec * 1000, 6000)
          : 700 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
        attempt += 1;
        await sleep(backoffMs);
        continue;
      }

      if (!res.ok) {
        const err = new Error(`Chess.com API HTTP ${res.status}`);
        err.code = 'UPSTREAM_ERROR';
        err.status = res.status;
        throw err;
      }

      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      if (err.code === 'NOT_FOUND' || err.code === 'CLOSED') {
        throw err;
      }
      if (attempt >= retries) {
        if (err.name === 'AbortError') {
          const timeoutErr = new Error('Chess.com API request timed out');
          timeoutErr.code = 'TIMEOUT';
          throw timeoutErr;
        }
        throw err;
      }
      attempt += 1;
      await sleep(600 * Math.pow(2, attempt - 1));
    }
  }
}

function parseRatingBlock(block) {
  if (!block || !block.last || typeof block.last.rating !== 'number') {
    return { rating: null, rd: null };
  }
  return {
    rating: Math.round(block.last.rating),
    rd: typeof block.last.rd === 'number' ? Math.round(block.last.rd) : null,
  };
}

function parseRecordMatches(block) {
  const rec = block && block.record;
  if (!rec || typeof rec !== 'object') return null;
  const win = Number(rec.win);
  const loss = Number(rec.loss);
  const draw = Number(rec.draw);
  if (!Number.isFinite(win) && !Number.isFinite(loss) && !Number.isFinite(draw)) {
    return null;
  }
  return (
    Math.max(0, Math.round(Number.isFinite(win) ? win : 0)) +
    Math.max(0, Math.round(Number.isFinite(loss) ? loss : 0)) +
    Math.max(0, Math.round(Number.isFinite(draw) ? draw : 0))
  );
}

function extractCountryCode(countryUrl) {
  if (!countryUrl || typeof countryUrl !== 'string') return null;
  const parts = countryUrl.split('/').filter(Boolean);
  const last = parts[parts.length - 1];
  return last ? last.toUpperCase().slice(0, 8) : null;
}

/**
 * Fetches Chess.com profile (optional) + stats (Rapid, Blitz, Bullet; Daily excluded).
 * If countryFilter (e.g. 'BD') is provided and profile does not match, skips /stats and returns skippedCountry: true.
 */
async function fetchPlayerBundle(rawUsername, { includeProfile = true, existing = null, countryFilter = null } = {}) {
  const username = String(rawUsername || '').trim().toLowerCase();
  if (!USERNAME_REGEX.test(username)) {
    const err = new Error(`Invalid Chess.com username: ${rawUsername}`);
    err.code = 'INVALID_USERNAME';
    throw err;
  }

  let profile = null;
  if (includeProfile) {
    profile = await fetchChessJson(`${CHESS_API_BASE}/${encodeURIComponent(username)}`);
  }

  const canonicalUsername = (profile?.username || existing?.username || username).toLowerCase();
  const countryCode = profile
    ? extractCountryCode(profile.country)
    : (existing?.country_code || null);

  if (countryFilter && countryCode !== String(countryFilter).trim().toUpperCase()) {
    return {
      skippedCountry: true,
      username: canonicalUsername,
      countryCode,
    };
  }

  const stats = await fetchChessJson(`${CHESS_API_BASE}/${encodeURIComponent(canonicalUsername)}/stats`);

  const rapid = parseRatingBlock(stats?.chess_rapid);
  const blitz = parseRatingBlock(stats?.chess_blitz);
  const bullet = parseRatingBlock(stats?.chess_bullet);
  const rapidMatches = parseRecordMatches(stats?.chess_rapid);
  const blitzMatches = parseRecordMatches(stats?.chess_blitz);
  const bulletMatches = parseRecordMatches(stats?.chess_bullet);
  const totalMatches = stats && typeof stats === 'object'
    ? (rapidMatches ?? 0) + (blitzMatches ?? 0) + (bulletMatches ?? 0)
    : null;

  return {
    skippedCountry: false,
    username: canonicalUsername,
    displayName: profile
      ? (profile.name ? String(profile.name).trim() : null)
      : (existing?.display_name || null),
    avatarUrl: profile
      ? (profile.avatar || null)
      : (existing?.avatar_url || null),
    profileUrl: profile?.url || existing?.profile_url || `https://www.chess.com/member/${canonicalUsername}`,
    countryCode,
    title: profile
      ? (profile.title ? String(profile.title).trim().toUpperCase() : null)
      : (existing?.title || null),
    rapidRating: rapid.rating,
    rapidRd: rapid.rd,
    blitzRating: blitz.rating,
    blitzRd: blitz.rd,
    bulletRating: bullet.rating,
    bulletRd: bullet.rd,
    rapidMatches,
    blitzMatches,
    bulletMatches,
    totalMatches,
    profileFetched: Boolean(profile),
  };
}

module.exports = {
  parseUsernamesInput,
  fetchPlayerBundle,
  fetchChessJson,
  sleep,
};
