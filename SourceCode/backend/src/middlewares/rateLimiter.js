const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const skipInTest = () => env.isTest;

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.',
    error: {
      code: 'RATE_LIMITED',
      message: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.',
    },
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'Quá nhiều lần thử đăng nhập/đăng ký. Vui lòng đợi 15 phút rồi thử lại.',
    error: {
      code: 'AUTH_RATE_LIMITED',
      message: 'Quá nhiều lần thử đăng nhập/đăng ký. Vui lòng đợi 15 phút rồi thử lại.',
    },
  },
});

const chatbotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'Bạn đang hỏi trợ lý AI quá nhanh. Vui lòng chờ một lát.',
    error: {
      code: 'CHATBOT_RATE_LIMITED',
      message: 'Bạn đang hỏi trợ lý AI quá nhanh. Vui lòng chờ một lát.',
    },
  },
});

module.exports = {
  apiLimiter,
  authLimiter,
  chatbotLimiter,
};
