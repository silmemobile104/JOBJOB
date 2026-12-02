const path = require('path');
const crypto = require('crypto');
require('dotenv').config();

const ROOT_DIR = path.resolve(__dirname, '../..');
const PORT = Number(process.env.PORT) || 3000;
const APP_URL = (process.env.APP_URL || `http://localhost:${PORT}`).trim().replace(/\/+$/, '');
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const GOOGLE_CLIENT_SECRET = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
const GOOGLE_CALLBACK_URL = (
  process.env.GOOGLE_CALLBACK_URL || `${APP_URL}/auth/google/callback`
).trim();

// Use explicit SESSION_SECRET in production; stable local fallback keeps sessions valid across dev restarts
const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() ||
  crypto.createHash('sha256').update(`jobjob-local-session:${ROOT_DIR}`).digest('hex');

// Dev email-switch login is ONLY available when Google OAuth is not configured yet (and not disabled)
const ALLOW_DEV_LOGIN =
  process.env.ALLOW_DEV_LOGIN === 'true' ||
  (!GOOGLE_CLIENT_ID && process.env.ALLOW_DEV_LOGIN !== 'false');

const PROJECT_STATUSES = ['active', 'blocked', 'on_hold', 'completed'];
const TASK_STATUSES = ['blocked', 'in_progress', 'done'];
const TASK_PRIORITIES = ['high', 'medium', 'low'];
const EXPENSE_CATEGORIES = [
  'อุปกรณ์/ฮาร์ดแวร์',
  'ค่าจ้าง/บริการ',
  'ซอฟต์แวร์/ระบบ',
  'ค่าเดินทาง/ขนส่ง',
  'การตลาด',
  'อื่นๆ'
];

module.exports = {
  PORT,
  APP_URL,
  MONGODB_URI: (process.env.MONGODB_URI || process.env.MONGO_URI || '').trim(),
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_CALLBACK_URL,
  SESSION_SECRET,
  SESSION_COOKIE_NAME: 'jobjob_session',
  SESSION_MAX_AGE_MS: 7 * 24 * 60 * 60 * 1000, // 7 days
  ALLOW_DEV_LOGIN,
  IS_PRODUCTION: process.env.NODE_ENV === 'production',
  ROOT_DIR,
  DATA_FILE: path.join(ROOT_DIR, 'data', 'db.json'),
  UPLOAD_DIR: path.join(ROOT_DIR, 'uploads'),
  PUBLIC_DIR: path.join(ROOT_DIR, 'public'),
  PROJECT_STATUSES,
  TASK_STATUSES,
  TASK_PRIORITIES,
  EXPENSE_CATEGORIES
};
