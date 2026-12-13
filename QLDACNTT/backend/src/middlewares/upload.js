const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const { badRequest } = require('../utils/errors');

const ALLOWED_MIMES = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

if (!fs.existsSync(env.paths.uploadImagesDir)) {
  fs.mkdirSync(env.paths.uploadImagesDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(env.paths.uploadImagesDir)) {
      fs.mkdirSync(env.paths.uploadImagesDir, { recursive: true });
    }
    cb(null, env.paths.uploadImagesDir);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIMES[file.mimetype] || 'jpg';
    const unique = crypto.randomBytes(8).toString('hex');
    cb(null, `img-${Date.now()}-${unique}.${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIMES[file.mimetype]) {
    return cb(badRequest('Chỉ chấp nhận định dạng ảnh JPG, PNG hoặc WebP.', 'INVALID_FILE_TYPE'));
  }
  return cb(null, true);
};

const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

function hasValidImageMagicBytes(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    if (bytesRead < 4) return false;

    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return true;
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytesRead >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return true;
    }
    // WebP: RIFF....WEBP
    if (
      bytesRead >= 12 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
    ) {
      return true;
    }
    return false;
  } finally {
    fs.closeSync(fd);
  }
}

function verifyUploadedImage(req, _res, next) {
  if (!req.file) {
    return next(badRequest('Vui lòng chọn tệp ảnh cần tải lên (trường "image").', 'FILE_REQUIRED'));
  }

  const resolvedTarget = path.resolve(req.file.path);
  const resolvedRoot = path.resolve(env.paths.uploadImagesDir);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    return next(badRequest('Đường dẫn tệp tải lên không hợp lệ.', 'INVALID_UPLOAD_PATH'));
  }

  if (!hasValidImageMagicBytes(resolvedTarget)) {
    try {
      fs.unlinkSync(resolvedTarget);
    } catch {
      // ignore unlink error
    }
    return next(
      badRequest(
        'Nội dung tệp không phải ảnh JPG/PNG/WebP hợp lệ.',
        'INVALID_IMAGE_SIGNATURE'
      )
    );
  }

  return next();
}

module.exports = {
  uploadSingleImage: uploadMiddleware.single('image'),
  verifyUploadedImage,
};
