const express = require('express');
const { z } = require('zod');
const logController = require('../controllers/logController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../utils/validators');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const updateLogSchema = z.object({
  stage: z.enum(['gieo_trong', 'cham_soc', 'thu_hoach', 'so_che', 'van_chuyen', 'phan_phoi']).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  content: z.string().trim().min(5).max(3000).optional(),
  logged_at: z.string().trim().max(40).optional(),
  location: z.string().trim().max(250).optional().nullable(),
  image_url: z.string().trim().max(500).optional().nullable(),
  edit_reason: z.string().trim().max(500).optional(),
});

// Public audit trail transparency for locked log edits (no PII returned)
router.get('/:id/history', asyncHandler(logController.getLogHistory));

router.use(authenticate, authorize('ADMIN', 'PRODUCER'));

router.put('/:id', validate(updateLogSchema), asyncHandler(logController.updateLog));
router.patch('/:id/lock', asyncHandler(logController.lockLog));
router.delete('/:id', asyncHandler(logController.deleteLog));

module.exports = router;
