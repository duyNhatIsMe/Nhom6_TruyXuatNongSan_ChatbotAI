const db = require('../config/database');
const env = require('../config/env');
const qrService = require('../services/qrService');
const { notFound, badRequest } = require('../utils/errors');
const { hashIpAddress, verifyQrToken } = require('../utils/traceCode');
const { parsePagination, buildPaginationMeta } = require('../utils/validators');
const {
  STAGE_ORDER,
  STAGE_LABELS,
  BATCH_STATUS_LABELS,
  normalizeText,
  nowSqlTimestamp,
} = require('../utils/vietnamese');

async function getHomeData(_req, res) {
  const [farmsCnt, productsCnt, batchesCnt, scansCnt, logsCnt] = await Promise.all([
    db.queryOne('SELECT COUNT(*) AS cnt FROM farms'),
    db.queryOne('SELECT COUNT(*) AS cnt FROM products'),
    db.queryOne('SELECT COUNT(*) AS cnt FROM batches'),
    db.queryOne('SELECT COUNT(*) AS cnt FROM qr_scans'),
    db.queryOne('SELECT COUNT(*) AS cnt FROM production_logs'),
  ]);

  const featuredProducts = await db.query(
    `SELECT p.id, p.name, p.variety, p.category, p.description, p.image_url,
            f.id AS farm_id, f.name AS farm_name, f.province AS farm_province, f.certification,
            (SELECT b.trace_code FROM batches b WHERE b.product_id = p.id ORDER BY b.qr_scan_count DESC, b.id DESC LIMIT 1) AS sample_trace_code,
            (SELECT COUNT(*) FROM batches b WHERE b.product_id = p.id) AS batch_count,
            (SELECT COALESCE(SUM(b.qr_scan_count), 0) FROM batches b WHERE b.product_id = p.id) AS total_scans
     FROM products p
     JOIN farms f ON f.id = p.farm_id
     ORDER BY total_scans DESC, p.id ASC
     LIMIT 8`
  );

  const latestBatches = await db.query(
    `SELECT b.id, b.trace_code, b.batch_number, b.harvest_date, b.expiry_date,
            b.quantity, b.unit, b.status, b.qr_scan_count, b.created_at,
            p.id AS product_id, p.name AS product_name, p.category AS product_category, p.image_url AS product_image,
            f.id AS farm_id, f.name AS farm_name, f.province AS farm_province, f.certification,
            (SELECT COUNT(*) FROM production_logs pl WHERE pl.batch_id = b.id) AS log_count
     FROM batches b
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     ORDER BY b.id DESC
     LIMIT 8`
  );

  const provinces = await db.query('SELECT DISTINCT province FROM farms WHERE province IS NOT NULL ORDER BY province ASC');
  const categories = await db.query('SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category ASC');

  return res.json({
    success: true,
    data: {
      stats: {
        total_farms: Number(farmsCnt?.cnt || 0),
        total_products: Number(productsCnt?.cnt || 0),
        total_batches: Number(batchesCnt?.cnt || 0),
        total_scans: Number(scansCnt?.cnt || 0),
        total_logs: Number(logsCnt?.cnt || 0),
      },
      featured_products: featuredProducts,
      latest_batches: latestBatches.map((b) => ({
        ...b,
        status_label: BATCH_STATUS_LABELS[b.status] || b.status,
      })),
      filters: {
        provinces: provinces.map((r) => r.province),
        categories: categories.map((r) => r.category),
      },
    },
  });
}

async function searchPublicBatches(req, res) {
  const { q = '', province = '', category = '' } = req.query;
  const { page, pageSize, offset } = parsePagination(req.query, {
    page: 1,
    pageSize: 12,
    maxPageSize: 50,
  });

  const allBatches = await db.query(
    `SELECT b.id, b.trace_code, b.batch_number, b.harvest_date, b.expiry_date,
            b.quantity, b.unit, b.status, b.qr_scan_count, b.created_at,
            p.id AS product_id, p.name AS product_name, p.variety AS product_variety,
            p.category AS product_category, p.image_url AS product_image,
            f.id AS farm_id, f.name AS farm_name, f.province AS farm_province,
            f.certification AS farm_certification,
            (SELECT COUNT(*) FROM production_logs pl WHERE pl.batch_id = b.id) AS log_count
     FROM batches b
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     ORDER BY b.qr_scan_count DESC, b.id DESC`
  );

  const normQ = normalizeText(q);
  const normProvince = normalizeText(province);
  const normCategory = normalizeText(category);

  const filtered = allBatches.filter((item) => {
    if (normProvince && !normalizeText(item.farm_province).includes(normProvince)) {
      return false;
    }
    if (normCategory && !normalizeText(item.product_category).includes(normCategory)) {
      return false;
    }
    if (normQ) {
      const haystack = normalizeText(
        `${item.trace_code} ${item.batch_number || ''} ${item.product_name} ${item.product_variety || ''} ${item.product_category || ''} ${item.farm_name} ${item.farm_province} ${item.farm_certification || ''}`
      );
      return haystack.includes(normQ);
    }
    return true;
  });

  const paged = filtered.slice(offset, offset + pageSize).map((item) => ({
    ...item,
    status_label: BATCH_STATUS_LABELS[item.status] || item.status,
  }));

  const provinces = [...new Set(allBatches.map((b) => b.farm_province).filter(Boolean))].sort();
  const categories = [...new Set(allBatches.map((b) => b.product_category).filter(Boolean))].sort();

  return res.json({
    success: true,
    data: paged,
    filters: { provinces, categories },
    pagination: buildPaginationMeta(page, pageSize, filtered.length),
  });
}

async function traceByCode(req, res) {
  const traceCode = String(req.params.traceCode || '').trim();
  if (!traceCode) {
    throw badRequest('Mã truy xuất không hợp lệ.');
  }

  const batch = await db.queryOne(
    `SELECT b.id, b.product_id, b.farm_id, b.trace_code, b.batch_number,
            b.harvest_date, b.expiry_date, b.quantity, b.unit, b.status,
            b.notes, b.qr_scan_count, b.created_at, b.updated_at
     FROM batches b
     WHERE UPPER(b.trace_code) = UPPER(?)`,
    [traceCode]
  );

  if (!batch) {
    throw notFound(`Không tìm thấy lô nông sản có mã truy xuất "${traceCode}".`, 'TRACE_NOT_FOUND');
  }

  // Verify QR signature token (or authorized ADMIN / owning PRODUCER preview)
  const qrToken = String(req.query.qr || '').trim();
  const isQrValid = verifyQrToken(batch.trace_code, qrToken);
  const wantsPreview = req.query.preview === '1' || req.query.preview === 'true';

  const farmMeta = await db.queryOne(
    `SELECT id, owner_id, name, address, province, area_hectares, certification, phone, description, image_url
     FROM farms WHERE id = ?`,
    [batch.farm_id]
  );

  const isAuthorizedPreview =
    wantsPreview &&
    Boolean(req.user) &&
    (req.user.role === 'ADMIN' ||
      (req.user.role === 'PRODUCER' && farmMeta && farmMeta.owner_id === req.user.id));

  // Fetch public-safe product details
  const product = await db.queryOne(
    `SELECT id, farm_id, name, variety, category, description, storage_guide, usage_guide, image_url
     FROM products WHERE id = ?`,
    [batch.product_id]
  );

  // If visitor did not scan an authentic QR code (and is not an authorized preview), lock detailed data
  if (!isQrValid && !isAuthorizedPreview) {
    return res.json({
      success: true,
      data: {
        qr_verified: false,
        require_qr_scan: true,
        qr_image_url: `/api/public/trace/${encodeURIComponent(batch.trace_code)}/qr.png`,
        public_base_url: env.getDynamicPublicBaseUrl(),
        preview: {
          trace_code: batch.trace_code,
          product_name: product?.name || null,
          product_image: product?.image_url || null,
          variety: product?.variety || null,
          category: product?.category || null,
          description: product?.description || null,
          storage_guide: product?.storage_guide || null,
          usage_guide: product?.usage_guide || null,
          farm_name: farmMeta?.name || null,
          farm_province: farmMeta?.province || null,
          farm_certification: farmMeta?.certification || null,
          status: batch.status,
          status_label: BATCH_STATUS_LABELS[batch.status] || batch.status,
        },
      },
    });
  }

  // Record QR scan ONLY when accessed via a valid signed QR scan (with anti-spam cooldown)
  let scanRecorded = false;
  if (isQrValid) {
    const rawIp =
      (req.headers['x-forwarded-for'] && String(req.headers['x-forwarded-for']).split(',')[0].trim()) ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';
    const ipHash = hashIpAddress(rawIp);
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 250);

    const lastScan = await db.queryOne(
      `SELECT scanned_at FROM qr_scans
       WHERE batch_id = ? AND ip_hash = ?
       ORDER BY scanned_at DESC, id DESC
       LIMIT 1`,
      [batch.id, ipHash]
    );

    const nowMs = Date.now();
    let withinCooldown = false;
    if (lastScan && lastScan.scanned_at) {
      const lastMs = new Date(String(lastScan.scanned_at).replace(' ', 'T') + 'Z').getTime();
      if (!Number.isNaN(lastMs) && nowMs - lastMs < env.qrScanCooldownSeconds * 1000) {
        withinCooldown = true;
      }
    }

    if (!withinCooldown) {
      await db.execute(
        `INSERT INTO qr_scans (batch_id, ip_hash, user_agent, scanned_at) VALUES (?, ?, ?, ?)`,
        [batch.id, ipHash, userAgent, nowSqlTimestamp()]
      );
      await db.execute(
        `UPDATE batches SET qr_scan_count = COALESCE(qr_scan_count, 0) + 1 WHERE id = ?`,
        [batch.id]
      );
      batch.qr_scan_count = Number(batch.qr_scan_count || 0) + 1;
      scanRecorded = true;
    }
  }

  // Strip owner_id so zero user PII is exposed
  const farm = farmMeta
    ? {
        id: farmMeta.id,
        name: farmMeta.name,
        address: farmMeta.address,
        province: farmMeta.province,
        area_hectares: farmMeta.area_hectares,
        certification: farmMeta.certification,
        phone: farmMeta.phone,
        description: farmMeta.description,
        image_url: farmMeta.image_url,
      }
    : null;

  const logs = await db.query(
    `SELECT pl.id, pl.batch_id, pl.stage, pl.title, pl.content, pl.logged_at,
            pl.location, pl.image_url, pl.is_locked, pl.locked_at,
            (SELECT COUNT(*) FROM log_edit_history h WHERE h.production_log_id = pl.id) AS edit_count
     FROM production_logs pl
     WHERE pl.batch_id = ?
     ORDER BY pl.logged_at ASC, pl.id ASC`,
    [batch.id]
  );

  // Attach audit edit histories for logs that have edits (public transparency, no PII)
  const logIdsWithEdits = logs.filter((l) => Number(l.edit_count) > 0).map((l) => l.id);
  const historyByLogId = new Map();
  if (logIdsWithEdits.length > 0) {
    const placeholders = logIdsWithEdits.map(() => '?').join(',');
    const histRows = await db.query(
      `SELECT h.id, h.production_log_id, u.full_name AS editor_name,
              h.edit_reason, h.old_data_json, h.new_data_json, h.edited_at
       FROM log_edit_history h
       JOIN users u ON u.id = h.edited_by
       WHERE h.production_log_id IN (${placeholders})
       ORDER BY h.edited_at DESC, h.id DESC`,
      logIdsWithEdits
    );

    for (const hr of histRows) {
      let oldData = null;
      let newData = null;
      try {
        oldData = JSON.parse(hr.old_data_json);
      } catch {
        oldData = hr.old_data_json;
      }
      try {
        newData = JSON.parse(hr.new_data_json);
      } catch {
        newData = hr.new_data_json;
      }
      const list = historyByLogId.get(hr.production_log_id) || [];
      list.push({
        id: hr.id,
        editor_name: hr.editor_name,
        edit_reason: hr.edit_reason,
        old_data: oldData,
        new_data: newData,
        edited_at: hr.edited_at,
      });
      historyByLogId.set(hr.production_log_id, list);
    }
  }

  const timeline = logs
    .map((l) => ({
      ...l,
      is_locked: Boolean(l.is_locked),
      stage_label: STAGE_LABELS[l.stage] || l.stage,
      stage_order: STAGE_ORDER.indexOf(l.stage),
      edit_count: Number(l.edit_count || 0),
      edit_history: historyByLogId.get(l.id) || [],
    }))
    .sort((a, b) => {
      if (a.logged_at && b.logged_at && a.logged_at !== b.logged_at) {
        return String(a.logged_at).localeCompare(String(b.logged_at));
      }
      return a.stage_order - b.stage_order;
    });

  return res.json({
    success: true,
    data: {
      qr_verified: true,
      require_qr_scan: false,
      is_preview: !isQrValid && isAuthorizedPreview,
      batch: {
        ...batch,
        status_label: BATCH_STATUS_LABELS[batch.status] || batch.status,
      },
      product,
      farm,
      timeline,
      scan_recorded: scanRecorded,
    },
  });
}

async function createPublicReport(req, res) {
  const { batch_id, trace_code, reporter_name, reporter_contact, reason, description } = req.body;

  let batch = null;
  if (batch_id) {
    batch = await db.queryOne('SELECT id, trace_code FROM batches WHERE id = ?', [Number(batch_id)]);
  } else if (trace_code) {
    batch = await db.queryOne('SELECT id, trace_code FROM batches WHERE UPPER(trace_code) = UPPER(?)', [
      String(trace_code).trim(),
    ]);
  }

  if (!batch) {
    throw notFound('Không tìm thấy lô hàng cần báo cáo nghi vấn.');
  }

  const now = nowSqlTimestamp();
  const userId = req.user ? req.user.id : null;
  const finalReporterName =
    (reporter_name && reporter_name.trim()) || (req.user && req.user.full_name) || 'Người tiêu dùng ẩn danh';
  const finalContact =
    (reporter_contact && reporter_contact.trim()) ||
    (req.user && (req.user.phone || req.user.email)) ||
    'Không cung cấp';

  const result = await db.execute(
    `INSERT INTO batch_reports (batch_id, user_id, reporter_name, reporter_contact, reason, description, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'moi', ?, ?)`,
    [
      batch.id,
      userId,
      finalReporterName,
      finalContact,
      reason.trim(),
      description && description.trim() ? description.trim() : reason.trim(),
      now,
      now,
    ]
  );

  const created = await db.queryOne('SELECT * FROM batch_reports WHERE id = ?', [result.insertId]);

  return res.status(201).json({
    success: true,
    message: 'Cảm ơn bạn đã gửi phản ánh nghi vấn. Quản trị viên và đơn vị sản xuất sẽ sớm kiểm tra.',
    data: {
      ...created,
      trace_code: batch.trace_code,
    },
  });
}

async function getPublicTraceQrPng(req, res) {
  const traceCode = String(req.params.traceCode || '').trim();
  if (!traceCode) {
    throw badRequest('Mã truy xuất không hợp lệ.');
  }

  const batch = await db.queryOne(
    `SELECT id, trace_code FROM batches WHERE UPPER(trace_code) = UPPER(?)`,
    [traceCode]
  );

  if (!batch) {
    throw notFound(`Không tìm thấy lô nông sản có mã truy xuất "${traceCode}".`, 'TRACE_NOT_FOUND');
  }

  const buffer = await qrService.generateQrPngBuffer(batch.trace_code);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `inline; filename="QR-${batch.trace_code}.png"`);
  res.setHeader('Cache-Control', 'no-store');
  return res.send(buffer);
}

module.exports = {
  getHomeData,
  searchPublicBatches,
  traceByCode,
  getPublicTraceQrPng,
  createPublicReport,
};
