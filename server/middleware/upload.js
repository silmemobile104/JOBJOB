const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { UPLOAD_DIR, IS_VERCEL } = require('../config/env');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf'
]);

const MAX_LOCAL_FILE_BYTES = 5 * 1024 * 1024; // 5 MB locally
const MAX_SERVERLESS_FILE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB inline Data URI on Vercel serverless

let storage;
if (IS_VERCEL) {
  // Vercel deployment directory is read-only; keep uploaded file in memory and persist as Data URI (or plug Cloudinary here)
  storage = multer.memoryStorage();
} else {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
      const safeExt = /^[.a-z0-9]{2,6}$/.test(ext) ? ext : '.jpg';
      const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      cb(null, `receipt-${unique}${safeExt}`);
    }
  });
}

const receiptUpload = multer({
  storage,
  limits: {
    fileSize: IS_VERCEL ? MAX_SERVERLESS_FILE_BYTES : MAX_LOCAL_FILE_BYTES
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      const limitLabel = IS_VERCEL ? '1.5MB' : '5MB';
      const error = new Error(
        `รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WEBP, GIF) หรือ PDF ขนาดไม่เกิน ${limitLabel}`
      );
      error.status = 400;
      cb(error);
    }
  }
});

/**
 * Storage abstraction helper for receipt URLs.
 * - Local: returns /uploads/<filename>
 * - Vercel Serverless: encodes uploaded receipt into a Data URI stored directly with the Expense in MongoDB
 * - Future Cloudinary: plug upload stream right here without changing routes.
 */
async function resolveReceiptUrl(req) {
  if (req.file) {
    if (IS_VERCEL && req.file.buffer) {
      const base64 = req.file.buffer.toString('base64');
      return `data:${req.file.mimetype};base64,${base64}`;
    }
    if (req.file.filename) {
      return `/uploads/${req.file.filename}`;
    }
  }
  if (typeof req.body?.receiptUrl === 'string') {
    const trimmed = req.body.receiptUrl.trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('/uploads/') ||
      /^https?:\/\/.+/i.test(trimmed) ||
      /^data:(image\/(jpeg|png|webp|gif)|application\/pdf);base64,/i.test(trimmed)
    ) {
      return trimmed;
    }
    const err = new Error('ลิงก์ใบเสร็จไม่ถูกต้อง (ต้องขึ้นต้นด้วย http:// หรือ https://)');
    err.status = 400;
    throw err;
  }
  return undefined;
}

module.exports = {
  receiptUpload,
  resolveReceiptUrl
};
