const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate, authorize } = require('../middlewares/auth');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

router.use(authenticate, authorize('ADMIN', 'PRODUCER'));

router.get('/overview', asyncHandler(analyticsController.getOverview));
router.get('/export.xlsx', asyncHandler(analyticsController.exportExcel));

module.exports = router;
