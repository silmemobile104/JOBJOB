const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { UPLOAD_DIR } = require('../config/env');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf'
]);

const storage = multer.diskStorage({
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

const receiptUpload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB max
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      const error = new Error('รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WEBP, GIF) หรือ PDF ขนาดไม่เกิน 5MB');
      error.status = 400;
      cb(error);
    }
  }
});

/**
 * Storage abstraction helper for receipt URLs.
 * Currently returns local /uploads/<filename>; can be swapped to Cloudinary upload here without changing routes.
 */
async function resolveReceiptUrl(req) {
  if (req.file) {
    return `/uploads/${req.file.filename}`;
  }
  if (typeof req.body?.receiptUrl === 'string') {
    const trimmed = req.body.receiptUrl.trim();
    if (!trimmed) return '';
    // Allow local /uploads/ paths or valid http(s) URLs
    if (trimmed.startsWith('/uploads/') || /^https?:\/\/.+/i.test(trimmed)) {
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
