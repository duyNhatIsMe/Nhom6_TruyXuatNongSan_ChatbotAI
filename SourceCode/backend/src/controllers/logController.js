const db = require('../config/database');
const { forbidden, notFound, badRequest, validationError } = require('../utils/errors');
const { nowSqlTimestamp, STAGE_LABELS } = require('../utils/vietnamese');

async function getBatchWithOwner(batchId) {
  return db.queryOne(
    `SELECT b.id, b.trace_code, f.owner_id
     FROM batches b
     JOIN farms f ON f.id = b.farm_id
     WHERE b.id = ?`,
    [batchId]
  );
}

async function getLogWithOwner(logId) {
  return db.queryOne(
    `SELECT pl.*, f.owner_id, b.trace_code
     FROM production_logs pl
     JOIN batches b ON b.id = pl.batch_id
     JOIN farms f ON f.id = b.farm_id
     WHERE pl.id = ?`,
    [logId]
  );
}

function serializeLogSnapshot(log) {
  return {
    stage: log.stage,
    title: log.title,
    content: log.content,
    logged_at: log.logged_at,
    location: log.location,
    image_url: log.image_url,
  };
}

async function listBatchLogs(req, res) {
  const batchId = Number(req.params.batchId);
  const batch = await getBatchWithOwner(batchId);
  if (!batch) {
    throw notFound('Không tìm thấy lô hàng.');
  }

  if (req.user && req.user.role === 'PRODUCER' && batch.owner_id !== req.user.id) {
    throw forbidden('Bạn không có quyền xem nhật ký quản trị của lô hàng đơn vị khác.');
  }

  const rows = await db.query(
    `SELECT pl.*,
            cu.full_name AS creator_name,
            uu.full_name AS updater_name,
            (SELECT COUNT(*) FROM log_edit_history h WHERE h.production_log_id = pl.id) AS edit_count
     FROM production_logs pl
     LEFT JOIN users cu ON cu.id = pl.created_by
     LEFT JOIN users uu ON uu.id = pl.updated_by
     WHERE pl.batch_id = ?
     ORDER BY pl.logged_at ASC, pl.id ASC`,
    [batchId]
  );

  const enriched = rows.map((r) => ({
    ...r,
    is_locked: Boolean(r.is_locked),
    stage_label: STAGE_LABELS[r.stage] || r.stage,
    edit_count: Number(r.edit_count || 0),
  }));

  return res.json({
    success: true,
    data: enriched,
  });
}

async function createBatchLog(req, res) {
  const batchId = Number(req.params.batchId);
  const batch = await getBatchWithOwner(batchId);
  if (!batch) {
    throw notFound('Không tìm thấy lô hàng.');
  }

  if (req.user.role !== 'ADMIN' && batch.owner_id !== req.user.id) {
    throw forbidden('Bạn chỉ được thêm nhật ký cho lô hàng của nông trại mình.');
  }

  const { stage, title, content, logged_at, location, image_url } = req.body;
  const now = nowSqlTimestamp();

  const result = await db.execute(
    `INSERT INTO production_logs (batch_id, stage, title, content, logged_at, location, image_url, is_locked, locked_at, created_by, updated_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?)`,
    [
      batchId,
      stage,
      title.trim(),
      content.trim(),
      logged_at || now,
      location ? location.trim() : null,
      image_url || null,
      req.user.id,
      req.user.id,
      now,
      now,
    ]
  );

  const created = await db.queryOne('SELECT * FROM production_logs WHERE id = ?', [result.insertId]);
  return res.status(201).json({
    success: true,
    message: 'Thêm nhật ký sản xuất thành công.',
    data: {
      ...created,
      is_locked: Boolean(created.is_locked),
      stage_label: STAGE_LABELS[created.stage] || created.stage,
      edit_count: 0,
    },
  });
}

async function updateLog(req, res) {
  const logId = Number(req.params.id);
  const existing = await getLogWithOwner(logId);
  if (!existing) {
    throw notFound('Không tìm thấy bản ghi nhật ký sản xuất.');
  }

  const isLocked = Boolean(existing.is_locked);

  if (req.user.role !== 'ADMIN') {
    if (existing.owner_id !== req.user.id) {
      throw forbidden('Bạn không có quyền chỉnh sửa nhật ký của đơn vị khác.');
    }
    if (isLocked) {
      throw forbidden(
        'Nhật ký này đã được chốt. Nhà sản xuất không được phép sửa nhật ký đã chốt; vui lòng liên hệ Quản trị viên nếu cần hiệu chỉnh kèm lý do.',
        'LOG_LOCKED'
      );
    }
  }

  const { stage, title, content, logged_at, location, image_url, edit_reason } = req.body;

  // Locked log edited by ADMIN MUST include edit_reason and create audit record
  if (isLocked && req.user.role === 'ADMIN') {
    if (!edit_reason || String(edit_reason).trim().length < 5) {
      throw validationError(
        'Nhật ký đã chốt: Quản trị viên bắt buộc nhập lý do chỉnh sửa (tối thiểu 5 ký tự).',
        { fieldErrors: { edit_reason: ['Bắt buộc nhập lý do chỉnh sửa (tối thiểu 5 ký tự).'] } }
      );
    }
  }

  const oldSnapshot = serializeLogSnapshot(existing);
  const nextData = {
    stage: stage !== undefined ? stage : existing.stage,
    title: title !== undefined ? title.trim() : existing.title,
    content: content !== undefined ? content.trim() : existing.content,
    logged_at: logged_at !== undefined ? logged_at : existing.logged_at,
    location: location !== undefined ? (location ? location.trim() : null) : existing.location,
    image_url: image_url !== undefined ? image_url : existing.image_url,
  };

  const now = nowSqlTimestamp();

  await db.execute(
    `UPDATE production_logs
     SET stage = ?, title = ?, content = ?, logged_at = ?, location = ?, image_url = ?, updated_by = ?, updated_at = ?
     WHERE id = ?`,
    [
      nextData.stage,
      nextData.title,
      nextData.content,
      nextData.logged_at,
      nextData.location,
      nextData.image_url,
      req.user.id,
      now,
      logId,
    ]
  );

  let auditRecord = null;
  if (isLocked && req.user.role === 'ADMIN') {
    const auditRes = await db.execute(
      `INSERT INTO log_edit_history (production_log_id, edited_by, edit_reason, old_data_json, new_data_json, edited_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        logId,
        req.user.id,
        String(edit_reason).trim(),
        JSON.stringify(oldSnapshot),
        JSON.stringify(nextData),
        now,
      ]
    );
    auditRecord = await db.queryOne('SELECT * FROM log_edit_history WHERE id = ?', [auditRes.insertId]);
  }

  const updated = await db.queryOne(
    `SELECT pl.*,
            (SELECT COUNT(*) FROM log_edit_history h WHERE h.production_log_id = pl.id) AS edit_count
     FROM production_logs pl WHERE pl.id = ?`,
    [logId]
  );

  return res.json({
    success: true,
    message: isLocked
      ? 'Quản trị viên đã cập nhật nhật ký đã chốt và lưu lịch sử chỉnh sửa.'
      : 'Cập nhật nhật ký sản xuất thành công.',
    data: {
      ...updated,
      is_locked: Boolean(updated.is_locked),
      stage_label: STAGE_LABELS[updated.stage] || updated.stage,
      edit_count: Number(updated.edit_count || 0),
      ...(auditRecord ? { latest_audit: auditRecord } : {}),
    },
  });
}

async function lockLog(req, res) {
  const logId = Number(req.params.id);
  const existing = await getLogWithOwner(logId);
  if (!existing) {
    throw notFound('Không tìm thấy bản ghi nhật ký sản xuất.');
  }

  if (req.user.role !== 'ADMIN' && existing.owner_id !== req.user.id) {
    throw forbidden('Bạn không có quyền chốt nhật ký của đơn vị khác.');
  }

  if (existing.is_locked) {
    return res.json({
      success: true,
      message: 'Nhật ký này đã được chốt trước đó.',
      data: {
        ...existing,
        is_locked: true,
        stage_label: STAGE_LABELS[existing.stage] || existing.stage,
      },
    });
  }

  const now = nowSqlTimestamp();
  await db.execute(
    `UPDATE production_logs SET is_locked = 1, locked_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`,
    [now, req.user.id, now, logId]
  );

  const updated = await db.queryOne('SELECT * FROM production_logs WHERE id = ?', [logId]);
  return res.json({
    success: true,
    message: 'Đã chốt nhật ký sản xuất thành công. Từ thời điểm này chỉ Quản trị viên mới được phép hiệu chỉnh kèm lý do.',
    data: {
      ...updated,
      is_locked: Boolean(updated.is_locked),
      stage_label: STAGE_LABELS[updated.stage] || updated.stage,
    },
  });
}

async function deleteLog(req, res) {
  const logId = Number(req.params.id);
  const existing = await getLogWithOwner(logId);
  if (!existing) {
    throw notFound('Không tìm thấy bản ghi nhật ký sản xuất.');
  }

  if (req.user.role !== 'ADMIN') {
    if (existing.owner_id !== req.user.id) {
      throw forbidden('Bạn không có quyền xóa nhật ký của đơn vị khác.');
    }
    if (existing.is_locked) {
      throw forbidden('Không thể xóa nhật ký đã chốt.', 'LOG_LOCKED');
    }
  } else if (existing.is_locked) {
    throw badRequest(
      'Nhật ký đã chốt không nên bị xóa để đảm bảo minh bạch truy xuất. Vui lòng dùng tính năng chỉnh sửa kèm lý do.'
    );
  }

  await db.execute('DELETE FROM log_edit_history WHERE production_log_id = ?', [logId]);
  await db.execute('DELETE FROM production_logs WHERE id = ?', [logId]);

  return res.json({
    success: true,
    message: 'Đã xóa bản ghi nhật ký sản xuất.',
    data: { id: logId, deleted: true },
  });
}

async function getLogHistory(req, res) {
  const logId = Number(req.params.id);
  const existing = await db.queryOne('SELECT id, batch_id, title, stage, is_locked FROM production_logs WHERE id = ?', [
    logId,
  ]);
  if (!existing) {
    throw notFound('Không tìm thấy bản ghi nhật ký sản xuất.');
  }

  const rows = await db.query(
    `SELECT h.id, h.production_log_id, h.edited_by, u.full_name AS editor_name, r.code AS editor_role,
            h.edit_reason, h.old_data_json, h.new_data_json, h.edited_at
     FROM log_edit_history h
     JOIN users u ON u.id = h.edited_by
     JOIN roles r ON r.id = u.role_id
     WHERE h.production_log_id = ?
     ORDER BY h.edited_at DESC, h.id DESC`,
    [logId]
  );

  const parsed = rows.map((row) => {
    let oldData = null;
    let newData = null;
    try {
      oldData = JSON.parse(row.old_data_json);
    } catch {
      oldData = row.old_data_json;
    }
    try {
      newData = JSON.parse(row.new_data_json);
    } catch {
      newData = row.new_data_json;
    }
    return {
      id: row.id,
      production_log_id: row.production_log_id,
      edited_by: row.edited_by,
      editor_name: row.editor_name,
      editor_role: row.editor_role,
      edit_reason: row.edit_reason,
      old_data: oldData,
      new_data: newData,
      old_data_json: row.old_data_json,
      new_data_json: row.new_data_json,
      edited_at: row.edited_at,
    };
  });

  return res.json({
    success: true,
    data: parsed,
  });
}

module.exports = {
  listBatchLogs,
  createBatchLog,
  updateLog,
  lockLog,
  deleteLog,
  getLogHistory,
};
