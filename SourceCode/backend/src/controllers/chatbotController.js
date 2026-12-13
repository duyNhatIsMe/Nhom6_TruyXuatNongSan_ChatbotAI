const db = require('../config/database');
const env = require('../config/env');
const chatbotService = require('../services/chatbotService');
const { notFound, AppError } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/validators');
const { nowSqlTimestamp } = require('../utils/vietnamese');

async function getStatus(_req, res) {
  const enabled = await chatbotService.isChatbotEnabled();
  return res.json({
    success: true,
    enabled,
    provider: env.llm.provider,
    data: {
      enabled,
      provider: env.llm.provider,
    },
  });
}

async function ask(req, res) {
  const enabled = await chatbotService.isChatbotEnabled();
  if (!enabled) {
    throw new AppError(
      503,
      'CHATBOT_DISABLED',
      'Trợ lý AI hiện đang tạm ngưng bởi quản trị viên. Vui lòng thử lại sau hoặc liên hệ trực tiếp nhà sản xuất.'
    );
  }

  const { message, traceCode, trace_code, sessionId, session_id } = req.body;
  const result = await chatbotService.askChatbot({
    message,
    traceCode: traceCode || trace_code || null,
    sessionId: sessionId || session_id || 'guest',
  });

  return res.json({
    success: true,
    data: result,
  });
}

async function toggleChatbot(req, res) {
  const { enabled } = req.body;
  const nextVal = enabled ? 'true' : 'false';
  const now = nowSqlTimestamp();

  const existing = await db.queryOne(
    `SELECT setting_key FROM system_settings WHERE setting_key = 'chatbot_enabled'`
  );

  if (existing) {
    await db.execute(
      `UPDATE system_settings SET setting_value = ?, updated_by = ?, updated_at = ? WHERE setting_key = 'chatbot_enabled'`,
      [nextVal, req.user.id, now]
    );
  } else {
    await db.execute(
      `INSERT INTO system_settings (setting_key, setting_value, updated_by, updated_at) VALUES ('chatbot_enabled', ?, ?, ?)`,
      [nextVal, req.user.id, now]
    );
  }

  return res.json({
    success: true,
    message: enabled ? 'Đã bật Trợ lý Chatbot AI.' : 'Đã tạm tắt Trợ lý Chatbot AI.',
    data: {
      enabled: Boolean(enabled),
      provider: env.llm.provider,
    },
  });
}

async function listLogs(req, res) {
  const { page, pageSize, offset } = parsePagination(req.query);
  const { q, in_scope, trace_code } = req.query;

  const where = [];
  const params = [];

  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push('(LOWER(question) LIKE ? OR LOWER(answer) LIKE ? OR LOWER(COALESCE(trace_code, \'\')) LIKE ?)');
    params.push(like, like, like);
  }

  if (in_scope === 'true' || in_scope === '1') {
    where.push('in_scope = 1');
  } else if (in_scope === 'false' || in_scope === '0') {
    where.push('in_scope = 0');
  }

  if (trace_code && String(trace_code).trim()) {
    where.push('UPPER(trace_code) = UPPER(?)');
    params.push(String(trace_code).trim());
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const countRow = await db.queryOne(
    `SELECT COUNT(*) AS total FROM chatbot_logs ${whereSql}`,
    params
  );

  const statsRow = await db.queryOne(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN in_scope = 1 THEN 1 ELSE 0 END) AS in_scope_count,
            AVG(response_time_ms) AS avg_response_ms
     FROM chatbot_logs`
  );

  const rows = await db.query(
    `SELECT * FROM chatbot_logs
     ${whereSql}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  const parsed = rows.map((r) => {
    let sources = [];
    try {
      sources = JSON.parse(r.sources_json || '[]');
    } catch {
      sources = [];
    }
    return {
      ...r,
      in_scope: Boolean(r.in_scope),
      sources,
    };
  });

  return res.json({
    success: true,
    data: parsed,
    stats: {
      total: Number(statsRow?.total || 0),
      in_scope_count: Number(statsRow?.in_scope_count || 0),
      avg_response_ms: Math.round(Number(statsRow?.avg_response_ms || 0)),
    },
    pagination: buildPaginationMeta(page, pageSize, Number(countRow?.total || 0)),
  });
}

async function listKnowledge(req, res) {
  const { q, category } = req.query;
  const where = [];
  const params = [];

  if (category && String(category).trim()) {
    where.push('category = ?');
    params.push(String(category).trim());
  }

  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push('(LOWER(title) LIKE ? OR LOWER(COALESCE(keywords, \'\')) LIKE ? OR LOWER(content) LIKE ?)');
    params.push(like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT * FROM chatbot_knowledge ${whereSql} ORDER BY id DESC`,
    params
  );

  return res.json({
    success: true,
    data: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })),
  });
}

async function createKnowledge(req, res) {
  const { category, title, keywords, content, is_active } = req.body;
  const now = nowSqlTimestamp();

  const result = await db.execute(
    `INSERT INTO chatbot_knowledge (category, title, keywords, content, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      category ? category.trim() : 'chung',
      title.trim(),
      keywords ? keywords.trim() : '',
      content.trim(),
      is_active !== undefined ? (is_active ? 1 : 0) : 1,
      now,
      now,
    ]
  );

  const created = await db.queryOne('SELECT * FROM chatbot_knowledge WHERE id = ?', [result.insertId]);
  return res.status(201).json({
    success: true,
    message: 'Thêm bài tri thức Chatbot thành công.',
    data: { ...created, is_active: Boolean(created.is_active) },
  });
}

async function updateKnowledge(req, res) {
  const id = Number(req.params.id);
  const existing = await db.queryOne('SELECT * FROM chatbot_knowledge WHERE id = ?', [id]);
  if (!existing) {
    throw notFound('Không tìm thấy bài tri thức Chatbot.');
  }

  const { category, title, keywords, content, is_active } = req.body;
  await db.execute(
    `UPDATE chatbot_knowledge
     SET category = ?, title = ?, keywords = ?, content = ?, is_active = ?, updated_at = ?
     WHERE id = ?`,
    [
      category !== undefined ? category.trim() : existing.category,
      title !== undefined ? title.trim() : existing.title,
      keywords !== undefined ? keywords.trim() : existing.keywords,
      content !== undefined ? content.trim() : existing.content,
      is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
      nowSqlTimestamp(),
      id,
    ]
  );

  const updated = await db.queryOne('SELECT * FROM chatbot_knowledge WHERE id = ?', [id]);
  return res.json({
    success: true,
    message: 'Cập nhật bài tri thức Chatbot thành công.',
    data: { ...updated, is_active: Boolean(updated.is_active) },
  });
}

async function deleteKnowledge(req, res) {
  const id = Number(req.params.id);
  const existing = await db.queryOne('SELECT id FROM chatbot_knowledge WHERE id = ?', [id]);
  if (!existing) {
    throw notFound('Không tìm thấy bài tri thức Chatbot.');
  }

  await db.execute('DELETE FROM chatbot_knowledge WHERE id = ?', [id]);
  return res.json({
    success: true,
    message: 'Đã xóa bài tri thức Chatbot.',
    data: { id, deleted: true },
  });
}

module.exports = {
  getStatus,
  ask,
  toggleChatbot,
  listLogs,
  listKnowledge,
  createKnowledge,
  updateKnowledge,
  deleteKnowledge,
};
