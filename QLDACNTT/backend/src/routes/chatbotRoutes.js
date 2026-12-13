const express = require('express');
const { z } = require('zod');
const chatbotController = require('../controllers/chatbotController');
const { authenticate, authorize } = require('../middlewares/auth');
const { chatbotLimiter } = require('../middlewares/rateLimiter');
const { validate } = require('../utils/validators');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const askSchema = z.object({
  message: z.string().trim().min(1, 'Vui lòng nhập câu hỏi').max(1000, 'Câu hỏi tối đa 1000 ký tự'),
  traceCode: z.string().trim().max(60).optional().nullable(),
  trace_code: z.string().trim().max(60).optional().nullable(),
  sessionId: z.string().trim().max(100).optional().nullable(),
  session_id: z.string().trim().max(100).optional().nullable(),
});

const toggleSchema = z.object({
  enabled: z.boolean(),
});

const knowledgeCreateSchema = z.object({
  category: z.string().trim().max(80).optional(),
  title: z.string().trim().min(2, 'Tiêu đề tối thiểu 2 ký tự').max(200),
  keywords: z.string().trim().max(500).optional(),
  content: z.string().trim().min(10, 'Nội dung tối thiểu 10 ký tự').max(5000),
  is_active: z.boolean().optional(),
});

const knowledgeUpdateSchema = knowledgeCreateSchema.partial();

// Public chatbot endpoints
router.get('/status', asyncHandler(chatbotController.getStatus));
router.post('/ask', chatbotLimiter, validate(askSchema), asyncHandler(chatbotController.ask));

// Admin governance endpoints
router.put('/toggle', authenticate, authorize('ADMIN'), validate(toggleSchema), asyncHandler(chatbotController.toggleChatbot));
router.get('/logs', authenticate, authorize('ADMIN'), asyncHandler(chatbotController.listLogs));
router.get('/knowledge', authenticate, authorize('ADMIN'), asyncHandler(chatbotController.listKnowledge));
router.post('/knowledge', authenticate, authorize('ADMIN'), validate(knowledgeCreateSchema), asyncHandler(chatbotController.createKnowledge));
router.put('/knowledge/:id', authenticate, authorize('ADMIN'), validate(knowledgeUpdateSchema), asyncHandler(chatbotController.updateKnowledge));
router.delete('/knowledge/:id', authenticate, authorize('ADMIN'), asyncHandler(chatbotController.deleteKnowledge));

module.exports = router;
