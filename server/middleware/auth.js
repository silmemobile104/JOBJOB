const crypto = require('crypto');
const {
  SESSION_SECRET,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_MS,
  IS_PRODUCTION
} = require('../config/env');

const OAUTH_STATE_COOKIE = 'jobjob_oauth_state';

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function signHmac(data) {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function parseCookies(headerValue) {
  const cookies = {};
  if (!headerValue) return cookies;
  const pairs = String(headerValue).split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function createSessionToken(user) {
  const now = Date.now();
  const payload = {
    email: String(user.email || '').trim().toLowerCase(),
    name: String(user.name || '').trim(),
    picture: String(user.picture || '').trim(),
    provider: user.provider || 'google',
    iat: now,
    exp: now + SESSION_MAX_AGE_MS
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signHmac(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  const expectedSig = signHmac(encodedPayload);

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (!payload || !payload.email || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    return {
      email: String(payload.email).trim().toLowerCase(),
      name: String(payload.name || '').trim(),
      picture: String(payload.picture || '').trim(),
      provider: payload.provider || 'google'
    };
  } catch {
    return null;
  }
}

function serializeCookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || '/'}`);
  if (options.maxAge !== undefined) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  }
  if (options.httpOnly !== false) {
    parts.push('HttpOnly');
  }
  parts.push(`SameSite=${options.sameSite || 'Lax'}`);
  if (options.secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function appendSetCookie(res, cookieStr) {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieStr]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [existing, cookieStr]);
  }
}

function setSessionCookie(res, user) {
  const token = createSessionToken(user);
  const cookie = serializeCookie(SESSION_COOKIE_NAME, token, {
    maxAge: SESSION_MAX_AGE_MS / 1000,
    httpOnly: true,
    sameSite: 'Lax',
    secure: IS_PRODUCTION
  });
  appendSetCookie(res, cookie);
}

function clearSessionCookie(res) {
  const cookie = serializeCookie(SESSION_COOKIE_NAME, '', {
    maxAge: 0,
    httpOnly: true,
    sameSite: 'Lax',
    secure: IS_PRODUCTION
  });
  appendSetCookie(res, cookie);
}

function setOAuthStateCookie(res, stateValue) {
  const signed = `${stateValue}.${signHmac(stateValue)}`;
  const cookie = serializeCookie(OAUTH_STATE_COOKIE, signed, {
    maxAge: 600, // 10 minutes
    httpOnly: true,
    sameSite: 'Lax',
    secure: IS_PRODUCTION
  });
  appendSetCookie(res, cookie);
}

function consumeOAuthStateCookie(req, res, receivedState) {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[OAUTH_STATE_COOKIE];

  // Clear state cookie immediately after check
  appendSetCookie(
    res,
    serializeCookie(OAUTH_STATE_COOKIE, '', {
      maxAge: 0,
      httpOnly: true,
      sameSite: 'Lax',
      secure: IS_PRODUCTION
    })
  );

  if (!raw || !receivedState) return false;
  const parts = raw.split('.');
  if (parts.length !== 2) return false;
  const [savedState, savedSig] = parts;
  const expectedSig = signHmac(savedState);

  const a = Buffer.from(savedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  const s1 = Buffer.from(savedState);
  const s2 = Buffer.from(String(receivedState));
  return s1.length === s2.length && crypto.timingSafeEqual(s1, s2);
}

function attachSessionUser(req, _res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  req.user = verifySessionToken(token);
  next();
}

function requireAuth(req, res, next) {
  if (!req.user || !req.user.email) {
    return res.status(401).json({
      error: 'กรุณาเข้าสู่ระบบด้วยบัญชี Google ก่อนใช้งาน',
      code: 'UNAUTHORIZED'
    });
  }
  return next();
}

module.exports = {
  attachSessionUser,
  requireAuth,
  setSessionCookie,
  clearSessionCookie,
  setOAuthStateCookie,
  consumeOAuthStateCookie
};
