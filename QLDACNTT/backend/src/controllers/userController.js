const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { badRequest, notFound, conflict } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/validators');
const { nowSqlTimestamp } = require('../utils/vietnamese');
const { sanitizeUser } = require('./authController');

async function listUsers(req, res) {
  const { page, pageSize, offset } = parsePagination(req.query);
  const { q, role, is_active } = req.query;

  const where = [];
  const params = [];

  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push('(LOWER(u.full_name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(COALESCE(u.organization, \'\')) LIKE ?)');
    params.push(like, like, like);
  }

  if (role && ['ADMIN', 'PRODUCER', 'CONSUMER'].includes(String(role).toUpperCase())) {
    where.push('r.code = ?');
    params.push(String(role).toUpperCase());
  }

  if (is_active === 'true' || is_active === '1') {
    where.push('u.is_active = 1');
  } else if (is_active === 'false' || is_active === '0') {
    where.push('u.is_active = 0');
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const countRow = await db.queryOne(
    `SELECT COUNT(*) AS total
     FROM users u
     JOIN roles r ON r.id = u.role_id
     ${whereSql}`,
    params
  );

  const rows = await db.query(
    `SELECT u.id, u.role_id, r.code AS role_code, r.name AS role_name,
            u.full_name, u.email, u.phone, u.organization, u.is_active,
            u.created_at, u.updated_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     ${whereSql}
     ORDER BY u.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return res.json({
    success: true,
    data: rows.map(sanitizeUser),
    pagination: buildPaginationMeta(page, pageSize, Number(countRow?.total || 0)),
  });
}

async function createUser(req, res) {
  const { full_name, email, password, role, phone, organization, is_active } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await db.queryOne('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing) {
    throw conflict('Tài khoản hoặc email đã tồn tại trong hệ thống.', 'EMAIL_EXISTS');
  }

  const roleRow = await db.queryOne('SELECT id FROM roles WHERE code = ?', [role]);
  if (!roleRow) {
    throw badRequest('Vai trò không hợp lệ.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = nowSqlTimestamp();
  const result = await db.execute(
    `INSERT INTO users (role_id, full_name, email, password_hash, phone, organization, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      roleRow.id,
      full_name.trim(),
      normalizedEmail,
      passwordHash,
      phone ? phone.trim() : null,
      organization ? organization.trim() : null,
      is_active !== undefined ? (is_active ? 1 : 0) : 1,
      now,
      now,
    ]
  );

  const created = await db.queryOne(
    `SELECT u.id, u.role_id, r.code AS role_code, r.name AS role_name,
            u.full_name, u.email, u.phone, u.organization, u.is_active,
            u.created_at, u.updated_at
     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`,
    [result.insertId]
  );

  return res.status(201).json({
    success: true,
    message: 'Tạo tài khoản người dùng thành công.',
    data: sanitizeUser(created),
  });
}

async function updateUser(req, res) {
  const userId = Number(req.params.id);
  const existing = await db.queryOne(
    `SELECT u.*, r.code AS role_code FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`,
    [userId]
  );
  if (!existing) {
    throw notFound('Không tìm thấy người dùng.');
  }

  const { full_name, email, password, role, phone, organization, is_active } = req.body;

  if (userId === req.user.id) {
    if (role && role !== 'ADMIN') {
      throw badRequest('Quản trị viên không thể tự hạ vai trò của chính mình.');
    }
    if (is_active === false) {
      throw badRequest('Quản trị viên không thể tự khóa tài khoản của chính mình.');
    }
  }

  let roleId = existing.role_id;
  if (role) {
    const roleRow = await db.queryOne('SELECT id FROM roles WHERE code = ?', [role]);
    if (!roleRow) throw badRequest('Vai trò không hợp lệ.');
    roleId = roleRow.id;
  }

  let nextEmail = existing.email;
  if (email && email.trim().toLowerCase() !== existing.email) {
    const dup = await db.queryOne('SELECT id FROM users WHERE email = ? AND id != ?', [
      email.trim().toLowerCase(),
      userId,
    ]);
    if (dup) throw conflict('Tài khoản/Email mới đã được người dùng khác sử dụng.');
    nextEmail = email.trim().toLowerCase();
  }

  const nextPasswordHash = password
    ? await bcrypt.hash(password, 10)
    : existing.password_hash;

  await db.execute(
    `UPDATE users
     SET role_id = ?, full_name = ?, email = ?, password_hash = ?,
         phone = ?, organization = ?, is_active = ?, updated_at = ?
     WHERE id = ?`,
    [
      roleId,
      full_name !== undefined ? full_name.trim() : existing.full_name,
      nextEmail,
      nextPasswordHash,
      phone !== undefined ? (phone ? phone.trim() : null) : existing.phone,
      organization !== undefined ? (organization ? organization.trim() : null) : existing.organization,
      is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
      nowSqlTimestamp(),
      userId,
    ]
  );

  const updated = await db.queryOne(
    `SELECT u.id, u.role_id, r.code AS role_code, r.name AS role_name,
            u.full_name, u.email, u.phone, u.organization, u.is_active,
            u.created_at, u.updated_at
     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`,
    [userId]
  );

  return res.json({
    success: true,
    message: 'Cập nhật tài khoản thành công.',
    data: sanitizeUser(updated),
  });
}

async function toggleUserActive(req, res) {
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    throw badRequest('Bạn không thể tự khóa tài khoản của chính mình.');
  }

  const existing = await db.queryOne('SELECT id, is_active FROM users WHERE id = ?', [userId]);
  if (!existing) {
    throw notFound('Không tìm thấy người dùng.');
  }

  const nextActive = existing.is_active ? 0 : 1;
  await db.execute('UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?', [
    nextActive,
    nowSqlTimestamp(),
    userId,
  ]);

  const updated = await db.queryOne(
    `SELECT u.id, u.role_id, r.code AS role_code, r.name AS role_name,
            u.full_name, u.email, u.phone, u.organization, u.is_active,
            u.created_at, u.updated_at
     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`,
    [userId]
  );

  return res.json({
    success: true,
    message: nextActive ? 'Đã mở khóa tài khoản.' : 'Đã tạm khóa tài khoản.',
    data: sanitizeUser(updated),
  });
}

async function deleteUser(req, res) {
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    throw badRequest('Bạn không thể tự xóa tài khoản của chính mình.');
  }

  const existing = await db.queryOne('SELECT id FROM users WHERE id = ?', [userId]);
  if (!existing) {
    throw notFound('Không tìm thấy người dùng.');
  }

  const farmRef = await db.queryOne('SELECT id FROM farms WHERE owner_id = ? LIMIT 1', [userId]);
  if (farmRef) {
    throw badRequest(
      'Không thể xóa tài khoản này vì đang sở hữu nông trại/dữ liệu truy xuất. Hãy dùng tính năng tạm khóa tài khoản thay thế.'
    );
  }

  await db.execute('DELETE FROM users WHERE id = ?', [userId]);
  return res.json({
    success: true,
    message: 'Đã xóa tài khoản người dùng.',
    data: { id: userId, deleted: true },
  });
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  toggleUserActive,
  deleteUser,
};
