/**
 * Vercel Serverless Function Entrypoint for JOBJOB Express App
 * Skips MongoDB cold-start wait on stateless cookie-only endpoints for instant response.
 */
const { initStorage } = require('../server/storage');
const { createApp } = require('../server/index');

const app = createApp();
let initPromise = null;

// Stateless routes that only inspect/set signed cookies and do NOT require MongoDB
const STATELESS_PATHS = new Set(['/api/auth/me', '/auth/google', '/api/auth/logout']);

async function ensureReady() {
  if (!initPromise) {
    initPromise = initStorage().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

module.exports = async (req, res) => {
  try {
    const pathname = (req.url || '').split('?')[0];
    const hasSessionCookie = String(req.headers.cookie || '').includes('jobjob_session=');
    const skipDbInit =
      STATELESS_PATHS.has(pathname) || (pathname === '/api/auth/bootstrap' && !hasSessionCookie);

    if (!skipDbInit) {
      await ensureReady();
    }
    return app(req, res);
  } catch (err) {
    console.error('[JOBJOB Vercel Init Error]', err);
    return res.status(500).json({
      error: 'ไม่สามารถเชื่อมต่อระบบฐานข้อมูลได้ กรุณาตรวจสอบค่า Environment Variables บน Vercel'
    });
  }
};
