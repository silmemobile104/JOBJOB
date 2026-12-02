/**
 * Vercel Serverless Function Entrypoint for JOBJOB Express App
 */
const { initStorage } = require('../server/storage');
const { createApp } = require('../server/index');

const app = createApp();
let initPromise = null;

async function ensureReady() {
  if (!initPromise) {
    initPromise = initStorage().catch((err) => {
      initPromise = null; // Allow clean retry on subsequent invocation if cold start failed
      throw err;
    });
  }
  await initPromise;
}

module.exports = async (req, res) => {
  try {
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('[JOBJOB Vercel Init Error]', err);
    return res.status(500).json({
      error: 'ไม่สามารถเชื่อมต่อระบบฐานข้อมูลได้ กรุณาตรวจสอบค่า Environment Variables บน Vercel'
    });
  }
};
