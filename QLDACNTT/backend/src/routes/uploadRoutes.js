const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { uploadSingleImage, verifyUploadedImage } = require('../middlewares/upload');

const router = express.Router();

router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'PRODUCER'),
  uploadSingleImage,
  verifyUploadedImage,
  (req, res) => {
    const url = `/uploads/images/${req.file.filename}`;
    return res.status(201).json({
      success: true,
      message: 'Tải ảnh lên thành công.',
      url,
      data: {
        url,
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        size: req.file.size,
      },
    });
  }
);

module.exports = router;
