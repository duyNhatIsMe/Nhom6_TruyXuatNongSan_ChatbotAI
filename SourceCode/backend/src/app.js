const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const swaggerSpec = require('./config/swagger');
const apiRoutes = require('./routes');
const { apiLimiter } = require('./middlewares/rateLimiter');
const { errorHandler, notFound } = require('./utils/errors');

const ALLOWED_LAN_ORIGIN_PATTERNS = [
  /^https?:\/\/localhost(:\d+)?$/i,
  /^https?:\/\/127\.0\.0\.1(:\d+)?$/i,
  /^https?:\/\/192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
  /^https?:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
  /^https?:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
  /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i,
];

function isAllowedCorsOrigin(origin) {
  if (!origin) return true;
  if (env.corsOrigins.includes(origin)) return true;
  if (ALLOWED_LAN_ORIGIN_PATTERNS.some((re) => re.test(origin))) return true;
  if (env.nodeEnv !== 'production') return true;
  return false;
}

function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers (allow cross-origin resource loading for /uploads images & QR PNG)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  // Explicit CORS allowlist + automatic LAN / Cloudflare Tunnel support
  app.use(
    cors({
      origin(origin, callback) {
        if (isAllowedCorsOrigin(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin không được phép truy cập API.'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['Content-Disposition'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Serve real uploaded/seeded images statically from backend/uploads
  app.use(
    '/uploads',
    express.static(env.paths.uploadsDir, {
      maxAge: '1d',
      fallthrough: true,
    })
  );

  // PF04: Swagger OpenAPI interactive documentation
  app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: 'D4T Trace API Docs — Swagger UI',
    })
  );

  // General API rate limit + routes
  app.use('/api', apiLimiter, apiRoutes);

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      name: 'D4T Trace Backend API',
      version: '1.0.0',
      docs: '/api-docs',
      health: '/api/health',
    });
  });

  app.use((_req, _res, next) => {
    next(notFound('Đường dẫn API không tồn tại.', 'ROUTE_NOT_FOUND'));
  });

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
