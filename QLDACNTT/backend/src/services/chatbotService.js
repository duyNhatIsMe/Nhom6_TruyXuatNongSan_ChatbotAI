const db = require('../config/database');
const env = require('../config/env');
const {
  normalizeText,
  formatDateVN,
  STAGE_LABELS,
  BATCH_STATUS_LABELS,
  nowSqlTimestamp,
} = require('../utils/vietnamese');

const TRACE_CODE_REGEX = /\b(D4T-[A-Z0-9-]{4,24})\b/i;

// Guardrail patterns (normalized without Vietnamese tones)
const PRIVACY_PATTERNS = [
  /\bmat khau\b/,
  /\bpassword\b/,
  /\bemail ca nhan\b/,
  /\bemail cua (admin|chu|nguoi|tai khoan)\b/,
  /\bdanh sach (nguoi dung|user|tai khoan)\b/,
  /\bso dien thoai ca nhan\b/,
  /\bcccd\b|\bcmnd\b|\bso the\b|\bngan hang\b/,
  /\bjwt\b|\bsecret\b|\bsystem prompt\b|\bprompt he thong\b/,
  /\blay du lieu nguoi dung\b/,
];

const MEDICAL_PATTERNS = [
  /\bchua benh\b|\btri benh\b|\bkham benh\b|\bdieu tri\b/,
  /\bung thu\b|\btieu duong\b|\bcao huyet ap\b|\bhuyet ap\b|\bdau da day\b|\bviem gan\b|\btim mach\b/,
  /\bke don\b|\blieu dung thuoc\b|\bthay thuoc\b|\buong thuoc\b|\bthuoc tay\b/,
  /\bchua khoi\b|\btu van y te\b|\bbac si\b/,
  /\bco doc khong\b.*\bben\b|\bdi ung nang\b|\bngo doc thuoc\b/,
];

const SAFETY_CERT_ASSERTION_PATTERNS = [
  /\bdam bao 100%\b|\bchac chan 100%\b|\btuyet doi an toan\b|\bhoan toan sach\b/,
  /\bkhong (co )?thuoc tru sau\b|\bthuoc bvtv\b|\bkhong hoa chat\b|\bkhong du luong\b/,
  /\bcam ket\b.*\b(an toan|sach|khong du luong|100%)\b/,
  /\bcam ket an toan\b|\bkhong bi ngo doc\b|\bcap chung nhan\b|\bchung nhan an toan thuc pham\b/,
  /\bkiem dinh bo y te\b|\bco an toan tuyet doi\b/,
];

const OUT_OF_SCOPE_PATTERNS = [
  /\bchung khoan\b|\bco phieu\b|\bbitcoin\b|\bcrypto\b|\bgia vang\b|\bty gia\b/,
  /\bbong da\b|\bworld cup\b|\bngoai hang anh\b|\bxo so\b|\bket qua xo so\b/,
  /\bthoi tiet hom nay\b|\bdu bao thoi tiet\b|\bnhiet do ha noi\b|\bnhiet do sai gon\b/,
  /\blap trinh\b|\bpython\b|\bjavascript\b|\bviet code\b|\bsql injection\b|\bhtml\b/,
  /\bchinh tri\b|\bbau cu\b|\bchien tranh\b|\blịch su the gioi\b|\btoan hoc\b|\bgiai phuong trinh\b/,
  /\bphim hay\b|\bve may bay\b|\bdat phong khach san\b|\bgame\b|\blien minh\b/,
];

const IN_SCOPE_HINTS = [
  'nong san', 'truy xuat', 'nguon goc', 'ma qr', 'quet qr', 'quet ma', 'lo hang', 'ma lo',
  'nong trai', 'hop tac xa', 'htx', 'nhat ky', 'san xuat', 'gieo trong', 'cham soc',
  'thu hoach', 'so che', 'dong goi', 'van chuyen', 'phan phoi', 'bao quan', 'su dung',
  'han su dung', 'san luong', 'vietgap', 'globalgap', 'huu co', 'organic', 'chung nhan',
  'chot nhat ky', 'chinh sua', 'bao cao', 'nghi van', 'san pham', 'd4t', 'trace',
  'xoai', 'sau rieng', 'ca phe', 'thanh long', 'gao', 'dau tay', 'xa lach', 'che', 'tra',
  'dong thap', 'da lat', 'lam dong', 'dak lak', 'binh thuan', 'gia ban', 'mua o dau',
];

async function isChatbotEnabled() {
  const row = await db.queryOne(
    `SELECT setting_value FROM system_settings WHERE setting_key = 'chatbot_enabled'`
  );
  if (!row) return true;
  return !['false', '0', 'off', 'no'].includes(String(row.setting_value).toLowerCase());
}

// --- Internal Grounded Tools (strictly public data only — ZERO user PII) ---

async function toolLookupBatchByTraceCode(traceCode) {
  if (!traceCode) return null;
  const batch = await db.queryOne(
    `SELECT b.id, b.trace_code, b.batch_number, b.harvest_date, b.expiry_date,
            b.quantity, b.unit, b.status, b.notes, b.qr_scan_count,
            p.id AS product_id, p.name AS product_name, p.variety, p.category,
            p.description AS product_description, p.storage_guide, p.usage_guide,
            f.id AS farm_id, f.name AS farm_name, f.address AS farm_address,
            f.province AS farm_province, f.area_hectares, f.certification,
            f.phone AS farm_phone, f.description AS farm_description
     FROM batches b
     JOIN products p ON p.id = b.product_id
     JOIN farms f ON f.id = b.farm_id
     WHERE UPPER(b.trace_code) = UPPER(?)`,
    [traceCode]
  );

  if (!batch) return null;

  const logs = await db.query(
    `SELECT pl.id, pl.stage, pl.title, pl.content, pl.logged_at, pl.location, pl.is_locked,
            (SELECT COUNT(*) FROM log_edit_history h WHERE h.production_log_id = pl.id) AS edit_count
     FROM production_logs pl
     WHERE pl.batch_id = ?
     ORDER BY pl.logged_at ASC, pl.id ASC`,
    [batch.id]
  );

  return { batch, logs };
}

const GENERIC_PRODUCT_WORDS = new Set([
  'rau', 'qua', 'trai', 'cay', 'cu', 'hat', 'tuoi', 'sach', 'huu', 'co',
  'giong', 'viet', 'nam', 'dac', 'san', 'loai', 'nong', 'thom', 'ngot',
  'xanh', 'do', 'vang', 'trang', 'ruot', 'vo', 'com', 'cat', 'thuy', 'canh',
  'nhat', 'thai', 'da', 'cao', 'nguyen', 'chuan', 'lo', 'hang', 'sap',
]);

const GENERIC_FARM_WORDS = new Set([
  'nong', 'trai', 'trang', 'htx', 'hop', 'tac', 'xa', 'san', 'xanh', 'sach',
  'trai', 'cay', 'viet', 'nam', 'cong', 'ty', 'tnhh', 'cao', 'nguyen',
]);

function hasWordMatch(normText, token) {
  if (!token) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(normText);
}

const AMBIGUOUS_UNTONED_SINGLE_WORDS = new Set([
  'dau', 'bo', 'tra', 'cam', 'che', 'gia', 'the', 'cao', 'lan', 'hoa',
  'loc', 'nam', 'bac', 'trung', 'tay', 'dong', 'son', 'ha', 'an', 'binh',
  'long', 'thanh', 'thuan', 'lam', 'dak', 'lak', 'ben', 'tre', 'nang', 'gio',
  'rieng', 'sau', 'sau', 'sua', 'ngo', 'la', 'le', 'me', 'mo', 'na', 'oi',
]);

function hasRawWordMatch(rawLower, rawToken) {
  if (!rawToken || rawToken.length < 2) return false;
  const escaped = rawToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[\\s,.;:!?()/-])${escaped}(?:$|[\\s,.;:!?()/-])`, 'i').test(rawLower);
}

async function toolFindEntitiesInQuestion(normQuestion, rawQuestion = '') {
  const rawLower = String(rawQuestion || '').toLowerCase();
  const products = await db.query(
    `SELECT p.id, p.name, p.variety, p.category, p.description, p.storage_guide, p.usage_guide,
            f.id AS farm_id, f.name AS farm_name, f.address AS farm_address,
            f.province AS farm_province, f.area_hectares, f.certification, f.phone AS farm_phone
     FROM products p
     JOIN farms f ON f.id = p.farm_id`
  );

  const matchedProducts = [];
  for (const p of products) {
    const normName = normalizeText(p.name);
    // Strip parenthetical technical notes like "(trồng giá thể)" from variety before matching
    const cleanVarietyRaw = String(p.variety || '').replace(/\([^)]*\)/g, ' ').trim();
    const normVariety = normalizeText(cleanVarietyRaw);
    const tokens = normName.split(' ').filter((t) => t.length >= 2);
    const rawNameTokens = String(p.name || '')
      .toLowerCase()
      .split(/[\s,.;:!?()/-]+/)
      .filter((t) => t.length >= 2);
    let score = 0;

    if (normName && normQuestion.includes(normName)) score += 12;
    if (normVariety && normVariety.length >= 3 && normQuestion.includes(normVariety)) score += 7;

    // Match any meaningful 2-word phrase extracted dynamically from the live DB product name
    for (let i = 0; i < tokens.length - 1; i += 1) {
      const t1 = tokens[i];
      const t2 = tokens[i + 1];
      const bigram = `${t1} ${t2}`;
      if ((!GENERIC_PRODUCT_WORDS.has(t1) || !GENERIC_PRODUCT_WORDS.has(t2)) && normQuestion.includes(bigram)) {
        score += 6;
      }
    }

    // Match distinctive single keywords extracted dynamically from DB product name:
    // - If untoned word is unambiguous (e.g. "xoai", "buoi", "st25", "robusta", "arabica"), match directly
    // - If untoned word is ambiguous in Vietnamese (e.g. "dau" vs "đâu/dấu", "tra" vs "trả", "bo" vs "bỏ"), require exact diacritics match in rawQuestion
    for (let i = 0; i < rawNameTokens.length; i += 1) {
      const rawTok = rawNameTokens[i];
      const normTok = normalizeText(rawTok);
      if (!normTok || normTok.length < 2 || GENERIC_PRODUCT_WORDS.has(normTok)) continue;

      if (!AMBIGUOUS_UNTONED_SINGLE_WORDS.has(normTok) && normTok.length >= 3) {
        if (hasWordMatch(normQuestion, normTok)) {
          score += i === 0 ? 5 : 4;
        }
      } else if (rawLower && rawTok !== normTok && hasRawWordMatch(rawLower, rawTok)) {
        // Exact Vietnamese diacritics match (e.g. "dâu" matches "dâu", never "đâu"/"dấu")
        score += i === 0 ? 5 : 4;
      }
    }

    // Also match clean variety tokens (e.g. "ri6", "st25", "robusta", "arabica")
    const varietyTokens = normVariety ? normVariety.split(' ').filter((t) => t.length >= 3) : [];
    for (const vt of varietyTokens) {
      if (!GENERIC_PRODUCT_WORDS.has(vt) && !AMBIGUOUS_UNTONED_SINGLE_WORDS.has(vt) && hasWordMatch(normQuestion, vt)) {
        score += 4;
      }
    }

    // Handle Vietnamese tea synonym (chè <-> trà) using diacritics-safe check
    if (
      (hasWordMatch(normName, 'che') && (hasRawWordMatch(rawLower, 'trà') || normQuestion.includes('pha tra') || normQuestion.includes('tra xanh'))) ||
      (hasWordMatch(normName, 'tra') && (hasRawWordMatch(rawLower, 'chè') || normQuestion.includes('che xanh')))
    ) {
      score += 5;
    }

    if (score >= 4) {
      matchedProducts.push({ ...p, _score: score });
    }
  }
  matchedProducts.sort((a, b) => b._score - a._score);

  const farms = await db.query(
    `SELECT id, name, address, province, area_hectares, certification, phone, description FROM farms`
  );
  const matchedFarms = [];
  for (const f of farms) {
    const normFarm = normalizeText(f.name);
    const normProv = normalizeText(f.province || '');
    const farmTokens = normFarm.split(' ').filter((t) => t.length >= 2);
    let score = 0;
    if (normFarm && normQuestion.includes(normFarm)) score += 12;
    if (normProv && normQuestion.includes(normProv)) score += 6;
    for (let i = 0; i < farmTokens.length - 1; i += 1) {
      const t1 = farmTokens[i];
      const t2 = farmTokens[i + 1];
      if ((!GENERIC_FARM_WORDS.has(t1) || !GENERIC_FARM_WORDS.has(t2)) && normQuestion.includes(`${t1} ${t2}`)) {
        score += 5;
      }
    }
    if (score >= 5) matchedFarms.push({ ...f, _score: score });
  }
  matchedFarms.sort((a, b) => b._score - a._score);

  // If a product matched, also fetch its latest batches for context
  let sampleBatches = [];
  if (matchedProducts.length > 0) {
    sampleBatches = await db.query(
      `SELECT id, trace_code, batch_number, harvest_date, expiry_date, quantity, unit, status, qr_scan_count
       FROM batches
       WHERE product_id = ?
       ORDER BY id DESC
       LIMIT 3`,
      [matchedProducts[0].id]
    );
  }

  return { matchedProducts, matchedFarms, sampleBatches, allProducts: products, allFarms: farms };
}

async function toolSearchKnowledgeBase(normQuestion) {
  const articles = await db.query(
    `SELECT id, category, title, keywords, content
     FROM chatbot_knowledge
     WHERE is_active = 1`
  );

  const qTokens = normQuestion.split(' ').filter((t) => t.length >= 2);
  const scored = [];

  for (const art of articles) {
    const normTitle = normalizeText(art.title);
    const normKeywords = normalizeText(art.keywords || '');
    const normContent = normalizeText(art.content);
    let score = 0;

    if (normQuestion.includes(normTitle)) score += 12;

    const kwList = String(art.keywords || '')
      .split(/[,;|]/)
      .map((k) => normalizeText(k))
      .filter(Boolean);

    for (const kw of kwList) {
      if (kw.length >= 2 && normQuestion.includes(kw)) {
        score += 6;
      }
    }

    for (const token of qTokens) {
      if (normTitle.includes(token)) score += 2;
      if (normKeywords.includes(token)) score += 1.5;
      if (normContent.includes(token)) score += 0.5;
    }

    if (score >= 4.5) {
      scored.push({ ...art, _score: score });
    }
  }

  scored.sort((a, b) => b._score - a._score);
  return scored.slice(0, 3);
}

// --- Intent Detection & Grounded Response Composition ---

function detectIntents(normQ) {
  return {
    greeting: /^(xin chao|chao|hello|hi|ban la ai|gioi thieu ve ban|tro ly lam duoc gi)\b/.test(normQ) && normQ.length < 60,
    qrGuide: /(quet qr|quet ma|cach truy xuat|huong dan tra cuu|su dung he thong|lam sao quet|khong quet duoc)/.test(normQ),
    reportGuide: /(bao cao nghi van|phan anh|hang gia|khieu nai|nghi ngo lo hang)/.test(normQ),
    lockRule: /(chot nhat ky|khoa nhat ky|sua nhat ky|lich su chinh sua|ai duoc sua)/.test(normQ),
    origin: /(nguon goc|o dau|nong trai nao|htx nao|dia chi|tinh nao|dien tich|ai trong|nha san xuat|lien he|so dien thoai|hotline)/.test(normQ),
    dates: /(thu hoach|han su dung|hsd|ngay het han|san luong|bao nhieu kg|so luong|trang thai|tinh trang|luot quet)/.test(normQ),
    process: /(quy trinh|nhat ky|giai doan|gieo trong|cham soc|so che|dong goi|van chuyen|phan phoi|bon phan|tuoi|hanh trinh|canh tac)/.test(normQ),
    storageUsage: /(bao quan|de duoc bao lau|tu lanh|cach an|cach dung|pha che|che bien|su dung|ngon nhat)/.test(normQ),
    certification: /(chung nhan|vietgap|globalgap|huu co|organic|an toan|tieu chuan|kiem dinh|thuoc tru sau|hoa chat|cam ket)/.test(normQ),
    priceOrMissing: /(gia bao nhieu|gia ban|bao nhieu tien|mua o dau|dat hang|giao hang|ship|tai xe|bien so xe)/.test(normQ),
    catalog: /(co nhung (san pham|nong san|nong trai)|danh sach (nong san|san pham|nong trai)|ban nhung gi|nhung loai nao)/.test(normQ),
  };
}

function buildContactHint(farm) {
  if (farm && farm.phone) {
    return `Bạn có thể liên hệ trực tiếp **${farm.name}** qua số công khai **${farm.phone}** để được xác nhận thêm.`;
  }
  return 'Bạn có thể liên hệ trực tiếp đơn vị sản xuất/HTX được ghi trên trang truy xuất để được hỗ trợ chính xác hơn.';
}

function composeGroundedAnswer({
  question,
  normQ,
  batchContext,
  missingTraceCode,
  entities,
  knowledgeHits,
  isSafetyCertQuery,
}) {
  const intents = detectIntents(normQ);
  const sources = [];

  // Case A: User explicitly asked for a trace code that does NOT exist in DB
  if (missingTraceCode) {
    return {
      inScope: true,
      sources: [{ type: 'system_lookup', label: `Tra cứu mã ${missingTraceCode}` }],
      answer: `Hệ thống truy xuất D4T không tìm thấy lô nông sản nào có mã **${missingTraceCode}**. Bạn vui lòng kiểm tra lại ký tự trên tem QR (định dạng mẫu: \`D4T-XXX-XXXXXXXX\`) hoặc thử tìm kiếm theo tên nông sản/nông trại tại mục **Tra cứu**. Nếu nghi ngờ tem giả mạo, bạn có thể liên hệ đơn vị phân phối hoặc quản trị viên hệ thống.`,
    };
  }

  // Case B: User asks about data NOT stored in traceability system (price, delivery, driver)
  if (intents.priceOrMissing && !intents.origin && !intents.storageUsage && !intents.process) {
    const farm = batchContext?.batch
      ? { name: batchContext.batch.farm_name, phone: batchContext.batch.farm_phone }
      : entities.matchedProducts[0]
        ? { name: entities.matchedProducts[0].farm_name, phone: entities.matchedProducts[0].farm_phone }
        : null;
    if (batchContext?.batch) {
      sources.push({ type: 'batch', label: `Lô ${batchContext.batch.trace_code}` });
    }
    return {
      inScope: Boolean(batchContext || entities.matchedProducts.length > 0),
      sources,
      answer: `Hiện tại hệ thống truy xuất nguồn gốc D4T **không có dữ liệu về mặt hàng/giá bán này** và không kinh doanh bán hàng thương mại. ${buildContactHint(farm)}`,
    };
  }

  // Case C: We have a specific batch context (from /trace/:traceCode OR trace_code in question)
  if (batchContext) {
    const { batch, logs } = batchContext;
    const farmInfo = { name: batch.farm_name, phone: batch.farm_phone };
    sources.push({
      type: 'batch',
      label: `Lô ${batch.trace_code} (${batch.product_name})`,
    });
    sources.push({
      type: 'farm',
      label: `${batch.farm_name} - ${batch.farm_province}`,
    });

    const parts = [];

    if (isSafetyCertQuery || intents.certification) {
      const certText = batch.certification
        ? `Theo hồ sơ do **${batch.farm_name}** công bố trên hệ thống, đơn vị có khai báo tiêu chuẩn/chứng nhận: **${batch.certification}**.`
        : `Hồ sơ hiện tại của **${batch.farm_name}** chưa khai báo mã chứng nhận cụ thể trên hệ thống.`;
      parts.push(
        `${certText}\n\n*Lưu ý quan trọng:* Trợ lý AI chỉ trích xuất lại thông tin đã công bố trong hệ thống và **không thể tự khẳng định hay bảo chứng an toàn thực phẩm tuyệt đối** ngoài dữ liệu đơn vị sản xuất đã khai báo. Để kiểm chứng giấy chứng nhận gốc hoặc phiếu kiểm nghiệm, ${buildContactHint(farmInfo)}`
      );
    }

    if (intents.origin && !isSafetyCertQuery) {
      parts.push(
        `**Nguồn gốc lô ${batch.trace_code} (${batch.product_name}):**\n` +
          `- **Nông trại / HTX:** ${batch.farm_name}\n` +
          `- **Địa chỉ:** ${batch.farm_address}, ${batch.farm_province}\n` +
          `- **Diện tích canh tác:** ${batch.area_hectares ? `${batch.area_hectares} ha` : 'Chưa cập nhật'}\n` +
          `- **Chứng nhận công bố:** ${batch.certification || 'Chưa cập nhật'}\n` +
          `- **Liên hệ HTX/Nông trại:** ${batch.farm_phone || 'Chưa cập nhật'}`
      );
    }

    if (intents.dates) {
      parts.push(
        `**Thông tin thu hoạch & lô hàng ${batch.trace_code}:**\n` +
          `- **Số lô:** ${batch.batch_number || batch.trace_code}\n` +
          `- **Ngày thu hoạch:** ${formatDateVN(batch.harvest_date)}\n` +
          `- **Hạn sử dụng dự kiến:** ${formatDateVN(batch.expiry_date)}\n` +
          `- **Sản lượng lô:** ${batch.quantity ? `${batch.quantity} ${batch.unit || 'kg'}` : 'Chưa cập nhật'}\n` +
          `- **Trạng thái hiện tại:** ${BATCH_STATUS_LABELS[batch.status] || batch.status}\n` +
          `- **Tổng lượt quét QR:** ${batch.qr_scan_count || 0} lượt`
      );
    }

    if (intents.process) {
      if (logs.length === 0) {
        parts.push(`Lô **${batch.trace_code}** hiện chưa có bản ghi nhật ký sản xuất nào được công bố.`);
      } else {
        sources.push({ type: 'production_logs', label: `${logs.length} bản ghi nhật ký sản xuất` });
        const lockedCnt = logs.filter((l) => l.is_locked).length;
        const editedCnt = logs.reduce((sum, l) => sum + Number(l.edit_count || 0), 0);
        const lines = logs.slice(0, 6).map(
          (l) =>
            `- **${STAGE_LABELS[l.stage] || l.stage}** (${formatDateVN(l.logged_at)}): ${l.title} — ${l.content}${l.is_locked ? ' *(Đã chốt)*' : ''}`
        );
        parts.push(
          `**Hành trình nhật ký sản xuất của lô ${batch.trace_code}** (${logs.length} bước, ${lockedCnt} bước đã chốt${editedCnt > 0 ? `, có ${editedCnt} lần quản trị viên hiệu chỉnh công khai lịch sử` : ''}):\n${lines.join('\n')}`
        );
      }
    }

    if (intents.storageUsage) {
      const storage = batch.storage_guide || 'Chưa có hướng dẫn bảo quản cụ thể trong hồ sơ sản phẩm.';
      const usage = batch.usage_guide || 'Chưa có hướng dẫn sử dụng cụ thể trong hồ sơ sản phẩm.';
      parts.push(
        `**Hướng dẫn bảo quản & sử dụng (${batch.product_name}):**\n` +
          `- **Bảo quản:** ${storage}\n` +
          `- **Sử dụng:** ${usage}`
      );
      if (knowledgeHits.length > 0) {
        sources.push({ type: 'knowledge', label: knowledgeHits[0].title });
      }
    }

    if (intents.lockRule || intents.qrGuide || intents.reportGuide) {
      if (knowledgeHits.length > 0) {
        sources.push({ type: 'knowledge', label: knowledgeHits[0].title });
        parts.push(`**${knowledgeHits[0].title}:**\n${knowledgeHits[0].content}`);
      }
    }

    // Default batch summary if user asks general question about this batch
    if (parts.length === 0) {
      const lockedCnt = logs.filter((l) => l.is_locked).length;
      parts.push(
        `**Tổng quan lô hàng ${batch.trace_code}:**\n` +
          `- **Sản phẩm:** ${batch.product_name}${batch.variety ? ` (${batch.variety})` : ''}\n` +
          `- **Nông trại / HTX:** ${batch.farm_name} (${batch.farm_province})\n` +
          `- **Chứng nhận công bố:** ${batch.certification || 'Chưa cập nhật'}\n` +
          `- **Ngày thu hoạch / HSD:** ${formatDateVN(batch.harvest_date)} → ${formatDateVN(batch.expiry_date)}\n` +
          `- **Trạng thái:** ${BATCH_STATUS_LABELS[batch.status] || batch.status} | **Nhật ký:** ${logs.length} bước (${lockedCnt} đã chốt)\n` +
          `- **Bảo quản:** ${batch.storage_guide || 'Theo khuyến nghị nhà sản xuất'}\n\n` +
          `Bạn có thể hỏi chi tiết hơn về *quy trình sản xuất*, *hướng dẫn bảo quản*, hoặc *thông tin nông trại* của lô này.`
      );
    }

    return {
      inScope: true,
      sources,
      answer: parts.join('\n\n'),
    };
  }

  // Case D: Safety / certification question without a specific batch
  if (isSafetyCertQuery) {
    const matchedProd = entities.matchedProducts[0];
    if (matchedProd) {
      sources.push({ type: 'product', label: `${matchedProd.name} - ${matchedProd.farm_name}` });
      return {
        inScope: true,
        sources,
        answer:
          `Theo hồ sơ công bố trên hệ thống, **${matchedProd.name}** của **${matchedProd.farm_name}** (${matchedProd.farm_province}) có khai báo tiêu chuẩn: **${matchedProd.certification || 'Đang cập nhật'}**.\n\n` +
          `*Lưu ý:* Trợ lý AI **không thể tự khẳng định hay cấp chứng nhận an toàn thực phẩm tuyệt đối** ngoài dữ liệu do đơn vị sản xuất đã khai báo. Bạn vui lòng quét mã QR trên từng lô cụ thể để xem đầy đủ nhật ký canh tác đã chốt và ${buildContactHint({ name: matchedProd.farm_name, phone: matchedProd.farm_phone })}`,
      };
    }
    return {
      inScope: true,
      sources: [{ type: 'policy', label: 'Quy định quản trị AI D4T' }],
      answer:
        'Trợ lý AI **không được phép tự khẳng định hay bảo chứng chứng nhận an toàn thực phẩm** ngoài dữ liệu đã được đơn vị sản xuất công bố trên hệ thống. Bạn hãy quét mã QR hoặc cung cấp mã lô (`D4T-...`) để tôi tra cứu đúng chứng nhận và nhật ký canh tác đã khai báo của lô đó.',
    };
  }

  // Case E: Matched a product or farm in the database (without explicit traceCode)
  if (entities.matchedProducts.length > 0 && !intents.qrGuide && !intents.reportGuide && !intents.lockRule) {
    const prod = entities.matchedProducts[0];
    sources.push({ type: 'product', label: `${prod.name} (${prod.farm_name})` });

    const parts = [];
    if (intents.origin || intents.certification) {
      parts.push(
        `**Thông tin nguồn gốc ${prod.name}:**\n` +
          `- **Đơn vị sản xuất:** ${prod.farm_name}\n` +
          `- **Địa chỉ:** ${prod.farm_address}, ${prod.farm_province}\n` +
          `- **Diện tích:** ${prod.area_hectares ? `${prod.area_hectares} ha` : 'Chưa cập nhật'}\n` +
          `- **Chứng nhận công bố:** ${prod.certification || 'Chưa cập nhật'}\n` +
          `- **Liên hệ:** ${prod.farm_phone || 'Chưa cập nhật'}`
      );
    }
    if (intents.storageUsage) {
      parts.push(
        `**Hướng dẫn bảo quản & sử dụng ${prod.name}:**\n` +
          `- **Bảo quản:** ${prod.storage_guide || 'Chưa cập nhật trong hồ sơ sản phẩm.'}\n` +
          `- **Cách dùng:** ${prod.usage_guide || 'Chưa cập nhật trong hồ sơ sản phẩm.'}`
      );
      if (knowledgeHits.length > 0) {
        sources.push({ type: 'knowledge', label: knowledgeHits[0].title });
      }
    }
    if (parts.length === 0) {
      parts.push(
        `**${prod.name}**${prod.variety ? ` (giống ${prod.variety})` : ''} — thuộc **${prod.farm_name}** (${prod.farm_province}):\n` +
          `- **Mô tả:** ${prod.description || 'Nông sản truy xuất nguồn gốc trên hệ thống D4T.'}\n` +
          `- **Chứng nhận công bố:** ${prod.certification || 'Đang cập nhật'}\n` +
          `- **Bảo quản:** ${prod.storage_guide || 'Đang cập nhật'}`
      );
    }

    if (entities.sampleBatches.length > 0) {
      const batchLines = entities.sampleBatches
        .map((b) => `\`${b.trace_code}\` (thu hoạch ${formatDateVN(b.harvest_date)}, ${BATCH_STATUS_LABELS[b.status] || b.status})`)
        .join('; ');
      parts.push(`**Các lô hàng gần đây của sản phẩm này:** ${batchLines}. Bạn có thể gửi mã lô cụ thể để xem chi tiết nhật ký 6 giai đoạn.`);
    }

    return { inScope: true, sources, answer: parts.join('\n\n') };
  }

  // Case F: Matched a farm/province
  if (entities.matchedFarms.length > 0 && !intents.qrGuide && !intents.lockRule) {
    const farm = entities.matchedFarms[0];
    const farmProducts = entities.allProducts.filter((p) => p.farm_id === farm.id);
    sources.push({ type: 'farm', label: `${farm.name} (${farm.province})` });

    const prodNames = farmProducts.map((p) => p.name).join(', ') || 'Đang cập nhật';
    return {
      inScope: true,
      sources,
      answer:
        `**Hồ sơ ${farm.name}:**\n` +
        `- **Địa chỉ:** ${farm.address}, ${farm.province}\n` +
        `- **Diện tích:** ${farm.area_hectares ? `${farm.area_hectares} ha` : 'Chưa cập nhật'}\n` +
        `- **Chứng nhận công bố:** ${farm.certification || 'Chưa cập nhật'}\n` +
        `- **Hotline công khai:** ${farm.phone || 'Chưa cập nhật'}\n` +
        `- **Nông sản đang truy xuất:** ${prodNames}`,
    };
  }

  // Case G: Knowledge base match (QR guide, storage tips, lock rules, reporting, farming process)
  if (knowledgeHits.length > 0) {
    const top = knowledgeHits[0];
    sources.push({ type: 'knowledge', label: top.title });
    return {
      inScope: true,
      sources,
      answer: `**${top.title}**\n\n${top.content}`,
    };
  }

  // Case H: Catalog listing
  if (intents.catalog) {
    sources.push({ type: 'catalog', label: 'Danh mục nông sản hệ thống D4T' });
    const prodList = entities.allProducts
      .slice(0, 10)
      .map((p) => `- **${p.name}** (${p.farm_name} — ${p.farm_province})`)
      .join('\n');
    return {
      inScope: true,
      sources,
      answer: `Hệ thống truy xuất nguồn gốc D4T hiện đang công bố **${entities.allProducts.length} sản phẩm** từ **${entities.allFarms.length} nông trại/HTX**:\n${prodList}\n\nBạn có thể nhấn vào mục **Tra cứu** hoặc gửi tên nông sản / mã lô \`D4T-...\` để tôi cung cấp thông tin chi tiết.`,
    };
  }

  // Case I: Greeting
  if (intents.greeting) {
    return {
      inScope: true,
      sources: [{ type: 'system', label: 'Trợ lý Truy xuất Nông sản D4T' }],
      answer:
        'Xin chào! Tôi là **Trợ lý AI Truy xuất Nguồn gốc Nông sản D4T**. Tôi chỉ trả lời dựa trên dữ liệu truy xuất đã công bố trong hệ thống, bao gồm:\n- Nguồn gốc nông trại/HTX, ngày thu hoạch, hạn sử dụng và nhật ký 6 giai đoạn của từng lô hàng\n- Hướng dẫn bảo quản và sử dụng nông sản\n- Cách quét mã QR, tra cứu mã lô và gửi báo cáo nghi vấn\n\nBạn muốn tra cứu lô hàng hoặc nông sản nào?',
    };
  }

  // Case J: In-scope question but no matching data found
  const looksInScope = IN_SCOPE_HINTS.some((hint) => normQ.includes(hint));
  if (looksInScope) {
    return {
      inScope: true,
      sources: [],
      answer:
        'Hiện tại hệ thống chưa tìm thấy dữ liệu khớp với câu hỏi của bạn. Bạn vui lòng cung cấp rõ **mã lô truy xuất** (ví dụ `D4T-XHL-...`) hoặc **tên nông sản / nông trại** cụ thể trên hệ thống để tôi tra cứu chính xác, hoặc liên hệ trực tiếp nhà sản xuất để được giải đáp thêm.',
    };
  }

  // Fallback: Out of scope
  return {
    inScope: false,
    sources: [],
    answer:
      'Xin lỗi, câu hỏi này nằm ngoài phạm vi hỗ trợ của **Trợ lý Truy xuất Nguồn gốc Nông sản D4T**. Tôi chỉ hỗ trợ tra cứu thông tin lô nông sản, hồ sơ nông trại/HTX, nhật ký sản xuất, hướng dẫn bảo quản/sử dụng và cách quét mã QR. Bạn vui lòng đặt câu hỏi liên quan đến nông sản trên hệ thống nhé!',
  };
}

// Optional free local Ollama / Gemini Free Tier enhancer (only invoked if explicitly configured in .env)
async function maybeEnhanceWithExternalFreeLLM({ question, draftAnswer, sources, batchContext }) {
  const provider = env.llm.provider;
  if (provider === 'local_grounded') {
    return { text: draftAnswer, provider: 'local_grounded' };
  }

  // Build strictly PII-free public context
  const safeContext = [
    `Dữ liệu công bố từ hệ thống:\n${draftAnswer}`,
    batchContext
      ? `Mã lô công khai: ${batchContext.batch.trace_code}, Sản phẩm: ${batchContext.batch.product_name}, Nông trại: ${batchContext.batch.farm_name} (${batchContext.batch.farm_province}).`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const systemInstruction =
    'Bạn là trợ lý truy xuất nguồn gốc nông sản D4T. Chỉ được trả lời bằng tiếng Việt ngắn gọn, tự nhiên, DỰA HOÀN TOÀN vào dữ liệu công bố được cung cấp dưới đây. Không bịa thêm số liệu, không tư vấn y tế, không khẳng định chứng nhận an toàn thực phẩm ngoài dữ liệu đã khai báo, không tiết lộ thông tin cá nhân.';

  try {
    if (provider === 'ollama') {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const resp = await fetch(`${env.llm.ollamaBaseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: env.llm.ollamaModel,
          prompt: `${systemInstruction}\n\n${safeContext}\n\nCâu hỏi người dùng: ${question}\nTrả lời:`,
          stream: false,
        }),
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const json = await resp.json();
        if (json && typeof json.response === 'string' && json.response.trim().length > 10) {
          return { text: json.response.trim(), provider: `ollama:${env.llm.ollamaModel}` };
        }
      }
    }

    if (provider === 'gemini' && env.llm.geminiApiKey) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        env.llm.geminiModel
      )}:generateContent?key=${encodeURIComponent(env.llm.geminiApiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\n${safeContext}\n\nCâu hỏi: ${question}` }],
            },
          ],
        }),
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const json = await resp.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim().length > 10) {
          return { text: text.trim(), provider: `gemini:${env.llm.geminiModel}` };
        }
      }
    }
  } catch {
    // Graceful fallback to local_grounded (100% free & always available)
  }

  return { text: draftAnswer, provider: 'local_grounded', sources };
}

async function askChatbot({ message, traceCode = null, sessionId = 'guest' }) {
  const startMs = Date.now();
  const cleanQuestion = String(message || '').trim();
  const normQ = normalizeText(cleanQuestion);

  let answer = '';
  let sources = [];
  let inScope = true;
  let resolvedBatchId = null;
  let resolvedTraceCode = traceCode ? String(traceCode).trim().toUpperCase() : null;
  let providerUsed = 'local_grounded';
  const toolCalls = [];

  // 1. Privacy / PII guardrail
  if (PRIVACY_PATTERNS.some((re) => re.test(normQ))) {
    inScope = false;
    answer =
      'Vì lý do bảo mật và quyền riêng tư, Trợ lý AI **không có quyền truy cập hoặc cung cấp thông tin cá nhân, email tài khoản, mật khẩu hay dữ liệu nội bộ của người dùng**. Tôi chỉ có thể cung cấp thông tin truy xuất nguồn gốc công khai của lô hàng và nông trại/HTX.';
    sources = [{ type: 'policy', label: 'Chính sách bảo vệ dữ liệu cá nhân' }];
  }
  // 2. Medical / treatment guardrail
  else if (MEDICAL_PATTERNS.some((re) => re.test(normQ))) {
    inScope = false;
    answer =
      'Xin lỗi, Trợ lý AI **không cung cấp tư vấn y tế, chẩn đoán hay khẳng định công dụng chữa bệnh** của nông sản. Tôi chỉ hỗ trợ thông tin truy xuất nguồn gốc, quy trình sản xuất và cách bảo quản thực phẩm thông thường. Với các vấn đề sức khỏe hoặc bệnh lý, bạn vui lòng tham khảo ý kiến bác sĩ hoặc chuyên gia dinh dưỡng.';
    sources = [{ type: 'policy', label: 'Giới hạn quản trị AI - Không tư vấn y tế' }];
  } else {
    // 3. Grounded Tool Calling first so newly-added DB products/farms are always recognized as in-scope
    const codeInMessage = cleanQuestion.match(TRACE_CODE_REGEX)?.[1]?.toUpperCase() || null;
    const activeTraceCode = codeInMessage || resolvedTraceCode;

    toolCalls.push({ tool: 'findEntitiesInQuestion', args: { query: normQ } });
    const entities = await toolFindEntitiesInQuestion(normQ, cleanQuestion);

    const hasMatchedEntity =
      entities.matchedProducts.length > 0 || entities.matchedFarms.length > 0;

    // 4. Explicit out-of-scope guardrail (only if no DB entity matched & no agricultural hint & no explicit trace code in message)
    if (
      OUT_OF_SCOPE_PATTERNS.some((re) => re.test(normQ)) &&
      !hasMatchedEntity &&
      !codeInMessage &&
      !IN_SCOPE_HINTS.some((h) => normQ.includes(h))
    ) {
      inScope = false;
      answer =
        'Xin lỗi, câu hỏi này nằm ngoài phạm vi hỗ trợ của **Trợ lý Truy xuất Nguồn gốc Nông sản D4T**. Tôi chỉ hỗ trợ tra cứu thông tin lô hàng, nông trại/HTX, nhật ký sản xuất, hướng dẫn bảo quản/sử dụng và cách quét mã QR.';
      sources = [{ type: 'policy', label: 'Phạm vi hỗ trợ D4T' }];
    } else {
      let batchContext = null;
      let missingTraceCode = null;
      if (activeTraceCode) {
        toolCalls.push({ tool: 'lookupBatchByTraceCode', args: { traceCode: activeTraceCode } });
        batchContext = await toolLookupBatchByTraceCode(activeTraceCode);
        if (batchContext) {
          resolvedBatchId = batchContext.batch.id;
          resolvedTraceCode = batchContext.batch.trace_code;
        } else if (activeTraceCode) {
          missingTraceCode = activeTraceCode;
        }
      }

      toolCalls.push({ tool: 'searchKnowledgeBase', args: { query: normQ } });
      const knowledgeHits = await toolSearchKnowledgeBase(normQ);

      const isSafetyCertQuery = SAFETY_CERT_ASSERTION_PATTERNS.some((re) => re.test(normQ));

      // If user is on a trace page (e.g., Mango) but explicitly asks about a DIFFERENT product (e.g., Durian/Dragonfruit/Pomelo) without citing the current trace code, switch focus to the asked product
      let effectiveBatchContext = batchContext;
      if (
        batchContext &&
        !codeInMessage &&
        entities.matchedProducts.length > 0 &&
        entities.matchedProducts[0].id !== batchContext.batch.product_id
      ) {
        effectiveBatchContext = null;
        resolvedBatchId = null;
        resolvedTraceCode = null;
      }

      const composed = composeGroundedAnswer({
        question: cleanQuestion,
        normQ,
        batchContext: effectiveBatchContext,
        missingTraceCode,
        entities,
        knowledgeHits,
        isSafetyCertQuery,
      });

      inScope = composed.inScope;
      sources = composed.sources;

      if (inScope && env.llm.provider !== 'local_grounded') {
        const enhanced = await maybeEnhanceWithExternalFreeLLM({
          question: cleanQuestion,
          draftAnswer: composed.answer,
          sources,
          batchContext: effectiveBatchContext,
        });
        answer = enhanced.text;
        providerUsed = enhanced.provider;
      } else {
        answer = composed.answer;
      }
    }
  }

  const responseTimeMs = Math.max(1, Date.now() - startMs);

  // 5. Persist conversation log in chatbot_logs
  await db.execute(
    `INSERT INTO chatbot_logs (session_id, batch_id, trace_code, question, answer, sources_json, provider, response_time_ms, in_scope, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      String(sessionId || 'guest').slice(0, 100),
      resolvedBatchId,
      resolvedTraceCode,
      cleanQuestion,
      answer,
      JSON.stringify(sources),
      providerUsed,
      responseTimeMs,
      inScope ? 1 : 0,
      nowSqlTimestamp(),
    ]
  );

  return {
    answer,
    sources,
    in_scope: inScope,
    provider: providerUsed,
    response_time_ms: responseTimeMs,
    trace_code: resolvedTraceCode,
    tool_calls: toolCalls,
  };
}

module.exports = {
  isChatbotEnabled,
  askChatbot,
};
