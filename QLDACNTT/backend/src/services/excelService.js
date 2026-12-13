const ExcelJS = require('exceljs');
const { formatDateVN, BATCH_STATUS_LABELS } = require('../utils/vietnamese');

function styleHeaderRow(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF15803D' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD6D3D1' } },
      left: { style: 'thin', color: { argb: 'FFD6D3D1' } },
      bottom: { style: 'thin', color: { argb: 'FFD6D3D1' } },
      right: { style: 'thin', color: { argb: 'FFD6D3D1' } },
    };
  });
}

function styleDataRows(sheet, startRow) {
  for (let i = startRow; i <= sheet.rowCount; i += 1) {
    const row = sheet.getRow(i);
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE7E5E4' } },
        left: { style: 'thin', color: { argb: 'FFE7E5E4' } },
        bottom: { style: 'thin', color: { argb: 'FFE7E5E4' } },
        right: { style: 'thin', color: { argb: 'FFE7E5E4' } },
      };
      cell.alignment = { vertical: 'middle', wrapText: true };
    });
  }
}

async function buildAnalyticsWorkbookBuffer({ overview, period, exportedBy }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'D4T Trace - Nhom 6 QL29-W';
  workbook.created = new Date();

  const periodLabels = {
    day: 'Theo ngày (14 ngày gần nhất)',
    week: 'Theo tuần (8 tuần gần nhất)',
    month: 'Theo tháng (6 tháng gần nhất)',
  };

  // Sheet 1: Tổng quan
  const wsSummary = workbook.addWorksheet('Tổng quan');
  wsSummary.columns = [
    { header: 'Chỉ tiêu thống kê', key: 'metric', width: 38 },
    { header: 'Giá trị', key: 'value', width: 28 },
    { header: 'Ghi chú', key: 'note', width: 42 },
  ];

  wsSummary.insertRow(1, ['BÁO CÁO THỐNG KÊ TRUY XUẤT NGUỒN GỐC NÔNG SẢN D4T']);
  wsSummary.mergeCells('A1:C1');
  wsSummary.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF14532D' } };
  wsSummary.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
  wsSummary.getRow(1).height = 28;

  wsSummary.insertRow(2, [
    `Kỳ báo cáo: ${periodLabels[period] || period} | Người xuất: ${exportedBy} | Ngày xuất: ${formatDateVN(new Date().toISOString())}`,
  ]);
  wsSummary.mergeCells('A2:C2');
  wsSummary.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF57534E' } };
  wsSummary.getCell('A2').alignment = { horizontal: 'center' };

  styleHeaderRow(wsSummary.getRow(3));

  const s = overview.summary;
  const summaryRows = [
    { metric: 'Tổng số nông trại / HTX', value: s.total_farms, note: 'Đang hoạt động trong phạm vi báo cáo' },
    { metric: 'Tổng số sản phẩm nông sản', value: s.total_products, note: 'Đã khai báo hồ sơ truy xuất' },
    { metric: 'Tổng số lô hàng', value: s.total_batches, note: 'Đã cấp mã QR duy nhất' },
    { metric: 'Tổng lượt quét mã QR', value: s.total_scans, note: 'Đã lọc chống spam trùng IP trong 60 giây' },
    { metric: 'Tổng bản ghi nhật ký sản xuất', value: s.total_logs, note: `Trong đó đã chốt: ${s.locked_logs} bản ghi` },
    { metric: 'Báo cáo nghi vấn chưa đóng', value: s.open_reports, note: 'Trạng thái mới tiếp nhận / đang xác minh' },
  ];

  if (s.total_chatbot_questions !== undefined) {
    summaryRows.push({
      metric: 'Tổng câu hỏi Chatbot AI',
      value: s.total_chatbot_questions,
      note: 'Toàn hệ thống',
    });
  }

  for (const r of summaryRows) {
    wsSummary.addRow(r);
  }
  styleDataRows(wsSummary, 4);

  // Sheet 2: Lượt quét
  const wsScans = workbook.addWorksheet('Lượt quét');
  wsScans.columns = [
    { header: 'Kỳ thời gian', key: 'label', width: 26 },
    { header: 'Mã kỳ', key: 'period_key', width: 20 },
    { header: 'Số lượt quét QR', key: 'scans', width: 20 },
  ];
  styleHeaderRow(wsScans.getRow(1));
  for (const item of overview.scan_series || []) {
    wsScans.addRow(item);
  }
  styleDataRows(wsScans, 2);

  // Sheet 3: Top sản phẩm
  const wsTop = workbook.addWorksheet('Top sản phẩm');
  wsTop.columns = [
    { header: 'STT', key: 'rank', width: 8 },
    { header: 'Tên sản phẩm', key: 'product_name', width: 32 },
    { header: 'Danh mục', key: 'category', width: 20 },
    { header: 'Nông trại / HTX', key: 'farm_name', width: 32 },
    { header: 'Số lô hàng', key: 'batch_count', width: 14 },
    { header: 'Tổng lượt quét QR', key: 'total_scans', width: 20 },
  ];
  styleHeaderRow(wsTop.getRow(1));
  (overview.top_products || []).forEach((item, index) => {
    wsTop.addRow({
      rank: index + 1,
      product_name: item.product_name,
      category: item.category || 'Nông sản',
      farm_name: item.farm_name,
      batch_count: item.batch_count,
      total_scans: item.total_scans,
    });
  });
  styleDataRows(wsTop, 2);

  // Sheet 4: Danh sách lô hàng
  const wsBatches = workbook.addWorksheet('Danh sách lô hàng');
  wsBatches.columns = [
    { header: 'Mã truy xuất QR', key: 'trace_code', width: 22 },
    { header: 'Số lô', key: 'batch_number', width: 18 },
    { header: 'Sản phẩm', key: 'product_name', width: 28 },
    { header: 'Nông trại / HTX', key: 'farm_name', width: 28 },
    { header: 'Ngày thu hoạch', key: 'harvest_date', width: 16 },
    { header: 'Hạn sử dụng', key: 'expiry_date', width: 16 },
    { header: 'Sản lượng', key: 'quantity', width: 15 },
    { header: 'Trạng thái', key: 'status', width: 18 },
    { header: 'Lượt quét QR', key: 'qr_scan_count', width: 15 },
  ];
  styleHeaderRow(wsBatches.getRow(1));
  for (const b of overview.batches || []) {
    wsBatches.addRow({
      trace_code: b.trace_code,
      batch_number: b.batch_number || '',
      product_name: b.product_name,
      farm_name: b.farm_name,
      harvest_date: formatDateVN(b.harvest_date),
      expiry_date: formatDateVN(b.expiry_date),
      quantity: b.quantity ? `${b.quantity} ${b.unit || 'kg'}` : '',
      status: BATCH_STATUS_LABELS[b.status] || b.status,
      qr_scan_count: b.qr_scan_count || 0,
    });
  }
  styleDataRows(wsBatches, 2);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

module.exports = {
  buildAnalyticsWorkbookBuffer,
};
