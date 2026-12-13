const db = require('../config/database');
const { forbidden, notFound, badRequest } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/validators');
const { nowSqlTimestamp } = require('../utils/vietnamese');

async function listFarms(req, res) {
  const { page, pageSize, offset } = parsePagination(req.query);
  const { q, province } = req.query;

  const where = [];
  const params = [];

  if (req.user.role === 'PRODUCER') {
    where.push('f.owner_id = ?');
    params.push(req.user.id);
  }

  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push('(LOWER(f.name) LIKE ? OR LOWER(f.address) LIKE ? OR LOWER(f.province) LIKE ?)');
    params.push(like, like, like);
  }

  if (province && String(province).trim()) {
    where.push('LOWER(f.province) LIKE ?');
    params.push(`%${String(province).trim().toLowerCase()}%`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const countRow = await db.queryOne(
    `SELECT COUNT(*) AS total FROM farms f ${whereSql}`,
    params
  );

  const rows = await db.query(
    `SELECT f.*, u.full_name AS owner_name, u.organization AS owner_organization,
            (SELECT COUNT(*) FROM products p WHERE p.farm_id = f.id) AS product_count,
            (SELECT COUNT(*) FROM batches b WHERE b.farm_id = f.id) AS batch_count
     FROM farms f
     JOIN users u ON u.id = f.owner_id
     ${whereSql}
     ORDER BY f.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return res.json({
    success: true,
    data: rows,
    pagination: buildPaginationMeta(page, pageSize, Number(countRow?.total || 0)),
  });
}

async function getFarmById(req, res) {
  const farmId = Number(req.params.id);
  const farm = await db.queryOne(
    `SELECT f.*, u.full_name AS owner_name, u.organization AS owner_organization
     FROM farms f
     JOIN users u ON u.id = f.owner_id
     WHERE f.id = ?`,
    [farmId]
  );

  if (!farm) {
    throw notFound('Không tìm thấy nông trại.');
  }

  if (req.user.role === 'PRODUCER' && farm.owner_id !== req.user.id) {
    throw forbidden('Bạn không có quyền truy cập nông trại của đơn vị khác.');
  }

  return res.json({ success: true, data: farm });
}

async function createFarm(req, res) {
  const {
    owner_id,
    name,
    address,
    province,
    area_hectares,
    certification,
    phone,
    description,
    image_url,
  } = req.body;

  let targetOwnerId = req.user.id;
  if (req.user.role === 'ADMIN' && owner_id) {
    const owner = await db.queryOne('SELECT id FROM users WHERE id = ?', [Number(owner_id)]);
    if (!owner) throw badRequest('Chủ sở hữu (owner_id) không tồn tại.');
    targetOwnerId = owner.id;
  }

  const now = nowSqlTimestamp();
  const result = await db.execute(
    `INSERT INTO farms (owner_id, name, address, province, area_hectares, certification, phone, description, image_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      targetOwnerId,
      name.trim(),
      address.trim(),
      province.trim(),
      area_hectares ?? 0,
      certification ? certification.trim() : null,
      phone ? phone.trim() : null,
      description ? description.trim() : null,
      image_url || null,
      now,
      now,
    ]
  );

  const created = await db.queryOne(
    `SELECT f.*, u.full_name AS owner_name FROM farms f JOIN users u ON u.id = f.owner_id WHERE f.id = ?`,
    [result.insertId]
  );

  return res.status(201).json({
    success: true,
    message: 'Tạo hồ sơ nông trại thành công.',
    data: created,
  });
}

async function updateFarm(req, res) {
  const farmId = Number(req.params.id);
  const existing = await db.queryOne('SELECT * FROM farms WHERE id = ?', [farmId]);
  if (!existing) {
    throw notFound('Không tìm thấy nông trại.');
  }

  if (req.user.role !== 'ADMIN' && existing.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ có thể chỉnh sửa nông trại của chính mình.');
  }

  const {
    owner_id,
    name,
    address,
    province,
    area_hectares,
    certification,
    phone,
    description,
    image_url,
  } = req.body;

  let nextOwnerId = existing.owner_id;
  if (req.user.role === 'ADMIN' && owner_id !== undefined) {
    const owner = await db.queryOne('SELECT id FROM users WHERE id = ?', [Number(owner_id)]);
    if (!owner) throw badRequest('Chủ sở hữu (owner_id) không tồn tại.');
    nextOwnerId = owner.id;
  }

  await db.execute(
    `UPDATE farms
     SET owner_id = ?, name = ?, address = ?, province = ?, area_hectares = ?,
         certification = ?, phone = ?, description = ?, image_url = ?, updated_at = ?
     WHERE id = ?`,
    [
      nextOwnerId,
      name !== undefined ? name.trim() : existing.name,
      address !== undefined ? address.trim() : existing.address,
      province !== undefined ? province.trim() : existing.province,
      area_hectares !== undefined && area_hectares !== null ? area_hectares : existing.area_hectares,
      certification !== undefined ? (certification ? certification.trim() : null) : existing.certification,
      phone !== undefined ? (phone ? phone.trim() : null) : existing.phone,
      description !== undefined ? (description ? description.trim() : null) : existing.description,
      image_url !== undefined ? image_url : existing.image_url,
      nowSqlTimestamp(),
      farmId,
    ]
  );

  const updated = await db.queryOne(
    `SELECT f.*, u.full_name AS owner_name FROM farms f JOIN users u ON u.id = f.owner_id WHERE f.id = ?`,
    [farmId]
  );

  return res.json({
    success: true,
    message: 'Cập nhật nông trại thành công.',
    data: updated,
  });
}

async function deleteFarm(req, res) {
  const farmId = Number(req.params.id);
  const existing = await db.queryOne('SELECT * FROM farms WHERE id = ?', [farmId]);
  if (!existing) {
    throw notFound('Không tìm thấy nông trại.');
  }

  if (req.user.role !== 'ADMIN' && existing.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ có thể xóa nông trại của chính mình.');
  }

  const productRef = await db.queryOne('SELECT id FROM products WHERE farm_id = ? LIMIT 1', [farmId]);
  if (productRef) {
    throw badRequest('Không thể xóa nông trại vì vẫn còn sản phẩm liên kết. Vui lòng xóa sản phẩm trước.');
  }

  await db.execute('DELETE FROM farms WHERE id = ?', [farmId]);
  return res.json({
    success: true,
    message: 'Đã xóa nông trại thành công.',
    data: { id: farmId, deleted: true },
  });
}

module.exports = {
  listFarms,
  getFarmById,
  createFarm,
  updateFarm,
  deleteFarm,
};
