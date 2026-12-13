const express = require('express');
const { z } = require('zod');
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../utils/validators');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const updateReportSchema = z.object({
  status: z.enum(['moi', 'dang_xu_ly', 'da_xu_ly', 'tu_choi']).optional(),
  resolution_note: z.string().trim().max(2000).optional().nullable(),
});

router.use(authenticate);

router.get('/', authorize('ADMIN', 'PRODUCER', 'CONSUMER'), asyncHandler(reportController.listReports));
router.patch('/:id', authorize('ADMIN', 'PRODUCER'), validate(updateReportSchema), asyncHandler(reportController.updateReport));

module.exports = router;
