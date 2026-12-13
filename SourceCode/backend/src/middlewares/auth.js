const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/database');
const { unauthorized, forbidden } = require('../utils/errors');

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

async function loadUserFromToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  const row = await db.queryOne(
    `SELECT u.id, u.role_id, r.code AS role_code, r.name AS role_name,
            u.full_name, u.email, u.phone, u.organization, u.is_active,
            u.created_at, u.updated_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.id = ?`,
    [payload.sub]
  );

  if (!row) return null;
  return {
    id: row.id,
    role_id: row.role_id,
    role: row.role_code,
    role_name: row.role_name,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function authenticate(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(unauthorized('Thiếu mã xác thực (Bearer token).'));
    }

    const user = await loadUserFromToken(token);
    if (!user) {
      return next(unauthorized('Tài khoản không tồn tại hoặc phiên đăng nhập không hợp lệ.'));
    }

    if (!user.is_active) {
      return next(forbidden('Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên.', 'ACCOUNT_LOCKED'));
    }

    req.user = user;
    return next();
  } catch {
    return next(unauthorized('Phiên đăng nhập đã hết hạn hoặc token không hợp lệ.'));
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    const user = await loadUserFromToken(token);
    req.user = user && user.is_active ? user : null;
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        forbidden(`Chức năng này chỉ dành cho vai trò: ${allowedRoles.join(', ')}.`)
      );
    }
    return next();
  };
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

module.exports = {
  authenticate,
  optionalAuth,
  authorize,
  signAccessToken,
};
