const crypto = require('crypto');
const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const {
  APP_URL,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_CALLBACK_URL,
  ALLOW_DEV_LOGIN
} = require('../config/env');
const { getStorage, initStorage } = require('../storage');
const { buildDashboardSummary } = require('../utils/metrics');
const {
  setSessionCookie,
  clearSessionCookie,
  setOAuthStateCookie,
  consumeOAuthStateCookie
} = require('../middleware/auth');

const router = express.Router();

function isGoogleOAuthEnabled() {
  return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
}

function isGoogleGisEnabled() {
  return Boolean(GOOGLE_CLIENT_ID);
}

/**
 * Resolves the Google OAuth callback URL cleanly across localhost and Vercel HTTPS deployments.
 */
function resolveCallbackUrl(req) {
  if (GOOGLE_CALLBACK_URL) {
    return GOOGLE_CALLBACK_URL;
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || req.get('host');
  if (host) {
    const proto = forwardedProto || req.protocol || 'http';
    return `${proto}://${host}/auth/google/callback`;
  }
  return `${APP_URL}/auth/google/callback`;
}

function createOAuthClient(req) {
  return new OAuth2Client(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET || undefined,
    resolveCallbackUrl(req)
  );
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

// GET /api/auth/me — returns current authenticated session + public auth capabilities
router.get('/api/auth/me', (req, res) => {
  res.json({
    authenticated: Boolean(req.user),
    user: req.user || null,
    authConfig: {
      googleOAuthEnabled: isGoogleOAuthEnabled(),
      googleGisEnabled: isGoogleGisEnabled(),
      googleClientId: GOOGLE_CLIENT_ID || null,
      callbackUrl: resolveCallbackUrl(req),
      devLoginEnabled: ALLOW_DEV_LOGIN
    }
  });
});

// GET /api/auth/bootstrap — single-request initial load (auth + dashboard summary in 1 round-trip!)
router.get('/api/auth/bootstrap', async (req, res, next) => {
  try {
    const authConfig = {
      googleOAuthEnabled: isGoogleOAuthEnabled(),
      googleGisEnabled: isGoogleGisEnabled(),
      googleClientId: GOOGLE_CLIENT_ID || null,
      callbackUrl: resolveCallbackUrl(req),
      devLoginEnabled: ALLOW_DEV_LOGIN
    };

    if (!req.user || !req.user.email) {
      return res.json({
        authenticated: false,
        user: null,
        authConfig,
        summary: null
      });
    }

    const storage = await initStorage();
    const ownerEmail = req.user.email;
    const [projects, tasks, expenses] = await Promise.all([
      storage.listProjects(ownerEmail),
      storage.listTasks(ownerEmail),
      storage.listExpenses(ownerEmail)
    ]);

    const summary = buildDashboardSummary(projects, tasks, expenses);
    return res.json({
      authenticated: true,
      user: req.user,
      authConfig,
      summary: {
        ...summary,
        ownerEmail,
        storageMode: storage.mode,
        generatedAt: new Date().toISOString()
      }
    });
  } catch (err) {
    return next(err);
  }
});

// GET /auth/google — initiates Google OAuth 2.0 Authorization Code flow
router.get('/auth/google', (req, res) => {
  if (!isGoogleOAuthEnabled()) {
    return res.redirect('/?authError=google_not_configured');
  }

  const state = crypto.randomBytes(24).toString('hex');
  setOAuthStateCookie(res, state);

  const client = createOAuthClient(req);
  const authUrl = client.generateAuthUrl({
    access_type: 'online',
    scope: ['openid', 'email', 'profile'],
    prompt: 'select_account',
    state
  });

  return res.redirect(authUrl);
});

// GET /auth/google/callback — handles OAuth callback, verifies Google ID token, creates HttpOnly session
router.get('/auth/google/callback', async (req, res) => {
  if (!isGoogleOAuthEnabled()) {
    return res.redirect('/?authError=google_not_configured');
  }

  if (req.query.error) {
    return res.redirect(`/?authError=${encodeURIComponent(String(req.query.error))}`);
  }

  const code = String(req.query.code || '');
  const state = String(req.query.state || '');

  if (!code || !consumeOAuthStateCookie(req, res, state)) {
    return res.redirect('/?authError=invalid_state');
  }

  try {
    const client = createOAuthClient(req);
    const { tokens } = await client.getToken(code);

    if (!tokens.id_token) {
      return res.redirect('/?authError=missing_id_token');
    }

    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: GOOGLE_CLIENT_ID
    });
    const payload = ticket.getPayload();

    if (!payload || !payload.email || payload.email_verified === false) {
      return res.redirect('/?authError=unverified_email');
    }

    const storage = getStorage();
    const user = await storage.upsertUser({
      email: payload.email,
      googleId: payload.sub || '',
      name: payload.name || payload.email.split('@')[0],
      picture: payload.picture || ''
    });

    setSessionCookie(res, {
      email: user.email,
      name: user.name,
      picture: user.picture,
      provider: 'google'
    });

    return res.redirect('/');
  } catch (err) {
    console.error('[JOBJOB Google OAuth Callback Error]', err.message);
    return res.redirect('/?authError=oauth_failed');
  }
});

// POST /api/auth/google-token — verifies Google Identity Services (GIS) ID token directly
router.post('/api/auth/google-token', async (req, res) => {
  try {
    if (!isGoogleGisEnabled()) {
      return res.status(400).json({ error: 'ยังไม่ได้ตั้งค่า GOOGLE_CLIENT_ID ในไฟล์ .env' });
    }

    const credential = String(req.body?.credential || '').trim();
    if (!credential) {
      return res.status(400).json({ error: 'ไม่พบ Google credential token' });
    }

    const client = createOAuthClient(req);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID
    });
    const payload = ticket.getPayload();

    if (!payload || !payload.email || payload.email_verified === false) {
      return res.status(401).json({ error: 'บัญชี Google นี้ยังไม่ได้ยืนยันอีเมล' });
    }

    const storage = getStorage();
    const user = await storage.upsertUser({
      email: payload.email,
      googleId: payload.sub || '',
      name: payload.name || payload.email.split('@')[0],
      picture: payload.picture || ''
    });

    const sessionUser = {
      email: user.email,
      name: user.name,
      picture: user.picture,
      provider: 'google'
    };
    setSessionCookie(res, sessionUser);

    return res.json({ user: sessionUser });
  } catch (err) {
    console.error('[JOBJOB Google Token Verify Error]', err.message);
    return res.status(401).json({ error: 'ไม่สามารถยืนยันตัวตนกับ Google ได้ กรุณาลองใหม่อีกครั้ง' });
  }
});

// POST /api/auth/dev-login — local development email switcher (disabled automatically once GOOGLE_CLIENT_ID is set)
router.post('/api/auth/dev-login', async (req, res, next) => {
  try {
    if (!ALLOW_DEV_LOGIN) {
      return res.status(403).json({
        error: 'โหมดทดสอบถูกปิดใช้งานแล้ว กรุณาเข้าสู่ระบบด้วย Google'
      });
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'กรุณาระบุรูปแบบอีเมลให้ถูกต้อง (เช่น name@gmail.com)' });
    }

    const storage = getStorage();
    const user = await storage.upsertUser({
      email,
      name: name || email.split('@')[0],
      picture: ''
    });

    const sessionUser = {
      email: user.email,
      name: user.name,
      picture: user.picture,
      provider: 'dev'
    };
    setSessionCookie(res, sessionUser);

    return res.json({ user: sessionUser });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout — clears session cookie
router.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

module.exports = router;
