const express = require('express');
const db = require('../config/database');
const env = require('../config/env');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const uploadRoutes = require('./uploadRoutes');
const farmRoutes = require('./farmRoutes');
const productRoutes = require('./productRoutes');
const batchRoutes = require('./batchRoutes');
const logRoutes = require('./logRoutes');
const publicRoutes = require('./publicRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const reportRoutes = require('./reportRoutes');
const chatbotRoutes = require('./chatbotRoutes');

const router = express.Router();

router.get('/health', async (_req, res) => {
  try {
    await db.queryOne('SELECT 1 AS ok');
    return res.json({
      success: true,
      status: 'ok',
      db_client: db.getClient(),
      llm_provider: env.llm.provider,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return res.status(503).json({
      success: false,
      status: 'degraded',
      db_client: db.getClient(),
    });
  }
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/upload', uploadRoutes);
router.use('/farms', farmRoutes);
router.use('/products', productRoutes);
router.use('/batches', batchRoutes);
router.use('/logs', logRoutes);
router.use('/public', publicRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/reports', reportRoutes);
router.use('/chatbot', chatbotRoutes);

module.exports = router;
