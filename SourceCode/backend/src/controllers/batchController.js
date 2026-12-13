const db = require('../config/database');
const { forbidden, notFound, badRequest } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/validators');
const { generateTraceCode, signQrToken } = require('../utils/traceCode');
const { nowSqlTimestamp, BATCH_STATUS_LABELS } = require('../utils/vietnamese');
const qrService = require('../services/qrService');

async function generateUniqueTraceCode(productName) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = generateTraceCode(productName);
    const exists = await db.queryOne('SELECT id FROM batches WHERE trace_code = ?', [candidate]);
    if (!exists) return candidate;
  }
  return `${generateTraceCode(productName)}${Date.now().toString(36).slice(-2).toUpperCase()}`;
}

async function fetchBatchDetail(batchId) {
  return db.queryOne(
    `SELECT b.*, p.name AS product_name, p.variety AS product_variety, p.category AS product_category,
            p.image_url AS product_image, f.name AS farm_name, f.province AS farm_province,
            f.certification AS farm_certification, f.owner_id,
            (SELECT COUNT(*) FROM production_logs pl WHERE pl.batch_id = b.id) AS log_count,
            (SELECT COUNT(*) FROM production_logs pl WHERE pl.batch_id = b.id AND pl.is_locked = 1) AS locked_log_count
     FROM batches b
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     WHERE b.id = ?`,
    [batchId]
  );
}

async function listBatches(req, res) {
  const { page, pageSize, offset } = parsePagination(req.query);
  const { q, status, product_id, farm_id } = req.query;

  const where = [];
  const params = [];

  if (req.user.role === 'PRODUCER') {
    where.push('f.owner_id = ?');
    params.push(req.user.id);
  }

  if (status && String(status).trim()) {
    where.push('b.status = ?');
    params.push(String(status).trim());
  }

  if (product_id) {
    where.push('b.product_id = ?');
    params.push(Number(product_id));
  }

  if (farm_id) {
    where.push('b.farm_id = ?');
    params.push(Number(farm_id));
  }

  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push(
      `(LOWER(b.trace_code) LIKE ? OR LOWER(COALESCE(b.batch_number, '')) LIKE ? OR LOWER(p.name) LIKE ? OR LOWER(f.name) LIKE ?)`
    );
    params.push(like, like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const countRow = await db.queryOne(
    `SELECT COUNT(*) AS total
     FROM batches b
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     ${whereSql}`,
    params
  );

  const rows = await db.query(
    `SELECT b.*, p.name AS product_name, p.category AS product_category, p.image_url AS product_image,
            f.name AS farm_name, f.province AS farm_province, f.owner_id,
            (SELECT COUNT(*) FROM production_logs pl WHERE pl.batch_id = b.id) AS log_count,
            (SELECT COUNT(*) FROM production_logs pl WHERE pl.batch_id = b.id AND pl.is_locked = 1) AS locked_log_count
     FROM batches b
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     ${whereSql}
     ORDER BY b.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  const enriched = rows.map((row) => ({
    ...row,
    status_label: BATCH_STATUS_LABELS[row.status] || row.status,
    qr_token: signQrToken(row.trace_code),
    trace_url: qrService.buildTraceUrl(row.trace_code),
  }));

  return res.json({
    success: true,
    data: enriched,
    pagination: buildPaginationMeta(page, pageSize, Number(countRow?.total || 0)),
  });
}

async function getBatchById(req, res) {
  const batchId = Number(req.params.id);
  const batch = await fetchBatchDetail(batchId);
  if (!batch) {
    throw notFound('Không tìm thấy lô hàng.');
  }

  if (req.user.role === 'PRODUCER' && batch.owner_id !== req.user.id) {
    throw forbidden('Bạn không có quyền truy cập lô hàng của đơn vị khác.');
  }

  return res.json({
    success: true,
    data: {
      ...batch,
      status_label: BATCH_STATUS_LABELS[batch.status] || batch.status,
      qr_token: signQrToken(batch.trace_code),
      trace_url: qrService.buildTraceUrl(batch.trace_code),
    },
  });
}

async function createBatch(req, res) {
  const {
    product_id,
    farm_id,
    batch_number,
    harvest_date,
    expiry_date,
    quantity,
    unit,
    status,
    notes,
  } = req.body;

  const product = await db.queryOne(
    `SELECT p.*, f.owner_id, f.id AS real_farm_id
     FROM products p JOIN farms f ON f.id = p.farm_id WHERE p.id = ?`,
    [Number(product_id)]
  );

  if (!product) {
    throw badRequest('Sản phẩm không tồn tại.');
  }

  if (req.user.role !== 'ADMIN' && product.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ được tạo lô hàng cho sản phẩm thuộc nông trại của mình.');
  }

  const targetFarmId = farm_id ? Number(farm_id) : product.real_farm_id;
  if (targetFarmId !== product.real_farm_id) {
    const targetFarm = await db.queryOne('SELECT id, owner_id FROM farms WHERE id = ?', [targetFarmId]);
    if (!targetFarm) throw badRequest('Nông trại không tồn tại.');
    if (req.user.role !== 'ADMIN' && targetFarm.owner_id !== req.user.id) {
      throw forbidden('Nông trại không thuộc quyền quản lý của bạn.');
    }
  }

  const traceCode = await generateUniqueTraceCode(product.name);
  const autoBatchNumber =
    batch_number && batch_number.trim()
      ? batch_number.trim()
      : `LO-${new Date().getFullYear()}-${traceCode.slice(-4)}`;

  const now = nowSqlTimestamp();
  const result = await db.execute(
    `INSERT INTO batches (product_id, farm_id, trace_code, batch_number, harvest_date, expiry_date, quantity, unit, status, notes, qr_scan_count, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    [
      product.id,
      targetFarmId,
      traceCode,
      autoBatchNumber,
      harvest_date || null,
      expiry_date || null,
      quantity ?? 0,
      unit ? unit.trim() : 'kg',
      status || 'dang_canh_tac',
      notes ? notes.trim() : null,
      req.user.id,
      now,
      now,
    ]
  );

  const created = await fetchBatchDetail(result.insertId);
  return res.status(201).json({
    success: true,
    message: 'Tạo lô hàng và mã truy xuất QR thành công.',
    data: {
      ...created,
      status_label: BATCH_STATUS_LABELS[created.status] || created.status,
      qr_token: signQrToken(created.trace_code),
      trace_url: qrService.buildTraceUrl(created.trace_code),
    },
  });
}

async function updateBatch(req, res) {
  const batchId = Number(req.params.id);
  const existing = await fetchBatchDetail(batchId);
  if (!existing) {
    throw notFound('Không tìm thấy lô hàng.');
  }

  if (req.user.role !== 'ADMIN' && existing.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ được chỉnh sửa lô hàng thuộc nông trại của mình.');
  }

  const {
    product_id,
    batch_number,
    harvest_date,
    expiry_date,
    quantity,
    unit,
    status,
    notes,
  } = req.body;

  let nextProductId = existing.product_id;
  let nextFarmId = existing.farm_id;

  if (product_id !== undefined && Number(product_id) !== existing.product_id) {
    const newProduct = await db.queryOne(
      `SELECT p.id, p.farm_id, f.owner_id FROM products p JOIN farms f ON f.id = p.farm_id WHERE p.id = ?`,
      [Number(product_id)]
    );
    if (!newProduct) throw badRequest('Sản phẩm mới không tồn tại.');
    if (req.user.role !== 'ADMIN' && newProduct.owner_id !== req.user.id) {
      throw forbidden('Bạn không có quyền gán sản phẩm của đơn vị khác.');
    }
    nextProductId = newProduct.id;
    nextFarmId = newProduct.farm_id;
  }

  await db.execute(
    `UPDATE batches
     SET product_id = ?, farm_id = ?, batch_number = ?, harvest_date = ?, expiry_date = ?,
         quantity = ?, unit = ?, status = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      nextProductId,
      nextFarmId,
      batch_number !== undefined ? batch_number.trim() : existing.batch_number,
      harvest_date !== undefined ? harvest_date : existing.harvest_date,
      expiry_date !== undefined ? expiry_date : existing.expiry_date,
      quantity !== undefined && quantity !== null ? quantity : existing.quantity,
      unit !== undefined ? unit.trim() : existing.unit,
      status !== undefined ? status : existing.status,
      notes !== undefined ? (notes ? notes.trim() : null) : existing.notes,
      nowSqlTimestamp(),
      batchId,
    ]
  );

  const updated = await fetchBatchDetail(batchId);
  return res.json({
    success: true,
    message: 'Cập nhật lô hàng thành công.',
    data: {
      ...updated,
      status_label: BATCH_STATUS_LABELS[updated.status] || updated.status,
      qr_token: signQrToken(updated.trace_code),
      trace_url: qrService.buildTraceUrl(updated.trace_code),
    },
  });
}

async function deleteBatch(req, res) {
  const batchId = Number(req.params.id);
  const existing = await fetchBatchDetail(batchId);
  if (!existing) {
    throw notFound('Không tìm thấy lô hàng.');
  }

  if (req.user.role !== 'ADMIN' && existing.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ được xóa lô hàng thuộc nông trại của mình.');
  }

  if (req.user.role === 'PRODUCER' && Number(existing.locked_log_count || 0) > 0) {
    throw forbidden(
      'Lô hàng này đã có nhật ký sản xuất được chốt. Nhà sản xuất không thể tự xóa lô hàng đã chốt nhật ký.'
    );
  }

  // Clean up dependent records safely
  await db.execute(
    `DELETE FROM log_edit_history WHERE production_log_id IN (SELECT id FROM production_logs WHERE batch_id = ?)`,
    [batchId]
  );
  await db.execute('DELETE FROM production_logs WHERE batch_id = ?', [batchId]);
  await db.execute('DELETE FROM qr_scans WHERE batch_id = ?', [batchId]);
  await db.execute('DELETE FROM batch_reports WHERE batch_id = ?', [batchId]);
  await db.execute('UPDATE chatbot_logs SET batch_id = NULL WHERE batch_id = ?', [batchId]);
  await db.execute('DELETE FROM batches WHERE id = ?', [batchId]);

  return res.json({
    success: true,
    message: 'Đã xóa lô hàng thành công.',
    data: { id: batchId, deleted: true },
  });
}

async function getBatchQrPng(req, res) {
  const batchId = Number(req.params.id);
  const batch = await fetchBatchDetail(batchId);
  if (!batch) {
    throw notFound('Không tìm thấy lô hàng để tạo mã QR.');
  }

  if (req.user && req.user.role === 'PRODUCER' && batch.owner_id !== req.user.id) {
    throw forbidden('Bạn không có quyền tải mã QR của lô hàng đơn vị khác.');
  }

  const buffer = await qrService.generateQrPngBuffer(batch.trace_code);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `inline; filename="QR-${batch.trace_code}.png"`);
  res.setHeader('Cache-Control', 'no-store');
  return res.send(buffer);
}

async function getBatchQrPdf(req, res) {
  const batchId = Number(req.params.id);
  const batch = await fetchBatchDetail(batchId);
  if (!batch) {
    throw notFound('Không tìm thấy lô hàng để xuất tem PDF.');
  }

  if (req.user && req.user.role === 'PRODUCER' && batch.owner_id !== req.user.id) {
    throw forbidden('Bạn không có quyền xuất tem PDF của lô hàng đơn vị khác.');
  }

  const pdfBuffer = await qrService.generateBatchLabelPdfBuffer(batch);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Tem-QR-${batch.trace_code}.pdf"`);
  return res.send(pdfBuffer);
}

module.exports = {
  listBatches,
  getBatchById,
  createBatch,
  updateBatch,
  deleteBatch,
  getBatchQrPng,
  getBatchQrPdf,
};
