const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const env = require('../config/env');
const { signAccessToken } = require('../middlewares/auth');
const { badRequest, unauthorized, conflict } = require('../utils/errors');
const { nowSqlTimestamp } = require('../utils/vietnamese');

function sanitizeUser(row) {
  return {
    id: row.id,
    role_id: row.role_id,
    role: row.role_code || row.role,
    role_name: row.role_name || null,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function fetchUserById(id) {
  const row = await db.queryOne(
    `SELECT u.id, u.role_id, r.code AS role_code, r.name AS role_name,
            u.full_name, u.email, u.phone, u.organization, u.is_active,
            u.created_at, u.updated_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.id = ?`,
    [id]
  );
  return row ? sanitizeUser(row) : null;
}

async function register(req, res) {
  const { full_name, email, password, phone, organization, role } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await db.queryOne('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing) {
    throw conflict('Tài khoản hoặc email này đã được đăng ký trong hệ thống.', 'EMAIL_EXISTS');
  }

  // Self-registration only permits CONSUMER (default) or PRODUCER — never ADMIN
  const targetRoleCode = role === 'PRODUCER' ? 'PRODUCER' : 'CONSUMER';
  const roleRow = await db.queryOne('SELECT id FROM roles WHERE code = ?', [targetRoleCode]);
  if (!roleRow) {
    throw badRequest('Vai trò đăng ký không hợp lệ.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = nowSqlTimestamp();

  const result = await db.execute(
    `INSERT INTO users (role_id, full_name, email, password_hash, phone, organization, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    [
      roleRow.id,
      full_name.trim(),
      normalizedEmail,
      passwordHash,
      phone ? phone.trim() : null,
      organization ? organization.trim() : null,
      now,
      now,
    ]
  );

  const user = await fetchUserById(result.insertId);
  const token = signAccessToken(user);

  return res.status(201).json({
    success: true,
    message: 'Đăng ký tài khoản thành công.',
    data: { token, user },
  });
}

async function login(req, res) {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const row = await db.queryOne(
    `SELECT u.id, u.role_id, r.code AS role_code, r.name AS role_name,
            u.full_name, u.email, u.password_hash, u.phone, u.organization,
            u.is_active, u.created_at, u.updated_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.email = ?`,
    [normalizedEmail]
  );

  if (!row) {
    throw unauthorized('Tài khoản/Email hoặc mật khẩu không chính xác.', 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(password, row.password_hash);
  if (!valid) {
    throw unauthorized('Tài khoản/Email hoặc mật khẩu không chính xác.', 'INVALID_CREDENTIALS');
  }

  if (!row.is_active) {
    throw unauthorized('Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ quản trị viên.', 'ACCOUNT_LOCKED');
  }

  const user = sanitizeUser(row);
  const token = signAccessToken(user);

  return res.json({
    success: true,
    message: 'Đăng nhập thành công.',
    data: { token, user },
  });
}

async function forgotPassword(req, res) {
  const { email } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await db.queryOne('SELECT id, email, is_active FROM users WHERE email = ?', [
    normalizedEmail,
  ]);

  let previewToken = null;
  if (user && user.is_active) {
    const rawToken = crypto.randomBytes(16).toString('hex').toUpperCase();
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000)
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    await db.execute(
      `UPDATE users SET reset_token = ?, reset_token_expires = ?, updated_at = ? WHERE id = ?`,
      [tokenHash, expiresAt, nowSqlTimestamp(), user.id]
    );

    if (env.nodeEnv !== 'production') {
      previewToken = rawToken;
    }
  }

  return res.json({
    success: true,
    message:
      'Nếu tài khoản/email tồn tại trong hệ thống, mã đặt lại mật khẩu có hiệu lực trong 30 phút đã được tạo.',
    data: {
      expires_in_minutes: 30,
      ...(previewToken ? { reset_token_preview: previewToken } : {}),
    },
  });
}

async function resetPassword(req, res) {
  const { email, token, new_password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();
  const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

  const user = await db.queryOne(
    `SELECT id, reset_token, reset_token_expires FROM users WHERE email = ?`,
    [normalizedEmail]
  );

  if (!user || !user.reset_token || user.reset_token !== tokenHash) {
    throw badRequest('Mã đặt lại mật khẩu không hợp lệ hoặc đã được sử dụng.', 'INVALID_RESET_TOKEN');
  }

  const expiresMs = new Date(String(user.reset_token_expires).replace(' ', 'T') + 'Z').getTime();
  if (Number.isNaN(expiresMs) || expiresMs < Date.now()) {
    throw badRequest('Mã đặt lại mật khẩu đã hết hạn. Vui lòng yêu cầu mã mới.', 'EXPIRED_RESET_TOKEN');
  }

  const newHash = await bcrypt.hash(new_password, 10);
  await db.execute(
    `UPDATE users
     SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL, updated_at = ?
     WHERE id = ?`,
    [newHash, nowSqlTimestamp(), user.id]
  );

  return res.json({
    success: true,
    message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
    data: { updated: true },
  });
}

async function getMe(req, res) {
  const user = await fetchUserById(req.user.id);
  return res.json({
    success: true,
    data: user,
  });
}

async function updateMe(req, res) {
  const { full_name, phone, organization, current_password, new_password } = req.body;
  const currentRow = await db.queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);

  let nextPasswordHash = currentRow.password_hash;
  if (new_password) {
    if (!current_password) {
      throw badRequest('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu mới.');
    }
    const ok = await bcrypt.compare(current_password, currentRow.password_hash);
    if (!ok) {
      throw badRequest('Mật khẩu hiện tại không chính xác.');
    }
    nextPasswordHash = await bcrypt.hash(new_password, 10);
  }

  await db.execute(
    `UPDATE users
     SET full_name = ?, phone = ?, organization = ?, password_hash = ?, updated_at = ?
     WHERE id = ?`,
    [
      full_name !== undefined ? full_name.trim() : currentRow.full_name,
      phone !== undefined ? (phone ? phone.trim() : null) : currentRow.phone,
      organization !== undefined ? (organization ? organization.trim() : null) : currentRow.organization,
      nextPasswordHash,
      nowSqlTimestamp(),
      req.user.id,
    ]
  );

  const updated = await fetchUserById(req.user.id);
  return res.json({
    success: true,
    message: 'Cập nhật hồ sơ cá nhân thành công.',
    data: updated,
  });
}

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  getMe,
  updateMe,
  sanitizeUser,
};
