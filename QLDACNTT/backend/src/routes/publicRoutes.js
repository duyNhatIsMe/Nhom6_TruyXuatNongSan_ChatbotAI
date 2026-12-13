const express = require('express');
const { z } = require('zod');
const publicController = require('../controllers/publicController');
const { optionalAuth } = require('../middlewares/auth');
const { validate } = require('../utils/validators');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const createReportSchema = z
  .object({
    batch_id: z.coerce.number().int().positive().optional(),
    trace_code: z.string().trim().min(4).max(60).optional(),
    reporter_name: z.string().trim().max(120).optional().nullable(),
    reporter_contact: z.string().trim().max(150).optional().nullable(),
    reason: z.string().trim().min(3, 'Vui lòng nêu lý do nghi vấn (tối thiểu 3 ký tự)').max(200),
    description: z.string().trim().max(2000).optional().nullable(),
  })
  .refine((data) => Boolean(data.batch_id || data.trace_code), {
    message: 'Vui lòng cung cấp batch_id hoặc trace_code của lô hàng.',
  });

router.get('/home', asyncHandler(publicController.getHomeData));
router.get('/search', asyncHandler(publicController.searchPublicBatches));
router.get('/trace/:traceCode/qr.png', asyncHandler(publicController.getPublicTraceQrPng));
router.get('/trace/:traceCode', optionalAuth, asyncHandler(publicController.traceByCode));
router.post('/reports', optionalAuth, validate(createReportSchema), asyncHandler(publicController.createPublicReport));

module.exports = router;
