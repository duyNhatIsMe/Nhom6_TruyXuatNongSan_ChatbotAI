// Helper utilities for formatting dates, numbers, statuses, stages, and bilingual VI/EN labels

export function formatDate(value, lang = 'vi') {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTime(value, lang = 'vi') {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatNumber(value, lang = 'vi') {
  if (value === null || value === undefined || value === '') return '0';
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return num.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
}

export function toInputDate(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function toInputDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const BATCH_STATUSES = {
  dang_canh_tac: {
    vi: 'Đang canh tác',
    en: 'Cultivating',
    color: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
  },
  da_thu_hoach: {
    vi: 'Đã thu hoạch',
    en: 'Harvested',
    color: 'bg-harvest-50 text-harvest-700 border-harvest-200',
    dot: 'bg-harvest-500',
  },
  dang_phan_phoi: {
    vi: 'Đang phân phối',
    en: 'Distributing',
    color: 'bg-brand-50 text-brand-800 border-brand-200',
    dot: 'bg-brand-600',
  },
  hoan_thanh: {
    vi: 'Hoàn thành',
    en: 'Completed',
    color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  tam_dung: {
    vi: 'Tạm dừng',
    en: 'Suspended',
    color: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
  },
};

export const PRODUCTION_STAGES = [
  {
    key: 'gieo_trong',
    order: 1,
    vi: 'Gieo trồng',
    en: 'Sowing & Planting',
    badge: 'bg-lime-50 text-lime-800 border-lime-200',
  },
  {
    key: 'cham_soc',
    order: 2,
    vi: 'Chăm sóc',
    en: 'Cultivation & Care',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    key: 'thu_hoach',
    order: 3,
    vi: 'Thu hoạch',
    en: 'Harvesting',
    badge: 'bg-harvest-50 text-harvest-700 border-harvest-200',
  },
  {
    key: 'so_che',
    order: 4,
    vi: 'Sơ chế & Đóng gói',
    en: 'Processing & Packaging',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    key: 'van_chuyen',
    order: 5,
    vi: 'Vận chuyển',
    en: 'Transportation',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  {
    key: 'phan_phoi',
    order: 6,
    vi: 'Phân phối',
    en: 'Distribution',
    badge: 'bg-brand-50 text-brand-800 border-brand-200',
  },
];

export const STAGE_MAP = Object.fromEntries(PRODUCTION_STAGES.map((s) => [s.key, s]));

export const REPORT_STATUSES = {
  moi: { vi: 'Mới tiếp nhận', en: 'New', color: 'bg-red-50 text-red-700 border-red-200' },
  dang_xu_ly: { vi: 'Đang xử lý', en: 'In Progress', color: 'bg-harvest-50 text-harvest-700 border-harvest-200' },
  da_xu_ly: { vi: 'Đã xử lý', en: 'Resolved', color: 'bg-brand-50 text-brand-800 border-brand-200' },
  tu_choi: { vi: 'Từ chối', en: 'Rejected', color: 'bg-earth-100 text-earth-700 border-earth-300' },
};

export const ROLE_LABELS = {
  ADMIN: { vi: 'Quản trị viên', color: 'bg-purple-50 text-purple-800 border-purple-200' },
  PRODUCER: { vi: 'Nhà sản xuất / HTX', color: 'bg-brand-50 text-brand-800 border-brand-200' },
  CONSUMER: { vi: 'Người tiêu dùng', color: 'bg-earth-100 text-earth-700 border-earth-300' },
};

export function getBatchStatusInfo(status, lang = 'vi') {
  const info = BATCH_STATUSES[status] || {
    vi: status || 'Không rõ',
    en: status || 'Unknown',
    color: 'bg-earth-100 text-earth-700 border-earth-200',
    dot: 'bg-earth-400',
  };
  return { ...info, label: info[lang] || info.vi };
}

export function getStageInfo(stageKey, lang = 'vi') {
  const info = STAGE_MAP[stageKey] || {
    key: stageKey,
    order: 0,
    vi: stageKey || 'Khác',
    en: stageKey || 'Other',
    badge: 'bg-earth-100 text-earth-700 border-earth-200',
  };
  return { ...info, label: info[lang] || info.vi };
}

export function getReportStatusInfo(status, lang = 'vi') {
  const info = REPORT_STATUSES[status] || {
    vi: status || 'Không rõ',
    en: status || 'Unknown',
    color: 'bg-earth-100 text-earth-700 border-earth-200',
  };
  return { ...info, label: info[lang] || info.vi };
}

export function resolveImageUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return url.startsWith('/') ? url : `/${url}`;
}

export function getErrorMessage(err, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.') {
  if (!err) return fallback;
  const data = err.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data?.message) return data.message;
  if (data?.error) return typeof data.error === 'string' ? data.error : data.error.message || fallback;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors.map((e) => e.message || e.msg || String(e)).join(', ');
  }
  if (err.message) return err.message;
  return fallback;
}
