const db = require('../config/database');
const { BATCH_STATUS_LABELS } = require('../utils/vietnamese');
const excelService = require('../services/excelService');

function buildDateBuckets(period) {
  const now = new Date();
  const buckets = [];

  if (period === 'month') {
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      buckets.push({
        period_key: `${y}-${m}`,
        label: `T${m}/${y}`,
        scans: 0,
      });
    }
    return buckets;
  }

  if (period === 'week') {
    for (let i = 7; i >= 0; i -= 1) {
      const end = new Date(now.getTime() - i * 7 * 86400000);
      const start = new Date(end.getTime() - 6 * 86400000);
      const key = start.toISOString().slice(0, 10);
      const label = `${String(start.getUTCDate()).padStart(2, '0')}/${String(start.getUTCMonth() + 1).padStart(2, '0')} - ${String(end.getUTCDate()).padStart(2, '0')}/${String(end.getUTCMonth() + 1).padStart(2, '0')}`;
      buckets.push({
        period_key: key,
        startMs: Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
        endMs: Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate(), 23, 59, 59, 999),
        label,
        scans: 0,
      });
    }
    return buckets;
  }

  // Default: day (14 days)
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    buckets.push({
      period_key: key,
      label,
      scans: 0,
    });
  }
  return buckets;
}

async function computeAnalytics(user, period = 'day') {
  const safePeriod = ['day', 'week', 'month'].includes(period) ? period : 'day';
  const isProducer = user.role === 'PRODUCER';
  const ownerFilter = isProducer ? 'WHERE f.owner_id = ?' : '';
  const ownerParams = isProducer ? [user.id] : [];

  const [farmsRow, productsRow, batchesRow, scansRow, logsRow, lockedLogsRow, openReportsRow] =
    await Promise.all([
      db.queryOne(`SELECT COUNT(*) AS cnt FROM farms f ${ownerFilter}`, ownerParams),
      db.queryOne(
        `SELECT COUNT(*) AS cnt FROM products p JOIN farms f ON f.id = p.farm_id ${ownerFilter}`,
        ownerParams
      ),
      db.queryOne(
        `SELECT COUNT(*) AS cnt FROM batches b JOIN farms f ON f.id = b.farm_id ${ownerFilter}`,
        ownerParams
      ),
      db.queryOne(
        `SELECT COUNT(*) AS cnt
         FROM qr_scans qs
         JOIN batches b ON b.id = qs.batch_id
         JOIN farms f ON f.id = b.farm_id
         ${ownerFilter}`,
        ownerParams
      ),
      db.queryOne(
        `SELECT COUNT(*) AS cnt
         FROM production_logs pl
         JOIN batches b ON b.id = pl.batch_id
         JOIN farms f ON f.id = b.farm_id
         ${ownerFilter}`,
        ownerParams
      ),
      db.queryOne(
        `SELECT COUNT(*) AS cnt
         FROM production_logs pl
         JOIN batches b ON b.id = pl.batch_id
         JOIN farms f ON f.id = b.farm_id
         ${ownerFilter ? `${ownerFilter} AND pl.is_locked = 1` : 'WHERE pl.is_locked = 1'}`,
        ownerParams
      ),
      db.queryOne(
        `SELECT COUNT(*) AS cnt
         FROM batch_reports br
         JOIN batches b ON b.id = br.batch_id
         JOIN farms f ON f.id = b.farm_id
         ${ownerFilter ? `${ownerFilter} AND br.status IN ('moi', 'dang_xu_ly')` : "WHERE br.status IN ('moi', 'dang_xu_ly')"}`,
        ownerParams
      ),
    ]);

  let chatbotCount;
  if (!isProducer) {
    const cbRow = await db.queryOne('SELECT COUNT(*) AS cnt FROM chatbot_logs');
    chatbotCount = Number(cbRow?.cnt || 0);
  }

  // Time series for QR scans (cross-DB compatible in JS)
  const scanRows = await db.query(
    `SELECT qs.scanned_at
     FROM qr_scans qs
     JOIN batches b ON b.id = qs.batch_id
     JOIN farms f ON f.id = b.farm_id
     ${ownerFilter}`,
    ownerParams
  );

  const buckets = buildDateBuckets(safePeriod);
  for (const row of scanRows) {
    if (!row.scanned_at) continue;
    const iso = String(row.scanned_at).replace(' ', 'T');
    const dateKey = iso.slice(0, 10);
    const monthKey = iso.slice(0, 7);

    if (safePeriod === 'month') {
      const target = buckets.find((b) => b.period_key === monthKey);
      if (target) target.scans += 1;
    } else if (safePeriod === 'week') {
      const ts = new Date(iso.endsWith('Z') ? iso : `${iso}Z`).getTime();
      if (!Number.isNaN(ts)) {
        const target = buckets.find((b) => ts >= b.startMs && ts <= b.endMs);
        if (target) target.scans += 1;
      }
    } else {
      const target = buckets.find((b) => b.period_key === dateKey);
      if (target) target.scans += 1;
    }
  }

  const scanSeries = buckets.map(({ period_key, label, scans }) => ({
    period_key,
    label,
    scans,
  }));

  // Top products by QR scans
  const topProducts = await db.query(
    `SELECT p.id AS product_id, p.name AS product_name, p.category, p.image_url,
            f.name AS farm_name,
            COUNT(DISTINCT b.id) AS batch_count,
            COALESCE(SUM(b.qr_scan_count), 0) AS total_scans
     FROM products p
     JOIN farms f ON f.id = p.farm_id
     LEFT JOIN batches b ON b.product_id = p.id
     ${ownerFilter}
     GROUP BY p.id, p.name, p.category, p.image_url, f.name
     ORDER BY total_scans DESC, batch_count DESC
     LIMIT 8`,
    ownerParams
  );

  // Batch status distribution
  const statusRows = await db.query(
    `SELECT b.status, COUNT(*) AS count
     FROM batches b
     JOIN farms f ON f.id = b.farm_id
     ${ownerFilter}
     GROUP BY b.status`,
    ownerParams
  );

  const statusDistribution = Object.keys(BATCH_STATUS_LABELS).map((code) => {
    const found = statusRows.find((r) => r.status === code);
    return {
      status: code,
      label: BATCH_STATUS_LABELS[code],
      count: Number(found?.count || 0),
    };
  });

  // Batches list for detail & Excel sheet
  const batches = await db.query(
    `SELECT b.id, b.trace_code, b.batch_number, b.harvest_date, b.expiry_date,
            b.quantity, b.unit, b.status, b.qr_scan_count,
            p.name AS product_name, f.name AS farm_name
     FROM batches b
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     ${ownerFilter}
     ORDER BY b.qr_scan_count DESC, b.id DESC`,
    ownerParams
  );

  return {
    period: safePeriod,
    scope: isProducer ? 'PRODUCER' : 'SYSTEM',
    summary: {
      total_farms: Number(farmsRow?.cnt || 0),
      total_products: Number(productsRow?.cnt || 0),
      total_batches: Number(batchesRow?.cnt || 0),
      total_scans: Number(scansRow?.cnt || 0),
      total_logs: Number(logsRow?.cnt || 0),
      locked_logs: Number(lockedLogsRow?.cnt || 0),
      open_reports: Number(openReportsRow?.cnt || 0),
      ...(chatbotCount !== undefined ? { total_chatbot_questions: chatbotCount } : {}),
    },
    scan_series: scanSeries,
    top_products: topProducts.map((item) => ({
      ...item,
      batch_count: Number(item.batch_count || 0),
      total_scans: Number(item.total_scans || 0),
    })),
    status_distribution: statusDistribution,
    batches,
  };
}

async function getOverview(req, res) {
  const period = String(req.query.period || 'day').toLowerCase();
  const data = await computeAnalytics(req.user, period);
  return res.json({
    success: true,
    data,
  });
}

async function exportExcel(req, res) {
  const period = String(req.query.period || 'day').toLowerCase();
  const overview = await computeAnalytics(req.user, period);
  const buffer = await excelService.buildAnalyticsWorkbookBuffer({
    overview,
    period: overview.period,
    exportedBy: req.user.full_name,
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Bao-cao-truy-xuat-D4T-${overview.period}-${dateTag}.xlsx"`
  );
  return res.send(buffer);
}

module.exports = {
  getOverview,
  exportExcel,
  computeAnalytics,
};
