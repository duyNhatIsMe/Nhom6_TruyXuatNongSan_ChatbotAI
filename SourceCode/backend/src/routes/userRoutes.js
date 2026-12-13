const express = require('express');
const { z } = require('zod');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middlewares/auth');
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

const createUserSchema = z.object({
  full_name: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(120),
  email: accountIdentifierSchema,
  password: z.string().min(3, 'Mật khẩu tối thiểu 3 ký tự').max(100),
  role: z.enum(['ADMIN', 'PRODUCER', 'CONSUMER']),
  phone: z.string().trim().max(30).optional().nullable(),
  organization: z.string().trim().max(200).optional().nullable(),
  is_active: z.boolean().optional(),
});

const updateUserSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  email: accountIdentifierSchema.optional(),
  password: z.string().min(3, 'Mật khẩu tối thiểu 3 ký tự').max(100).optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
  role: z.enum(['ADMIN', 'PRODUCER', 'CONSUMER']).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  organization: z.string().trim().max(200).optional().nullable(),
  is_active: z.boolean().optional(),
});

router.use(authenticate, authorize('ADMIN'));

router.get('/', asyncHandler(userController.listUsers));
router.post('/', validate(createUserSchema), asyncHandler(userController.createUser));
router.put('/:id', validate(updateUserSchema), asyncHandler(userController.updateUser));
router.patch('/:id/toggle', asyncHandler(userController.toggleUserActive));
router.delete('/:id', asyncHandler(userController.deleteUser));

module.exports = router;
