const db = require('../config/database');
const { forbidden, notFound } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/validators');
const { nowSqlTimestamp, REPORT_STATUS_LABELS } = require('../utils/vietnamese');

async function listReports(req, res) {
  const { page, pageSize, offset } = parsePagination(req.query);
  const { status, batch_id } = req.query;

  const where = [];
  const params = [];

  if (req.user.role === 'PRODUCER') {
    where.push('f.owner_id = ?');
    params.push(req.user.id);
  } else if (req.user.role === 'CONSUMER') {
    where.push('br.user_id = ?');
    params.push(req.user.id);
  }

  if (status && String(status).trim()) {
    where.push('br.status = ?');
    params.push(String(status).trim());
  }

  if (batch_id) {
    where.push('br.batch_id = ?');
    params.push(Number(batch_id));
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const countRow = await db.queryOne(
    `SELECT COUNT(*) AS total
     FROM batch_reports br
     JOIN batches b ON b.id = br.batch_id
     JOIN farms f ON f.id = b.farm_id
     ${whereSql}`,
    params
  );

  const rows = await db.query(
    `SELECT br.*, b.trace_code, b.batch_number, p.name AS product_name,
            f.name AS farm_name, f.owner_id,
            ru.full_name AS resolver_name
     FROM batch_reports br
     JOIN batches b ON b.id = br.batch_id
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     LEFT JOIN users ru ON ru.id = br.resolved_by
     ${whereSql}
     ORDER BY br.created_at DESC, br.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return res.json({
    success: true,
    data: rows.map((r) => ({
      ...r,
      status_label: REPORT_STATUS_LABELS[r.status] || r.status,
    })),
    pagination: buildPaginationMeta(page, pageSize, Number(countRow?.total || 0)),
  });
}

async function updateReport(req, res) {
  const reportId = Number(req.params.id);
  const existing = await db.queryOne(
    `SELECT br.*, f.owner_id
     FROM batch_reports br
     JOIN batches b ON b.id = br.batch_id
     JOIN farms f ON f.id = b.farm_id
     WHERE br.id = ?`,
    [reportId]
  );

  if (!existing) {
    throw notFound('Không tìm thấy báo cáo nghi vấn.');
  }

  if (req.user.role === 'PRODUCER' && existing.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ được xử lý báo cáo nghi vấn thuộc lô hàng của nông trại mình.');
  }

  const { status, resolution_note } = req.body;
  const nextStatus = status !== undefined ? status : existing.status;
  const nextNote =
    resolution_note !== undefined
      ? resolution_note
        ? resolution_note.trim()
        : null
      : existing.resolution_note;

  await db.execute(
    `UPDATE batch_reports
     SET status = ?, resolution_note = ?, resolved_by = ?, updated_at = ?
     WHERE id = ?`,
    [nextStatus, nextNote, req.user.id, nowSqlTimestamp(), reportId]
  );

  const updated = await db.queryOne(
    `SELECT br.*, b.trace_code, p.name AS product_name, f.name AS farm_name,
            ru.full_name AS resolver_name
     FROM batch_reports br
     JOIN batches b ON b.id = br.batch_id
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     LEFT JOIN users ru ON ru.id = br.resolved_by
     WHERE br.id = ?`,
    [reportId]
  );

  return res.json({
    success: true,
    message: 'Đã cập nhật trạng thái xử lý báo cáo nghi vấn.',
    data: {
      ...updated,
      status_label: REPORT_STATUS_LABELS[updated.status] || updated.status,
    },
  });
}

module.exports = {
  listReports,
  updateReport,
};
