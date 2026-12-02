const multer = require('multer');

function notFoundHandler(req, res) {
  res.status(404).json({
    error: `ไม่พบเส้นทาง API: ${req.method} ${req.originalUrl}`
  });
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'ขนาดไฟล์ใบเสร็จต้องไม่เกิน 5MB'
        : `เกิดข้อผิดพลาดในการอัปโหลดไฟล์: ${err.message}`;
    return res.status(400).json({ error: message });
  }

  if (err.name === 'ValidationError') {
    const firstMsg = Object.values(err.errors || {})[0]?.message || 'ข้อมูลไม่ถูกต้อง';
    return res.status(400).json({ error: firstMsg });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error('[JOBJOB API Error]', err);
  }
  res.status(status).json({
    error: err.message || 'เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
