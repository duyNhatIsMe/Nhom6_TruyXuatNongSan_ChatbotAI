const db = require('../config/database');
const { forbidden, notFound, badRequest } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/validators');
const { nowSqlTimestamp } = require('../utils/vietnamese');

async function listProducts(req, res) {
  const { page, pageSize, offset } = parsePagination(req.query);
  const { q, farm_id, category } = req.query;

  const where = [];
  const params = [];

  if (req.user.role === 'PRODUCER') {
    where.push('f.owner_id = ?');
    params.push(req.user.id);
  }

  if (farm_id) {
    where.push('p.farm_id = ?');
    params.push(Number(farm_id));
  }

  if (category && String(category).trim()) {
    where.push('LOWER(p.category) LIKE ?');
    params.push(`%${String(category).trim().toLowerCase()}%`);
  }

  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push('(LOWER(p.name) LIKE ? OR LOWER(COALESCE(p.variety, \'\')) LIKE ? OR LOWER(f.name) LIKE ?)');
    params.push(like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const countRow = await db.queryOne(
    `SELECT COUNT(*) AS total
     FROM products p
     JOIN farms f ON f.id = p.farm_id
     ${whereSql}`,
    params
  );

  const rows = await db.query(
    `SELECT p.*, f.name AS farm_name, f.province AS farm_province, f.owner_id,
            (SELECT COUNT(*) FROM batches b WHERE b.product_id = p.id) AS batch_count
     FROM products p
     JOIN farms f ON f.id = p.farm_id
     ${whereSql}
     ORDER BY p.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return res.json({
    success: true,
    data: rows,
    pagination: buildPaginationMeta(page, pageSize, Number(countRow?.total || 0)),
  });
}

async function getProductById(req, res) {
  const productId = Number(req.params.id);
  const product = await db.queryOne(
    `SELECT p.*, f.name AS farm_name, f.province AS farm_province, f.owner_id
     FROM products p
     JOIN farms f ON f.id = p.farm_id
     WHERE p.id = ?`,
    [productId]
  );

  if (!product) {
    throw notFound('Không tìm thấy sản phẩm.');
  }

  if (req.user.role === 'PRODUCER' && product.owner_id !== req.user.id) {
    throw forbidden('Bạn không có quyền truy cập sản phẩm của đơn vị khác.');
  }

  return res.json({ success: true, data: product });
}

async function createProduct(req, res) {
  const {
    farm_id,
    name,
    variety,
    category,
    description,
    storage_guide,
    usage_guide,
    image_url,
  } = req.body;

  const farm = await db.queryOne('SELECT id, owner_id FROM farms WHERE id = ?', [Number(farm_id)]);
  if (!farm) {
    throw badRequest('Nông trại không tồn tại.');
  }

  if (req.user.role !== 'ADMIN' && farm.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ được thêm sản phẩm cho nông trại thuộc quyền quản lý của mình.');
  }

  const now = nowSqlTimestamp();
  const result = await db.execute(
    `INSERT INTO products (farm_id, name, variety, category, description, storage_guide, usage_guide, image_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      farm.id,
      name.trim(),
      variety ? variety.trim() : null,
      category ? category.trim() : 'Nông sản',
      description ? description.trim() : null,
      storage_guide ? storage_guide.trim() : null,
      usage_guide ? usage_guide.trim() : null,
      image_url || null,
      now,
      now,
    ]
  );

  const created = await db.queryOne(
    `SELECT p.*, f.name AS farm_name, f.province AS farm_province
     FROM products p JOIN farms f ON f.id = p.farm_id WHERE p.id = ?`,
    [result.insertId]
  );

  return res.status(201).json({
    success: true,
    message: 'Tạo sản phẩm nông sản thành công.',
    data: created,
  });
}

async function updateProduct(req, res) {
  const productId = Number(req.params.id);
  const existing = await db.queryOne(
    `SELECT p.*, f.owner_id FROM products p JOIN farms f ON f.id = p.farm_id WHERE p.id = ?`,
    [productId]
  );

  if (!existing) {
    throw notFound('Không tìm thấy sản phẩm.');
  }

  if (req.user.role !== 'ADMIN' && existing.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ được chỉnh sửa sản phẩm của nông trại mình.');
  }

  const {
    farm_id,
    name,
    variety,
    category,
    description,
    storage_guide,
    usage_guide,
    image_url,
  } = req.body;

  let nextFarmId = existing.farm_id;
  if (farm_id !== undefined && Number(farm_id) !== existing.farm_id) {
    const newFarm = await db.queryOne('SELECT id, owner_id FROM farms WHERE id = ?', [Number(farm_id)]);
    if (!newFarm) throw badRequest('Nông trại đích không tồn tại.');
    if (req.user.role !== 'ADMIN' && newFarm.owner_id !== req.user.id) {
      throw forbidden('Bạn không thể chuyển sản phẩm sang nông trại của người khác.');
    }
    nextFarmId = newFarm.id;
  }

  await db.execute(
    `UPDATE products
     SET farm_id = ?, name = ?, variety = ?, category = ?, description = ?,
         storage_guide = ?, usage_guide = ?, image_url = ?, updated_at = ?
     WHERE id = ?`,
    [
      nextFarmId,
      name !== undefined ? name.trim() : existing.name,
      variety !== undefined ? (variety ? variety.trim() : null) : existing.variety,
      category !== undefined ? category.trim() : existing.category,
      description !== undefined ? (description ? description.trim() : null) : existing.description,
      storage_guide !== undefined ? (storage_guide ? storage_guide.trim() : null) : existing.storage_guide,
      usage_guide !== undefined ? (usage_guide ? usage_guide.trim() : null) : existing.usage_guide,
      image_url !== undefined ? image_url : existing.image_url,
      nowSqlTimestamp(),
      productId,
    ]
  );

  const updated = await db.queryOne(
    `SELECT p.*, f.name AS farm_name, f.province AS farm_province
     FROM products p JOIN farms f ON f.id = p.farm_id WHERE p.id = ?`,
    [productId]
  );

  return res.json({
    success: true,
    message: 'Cập nhật sản phẩm thành công.',
    data: updated,
  });
}

async function deleteProduct(req, res) {
  const productId = Number(req.params.id);
  const existing = await db.queryOne(
    `SELECT p.id, f.owner_id FROM products p JOIN farms f ON f.id = p.farm_id WHERE p.id = ?`,
    [productId]
  );

  if (!existing) {
    throw notFound('Không tìm thấy sản phẩm.');
  }

  if (req.user.role !== 'ADMIN' && existing.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ được xóa sản phẩm của nông trại mình.');
  }

  const batchRef = await db.queryOne('SELECT id FROM batches WHERE product_id = ? LIMIT 1', [productId]);
  if (batchRef) {
    throw badRequest('Không thể xóa sản phẩm vì đã có lô hàng liên kết. Vui lòng xóa lô hàng trước.');
  }

  await db.execute('DELETE FROM products WHERE id = ?', [productId]);
  return res.json({
    success: true,
    message: 'Đã xóa sản phẩm thành công.',
    data: { id: productId, deleted: true },
  });
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
