const fs = require('fs');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
const env = require('../config/env');
const { signQrToken } = require('../utils/traceCode');
const { formatDateVN, removeVietnameseTones } = require('../utils/vietnamese');

const FONT_CANDIDATES = {
  regular: [
    'C:\\Windows\\Fonts\\arial.ttf',
    'C:\\Windows\\Fonts\\segoeui.ttf',
    'C:\\Windows\\Fonts\\tahoma.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
  ],
  bold: [
    'C:\\Windows\\Fonts\\arialbd.ttf',
    'C:\\Windows\\Fonts\\segoeuib.ttf',
    'C:\\Windows\\Fonts\\tahomabd.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
  ],
};

function findAvailableFont(candidates) {
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function buildTraceUrl(traceCode) {
  const baseUrl = env.getDynamicPublicBaseUrl();
  const qrToken = signQrToken(traceCode);
  return `${baseUrl}/trace/${encodeURIComponent(traceCode)}?qr=${qrToken}`;
}

async function generateQrPngBuffer(traceCode) {
  const traceUrl = buildTraceUrl(traceCode);
  return QRCode.toBuffer(traceUrl, {
    type: 'png',
    width: 420,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#14532d',
      light: '#ffffff',
    },
  });
}

async function generateBatchLabelPdfBuffer(batch) {
  const qrBuffer = await generateQrPngBuffer(batch.trace_code);
  const traceUrl = buildTraceUrl(batch.trace_code);

  const regularFontPath = findAvailableFont(FONT_CANDIDATES.regular);
  const boldFontPath = findAvailableFont(FONT_CANDIDATES.bold) || regularFontPath;
  const hasUnicodeFont = Boolean(regularFontPath);

  const safeText = (text) => {
    const val = String(text || '');
    return hasUnicodeFont ? val : removeVietnameseTones(val);
  };

  return new Promise((resolve, reject) => {
    // A6 landscape label card (approx 148mm x 105mm = 420 x 298 pt) - crisp printable sticker
    const doc = new PDFDocument({
      size: [440, 310],
      margin: 18,
      info: {
        Title: safeText(`Tem truy xuat QR - ${batch.trace_code}`),
        Author: 'D4T Trace - Nhom 6 QL29-W',
        Subject: safeText(`Tem truy xuat nguon goc ${batch.product_name}`),
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (hasUnicodeFont) {
      doc.registerFont('VN-Regular', regularFontPath);
      doc.registerFont('VN-Bold', boldFontPath);
    }

    const fontRegular = hasUnicodeFont ? 'VN-Regular' : 'Helvetica';
    const fontBold = hasUnicodeFont ? 'VN-Bold' : 'Helvetica-Bold';

    // Outer card border
    doc
      .roundedRect(12, 12, 416, 286, 10)
      .lineWidth(1.5)
      .strokeColor('#15803d')
      .stroke();

    // Top green banner
    doc
      .save()
      .roundedRect(12, 12, 416, 46, 10)
      .clip()
      .rect(12, 12, 416, 46)
      .fill('#15803d')
      .restore();

    doc
      .fillColor('#ffffff')
      .font(fontBold)
      .fontSize(13)
      .text(safeText('TEM TRUY XUẤT NGUỒN GỐC NÔNG SẢN'), 24, 21, { width: 390 });

    doc
      .fillColor('#dcfce7')
      .font(fontRegular)
      .fontSize(8.5)
      .text(safeText('Hệ thống D4T Trace — Quét mã QR để xem hành trình minh bạch từ nông trại'), 24, 39, {
        width: 390,
      });

    // QR Code box on the left
    doc
      .roundedRect(24, 72, 152, 152, 8)
      .lineWidth(1)
      .strokeColor('#bbf7d0')
      .fillAndStroke('#ffffff', '#bbf7d0');

    doc.image(qrBuffer, 32, 80, { width: 136, height: 136 });

    // Trace code pill under QR
    doc
      .roundedRect(24, 232, 152, 26, 5)
      .fill('#ecfdf5');

    doc
      .fillColor('#065f46')
      .font(fontBold)
      .fontSize(10.5)
      .text(batch.trace_code, 24, 239, { width: 152, align: 'center' });

    // Right column details
    const xRight = 192;
    const rightWidth = 224;

    doc
      .fillColor('#14532d')
      .font(fontBold)
      .fontSize(14)
      .text(safeText(batch.product_name || 'Nông sản sạch'), xRight, 72, {
        width: rightWidth,
        lineGap: 2,
      });

    let cursorY = Math.max(doc.y + 6, 108);

    const rows = [
      ['Nông trại / HTX', batch.farm_name || 'Đang cập nhật'],
      ['Địa phương', batch.farm_province || 'Việt Nam'],
      ['Chứng nhận', batch.farm_certification || 'Canh tác an toàn'],
      ['Số lô sản xuất', batch.batch_number || batch.trace_code],
      ['Ngày thu hoạch', formatDateVN(batch.harvest_date)],
      ['Hạn sử dụng', formatDateVN(batch.expiry_date)],
      [
        'Sản lượng lô',
        batch.quantity ? `${batch.quantity} ${batch.unit || 'kg'}` : 'Theo thực tế',
      ],
    ];

    for (const [label, value] of rows) {
      doc
        .fillColor('#57534e')
        .font(fontRegular)
        .fontSize(8.5)
        .text(safeText(`${label}:`), xRight, cursorY, { width: 82, continued: false });

      doc
        .fillColor('#1c1917')
        .font(fontBold)
        .fontSize(8.8)
        .text(safeText(value), xRight + 82, cursorY, { width: rightWidth - 82 });

      cursorY = Math.max(doc.y + 4, cursorY + 17);
    }

    // Footer line
    doc
      .moveTo(24, 268)
      .lineTo(416, 268)
      .lineWidth(0.7)
      .strokeColor('#e7e5e4')
      .stroke();

    doc
      .fillColor('#78716c')
      .font(fontRegular)
      .fontSize(7.5)
      .text(safeText(`URL truy xuất: ${traceUrl}`), 24, 275, {
        width: 392,
        ellipsis: true,
      });

    doc.end();
  });
}

module.exports = {
  buildTraceUrl,
  generateQrPngBuffer,
  generateBatchLabelPdfBuffer,
};
