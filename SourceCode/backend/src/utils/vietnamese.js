const STAGE_ORDER = [
  'gieo_trong',
  'cham_soc',
  'thu_hoach',
  'so_che',
  'van_chuyen',
  'phan_phoi',
];

const STAGE_LABELS = {
  gieo_trong: 'Gieo trồng',
  cham_soc: 'Chăm sóc',
  thu_hoach: 'Thu hoạch',
  so_che: 'Sơ chế & Đóng gói',
  van_chuyen: 'Vận chuyển',
  phan_phoi: 'Phân phối',
};

const BATCH_STATUS_LABELS = {
  dang_canh_tac: 'Đang canh tác',
  da_thu_hoach: 'Đã thu hoạch',
  dang_phan_phoi: 'Đang phân phối',
  hoan_thanh: 'Hoàn thành',
  tam_dung: 'Tạm dừng',
};

const REPORT_STATUS_LABELS = {
  moi: 'Mới tiếp nhận',
  dang_xu_ly: 'Đang xác minh',
  da_xu_ly: 'Đã xử lý',
  tu_choi: 'Từ chối',
};

function removeVietnameseTones(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function normalizeText(str = '') {
  return removeVietnameseTones(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatDateVN(value) {
  if (!value) return 'Chưa cập nhật';
  const str = String(value);
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function nowSqlTimestamp() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

module.exports = {
  STAGE_ORDER,
  STAGE_LABELS,
  BATCH_STATUS_LABELS,
  REPORT_STATUS_LABELS,
  removeVietnameseTones,
  normalizeText,
  formatDateVN,
  nowSqlTimestamp,
};
