const express = require('express');
const { z } = require('zod');
const batchController = require('../controllers/batchController');
const logController = require('../controllers/logController');
const { authenticate, optionalAuth, authorize } = require('../middlewares/auth');
const { validate } = require('../utils/validators');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const nullableNumber = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
  z.number().nonnegative().nullable().optional()
);

const batchStatusEnum = z.enum([
  'dang_canh_tac',
  'da_thu_hoach',
  'dang_phan_phoi',
  'hoan_thanh',
  'tam_dung',
]);

const createBatchSchema = z.object({
  product_id: z.coerce.number().int().positive('Vui lòng chọn sản phẩm'),
  farm_id: z.coerce.number().int().positive().optional(),
  batch_number: z.string().trim().max(80).optional().nullable(),
  harvest_date: z.string().trim().max(30).optional().nullable(),
  expiry_date: z.string().trim().max(30).optional().nullable(),
  quantity: nullableNumber,
  unit: z.string().trim().max(30).optional().nullable(),
  status: batchStatusEnum.optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

const updateBatchSchema = createBatchSchema.partial();

const createLogSchema = z.object({
  stage: z.enum(['gieo_trong', 'cham_soc', 'thu_hoach', 'so_che', 'van_chuyen', 'phan_phoi']),
  title: z.string().trim().min(2, 'Tiêu đề nhật ký tối thiểu 2 ký tự').max(200),
  content: z.string().trim().min(5, 'Nội dung nhật ký tối thiểu 5 ký tự').max(3000),
  logged_at: z.string().trim().max(40).optional(),
  location: z.string().trim().max(250).optional().nullable(),
  image_url: z.string().trim().max(500).optional().nullable(),
});

// QR endpoints (public/img-friendly, optionalAuth checks Producer ownership if token passed)
router.get('/:id/qr.png', optionalAuth, asyncHandler(batchController.getBatchQrPng));
router.get('/:id/qr.pdf', optionalAuth, asyncHandler(batchController.getBatchQrPdf));

// Authenticated management endpoints
router.use(authenticate, authorize('ADMIN', 'PRODUCER'));

router.get('/', asyncHandler(batchController.listBatches));
router.post('/', validate(createBatchSchema), asyncHandler(batchController.createBatch));
router.get('/:id', asyncHandler(batchController.getBatchById));
router.put('/:id', validate(updateBatchSchema), asyncHandler(batchController.updateBatch));
router.delete('/:id', asyncHandler(batchController.deleteBatch));

// Batch production logs sub-resource
router.get('/:batchId/logs', asyncHandler(logController.listBatchLogs));
router.post('/:batchId/logs', validate(createLogSchema), asyncHandler(logController.createBatchLog));

module.exports = router;
