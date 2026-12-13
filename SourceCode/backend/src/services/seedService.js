const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const db = require('../config/database');

const SCHEMA_TABLES_ORDER = [
  'chatbot_logs',
  'chatbot_knowledge',
  'batch_reports',
  'qr_scans',
  'log_edit_history',
  'production_logs',
  'batches',
  'products',
  'farms',
  'system_settings',
  'users',
  'roles',
];

async function applySchema() {
  const client = db.getClient();
  const schemaFile =
    client === 'mysql' ? 'schema_mysql.sql' : 'schema_sqlite.sql';
  const schemaPath = path.join(env.paths.databaseDir, schemaFile);

  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Không tìm thấy file schema CSDL tại: ${schemaPath}`);
  }

  let sql = fs.readFileSync(schemaPath, 'utf8');

  if (client === 'mysql') {
    // Strip CREATE DATABASE / USE statements so it runs cleanly on active connection
    sql = sql
      .replace(/CREATE\s+DATABASE[\s\S]*?;/gi, '')
      .replace(/USE\s+`?[\w-]+`?\s*;/gi, '');
  }

  await db.execScript(sql);
}

async function isDatabaseSeeded() {
  try {
    const row = await db.queryOne('SELECT COUNT(*) AS cnt FROM users');
    return Number(row?.cnt || 0) > 0;
  } catch {
    return false;
  }
}

async function clearAllData() {
  const client = db.getClient();
  if (client === 'mysql') {
    await db.execute('SET FOREIGN_KEY_CHECKS = 0');
  } else {
    await db.execScript('PRAGMA foreign_keys = OFF;');
  }

  for (const table of SCHEMA_TABLES_ORDER) {
    try {
      await db.execute(`DELETE FROM ${table}`);
      if (client === 'sqlite') {
        await db.execute(`DELETE FROM sqlite_sequence WHERE name = ?`, [table]).catch(() => {});
      } else {
        await db.execute(`ALTER TABLE ${table} AUTO_INCREMENT = 1`).catch(() => {});
      }
    } catch {
      // Ignore if table doesn't exist yet
    }
  }

  if (client === 'mysql') {
    await db.execute('SET FOREIGN_KEY_CHECKS = 1');
  } else {
    await db.execScript('PRAGMA foreign_keys = ON;');
  }
}

function toJsonString(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') return val;
  return JSON.stringify(val);
}

async function seedFromFile({ reset = false, force = false } = {}) {
  await applySchema();

  const alreadySeeded = await isDatabaseSeeded();
  if (alreadySeeded && !reset && !force) {
    return { skipped: true, reason: 'CSDL đã có dữ liệu.' };
  }

  const seedPath = path.join(env.paths.databaseDir, 'seed_data.json');
  if (!fs.existsSync(seedPath)) {
    throw new Error(`Không tìm thấy file dữ liệu mẫu tại: ${seedPath}`);
  }

  const raw = fs.readFileSync(seedPath, 'utf8');
  const data = JSON.parse(raw);

  if (reset || alreadySeeded) {
    await clearAllData();
  }

  // 1. Roles
  const roleMapByCode = new Map();
  const roles = data.roles || [
    { id: 1, code: 'ADMIN', name: 'Quản trị viên', description: 'Quản trị toàn hệ thống' },
    { id: 2, code: 'PRODUCER', name: 'Nhà sản xuất / HTX', description: 'Quản lý nông trại, sản phẩm, lô hàng và nhật ký sản xuất' },
    { id: 3, code: 'CONSUMER', name: 'Người tiêu dùng', description: 'Tra cứu nguồn gốc và gửi phản hồi/báo cáo nghi vấn' },
  ];

  for (const r of roles) {
    if (r.id) {
      await db.execute(
        `INSERT INTO roles (id, code, name, description) VALUES (?, ?, ?, ?)`,
        [r.id, r.code, r.name, r.description || null]
      );
      roleMapByCode.set(r.code, r.id);
    } else {
      const res = await db.execute(
        `INSERT INTO roles (code, name, description) VALUES (?, ?, ?)`,
        [r.code, r.name, r.description || null]
      );
      roleMapByCode.set(r.code, res.insertId);
    }
  }

  // 2. Users (hash plain password securely with bcryptjs)
  const hashCache = new Map();
  const getPasswordHash = async (u) => {
    if (u.password_hash && String(u.password_hash).startsWith('$2')) {
      return u.password_hash;
    }
    const plain = u.password_plain || u.password || u.plain_password || 'Demo@123';
    if (hashCache.has(plain)) return hashCache.get(plain);
    const hashed = await bcrypt.hash(plain, 10);
    hashCache.set(plain, hashed);
    return hashed;
  };

  for (const u of data.users || []) {
    const roleId = u.role_id || roleMapByCode.get(u.role_code || u.role) || 3;
    const passwordHash = await getPasswordHash(u);
    await db.execute(
      `INSERT INTO users (id, role_id, full_name, email, password_hash, phone, organization, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        u.id || null,
        roleId,
        u.full_name,
        u.email.toLowerCase(),
        passwordHash,
        u.phone || null,
        u.organization || null,
        u.is_active !== undefined ? (u.is_active ? 1 : 0) : 1,
        u.created_at || null,
        u.updated_at || null,
      ]
    );
  }

  // 3. Farms
  for (const f of data.farms || []) {
    await db.execute(
      `INSERT INTO farms (id, owner_id, name, address, province, area_hectares, certification, phone, description, image_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        f.id || null,
        f.owner_id,
        f.name,
        f.address,
        f.province,
        f.area_hectares ?? 0,
        f.certification || null,
        f.phone || null,
        f.description || null,
        f.image_url || null,
        f.created_at || null,
        f.updated_at || null,
      ]
    );
  }

  // 4. Products
  for (const p of data.products || []) {
    await db.execute(
      `INSERT INTO products (id, farm_id, name, variety, category, description, storage_guide, usage_guide, image_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        p.id || null,
        p.farm_id,
        p.name,
        p.variety || null,
        p.category || 'Nông sản',
        p.description || null,
        p.storage_guide || null,
        p.usage_guide || null,
        p.image_url || null,
        p.created_at || null,
        p.updated_at || null,
      ]
    );
  }

  // 5. Batches
  for (const b of data.batches || []) {
    await db.execute(
      `INSERT INTO batches (id, product_id, farm_id, trace_code, batch_number, harvest_date, expiry_date, quantity, unit, status, notes, qr_scan_count, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        b.id || null,
        b.product_id,
        b.farm_id,
        b.trace_code,
        b.batch_number || b.trace_code,
        b.harvest_date || null,
        b.expiry_date || null,
        b.quantity ?? 0,
        b.unit || 'kg',
        b.status || 'dang_canh_tac',
        b.notes || null,
        b.qr_scan_count ?? 0,
        b.created_by || 1,
        b.created_at || null,
        b.updated_at || null,
      ]
    );
  }

  // 6. Production logs
  for (const l of data.production_logs || []) {
    await db.execute(
      `INSERT INTO production_logs (id, batch_id, stage, title, content, logged_at, location, image_url, is_locked, locked_at, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        l.id || null,
        l.batch_id,
        l.stage,
        l.title,
        l.content,
        l.logged_at,
        l.location || null,
        l.image_url || null,
        l.is_locked ? 1 : 0,
        l.locked_at || null,
        l.created_by || null,
        l.updated_by || null,
        l.created_at || null,
        l.updated_at || null,
      ]
    );
  }

  // 7. Log edit history
  for (const h of data.log_edit_history || []) {
    await db.execute(
      `INSERT INTO log_edit_history (id, production_log_id, edited_by, edit_reason, old_data_json, new_data_json, edited_at)
       VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        h.id || null,
        h.production_log_id,
        h.edited_by,
        h.edit_reason,
        toJsonString(h.old_data_json ?? h.old_data),
        toJsonString(h.new_data_json ?? h.new_data),
        h.edited_at || null,
      ]
    );
  }

  // 8. QR scans
  for (const s of data.qr_scans || []) {
    await db.execute(
      `INSERT INTO qr_scans (id, batch_id, ip_hash, user_agent, scanned_at)
       VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        s.id || null,
        s.batch_id,
        s.ip_hash || 'seed-hash',
        s.user_agent || 'Mozilla/5.0',
        s.scanned_at || null,
      ]
    );
  }

  // Synchronize batches.qr_scan_count with qr_scans if any batch has 0 while scans exist
  await db.execute(`
    UPDATE batches
    SET qr_scan_count = (
      SELECT COUNT(*) FROM qr_scans WHERE qr_scans.batch_id = batches.id
    )
    WHERE EXISTS (SELECT 1 FROM qr_scans WHERE qr_scans.batch_id = batches.id)
  `);

  // 9. Batch reports
  for (const r of data.batch_reports || []) {
    await db.execute(
      `INSERT INTO batch_reports (id, batch_id, user_id, reporter_name, reporter_contact, reason, description, status, resolution_note, resolved_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        r.id || null,
        r.batch_id,
        r.user_id || null,
        r.reporter_name || 'Người tiêu dùng',
        r.reporter_contact || 'Không cung cấp',
        r.reason,
        r.description || r.reason,
        r.status || 'moi',
        r.resolution_note || null,
        r.resolved_by || null,
        r.created_at || null,
        r.updated_at || null,
      ]
    );
  }

  // 10. Chatbot knowledge
  for (const k of data.chatbot_knowledge || []) {
    await db.execute(
      `INSERT INTO chatbot_knowledge (id, category, title, keywords, content, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        k.id || null,
        k.category || 'chung',
        k.title,
        Array.isArray(k.keywords) ? k.keywords.join(', ') : (k.keywords || ''),
        k.content,
        k.is_active !== undefined ? (k.is_active ? 1 : 0) : 1,
        k.created_at || null,
        k.updated_at || null,
      ]
    );
  }

  // 11. Chatbot logs (optional in seed)
  for (const cl of data.chatbot_logs || []) {
    await db.execute(
      `INSERT INTO chatbot_logs (id, session_id, batch_id, trace_code, question, answer, sources_json, provider, response_time_ms, in_scope, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        cl.id || null,
        cl.session_id || 'seed-session',
        cl.batch_id || null,
        cl.trace_code || null,
        cl.question,
        cl.answer,
        toJsonString(cl.sources_json ?? cl.sources ?? []),
        cl.provider || 'local_grounded',
        cl.response_time_ms ?? 45,
        cl.in_scope !== undefined ? (cl.in_scope ? 1 : 0) : 1,
        cl.created_at || null,
      ]
    );
  }

  // 12. System settings
  const settings = data.system_settings || [
    { setting_key: 'chatbot_enabled', setting_value: 'true', updated_by: 1 },
    { setting_key: 'site_name', setting_value: 'D4T Trace - Truy xuất nguồn gốc nông sản Việt', updated_by: 1 },
  ];

  const hasChatbotSetting = settings.some((s) => s.setting_key === 'chatbot_enabled');
  if (!hasChatbotSetting) {
    settings.push({ setting_key: 'chatbot_enabled', setting_value: 'true', updated_by: 1 });
  }

  for (const st of settings) {
    await db.execute(
      `INSERT INTO system_settings (setting_key, setting_value, updated_by, updated_at)
       VALUES (?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
      [st.setting_key, String(st.setting_value), st.updated_by || null, st.updated_at || null]
    );
  }

  return {
    skipped: false,
    counts: {
      roles: roles.length,
      users: (data.users || []).length,
      farms: (data.farms || []).length,
      products: (data.products || []).length,
      batches: (data.batches || []).length,
      production_logs: (data.production_logs || []).length,
      log_edit_history: (data.log_edit_history || []).length,
      qr_scans: (data.qr_scans || []).length,
      batch_reports: (data.batch_reports || []).length,
      chatbot_knowledge: (data.chatbot_knowledge || []).length,
      system_settings: settings.length,
    },
  };
}

async function ensureDatabaseReady() {
  const ready = await isDatabaseSeeded();
  if (!ready) {
    const seedPath = path.join(env.paths.databaseDir, 'seed_data.json');
    if (fs.existsSync(seedPath)) {
      return seedFromFile({ reset: false, force: true });
    }
    await applySchema();
  }
  return { skipped: true };
}

module.exports = {
  applySchema,
  isDatabaseSeeded,
  seedFromFile,
  ensureDatabaseReady,
};
