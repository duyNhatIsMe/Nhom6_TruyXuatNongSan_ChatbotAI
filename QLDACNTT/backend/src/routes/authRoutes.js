const express = require('express');
const { z } = require('zod');
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const { authLimiter } = require('../middlewares/rateLimiter');
const { validate } = require('../utils/validators');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const accountIdentifierSchema = z
  .string()
  .trim()
  .min(3, 'Tài khoản hoặc email tối thiểu 3 ký tự')
  .max(150, 'Tài khoản hoặc email tối đa 150 ký tự')
  .regex(
    /^[a-zA-Z0-9._@+-]+$/,
    'Tài khoản hoặc email không được chứa khoảng trắng'
  );

const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(120),
  email: accountIdentifierSchema,
  password: z.string().min(3, 'Mật khẩu tối thiểu 3 ký tự').max(100),
  phone: z.string().trim().max(30).optional().nullable(),
  organization: z.string().trim().max(200).optional().nullable(),
  role: z.enum(['CONSUMER', 'PRODUCER']).optional(),
});

const loginSchema = z.object({
  email: accountIdentifierSchema,
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

const forgotSchema = z.object({
  email: accountIdentifierSchema,
});

const resetSchema = z.object({
  email: accountIdentifierSchema,
  token: z.string().trim().min(6, 'Mã đặt lại mật khẩu không hợp lệ'),
  new_password: z.string().min(3, 'Mật khẩu mới tối thiểu 3 ký tự').max(100),
});

const updateMeSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  organization: z.string().trim().max(200).optional().nullable(),
  current_password: z.string().min(1).optional(),
  new_password: z.string().min(3, 'Mật khẩu mới tối thiểu 3 ký tự').max(100).optional(),
});

router.post('/register', authLimiter, validate(registerSchema), asyncHandler(authController.register));
router.post('/login', authLimiter, validate(loginSchema), asyncHandler(authController.login));
router.post('/forgot-password', authLimiter, validate(forgotSchema), asyncHandler(authController.forgotPassword));
router.post('/reset-password', authLimiter, validate(resetSchema), asyncHandler(authController.resetPassword));
router.get('/me', authenticate, asyncHandler(authController.getMe));
router.put('/me', authenticate, validate(updateMeSchema), asyncHandler(authController.updateMe));

module.exports = router;
