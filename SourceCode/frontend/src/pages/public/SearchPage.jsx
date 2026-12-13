import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Tag,
  Eye,
  QrCode,
  RotateCcw,
  ArrowRight,
  Award,
  History,
  Trash2,
} from 'lucide-react';
import { api, unwrap } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import {
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  SmartImage,
} from '../../components/common/UI';
import {
  formatDateTime,
  formatNumber,
  getBatchStatusInfo,
  getErrorMessage,
} from '../../utils/format';
import { clearRecentScans, getRecentScans } from '../../utils/recentScans';
import {
  translateCategory,
  translateFallbackText,
  translateFarm,
  translateProductName,
  translateProvince,
} from '../../utils/traceTranslate';

const SEARCH_COPY = {
  vi: {
    title: 'Tra cứu lô hàng & nông sản',
    subtitle: 'Tìm nhanh theo mã truy xuất (D4T-...), tên nông sản hoặc hợp tác xã / nông trại sản xuất.',
    searchPh: 'Mã lô, tên sản phẩm, nông trại...',
    searchAria: 'Từ khóa tra cứu',
    allProvinces: 'Tất cả tỉnh / thành',
    provinceAria: 'Lọc theo tỉnh thành',
    allCategories: 'Tất cả danh mục',
    categoryAria: 'Lọc theo danh mục',
    searchBtn: 'Tìm kiếm',
    resetAria: 'Đặt lại bộ lọc',
    certLabel: 'Chứng nhận:',
    certs: [
      { key: '', label: 'Tất cả chứng nhận' },
      { key: 'vietgap', label: 'VietGAP' },
      { key: 'globalgap', label: 'GlobalGAP' },
      { key: 'organic', label: 'Hữu cơ / Organic' },
      { key: 'utz', label: 'UTZ' },
    ],
    recentTitle: 'Lô hàng bạn đã quét gần đây',
    clearShort: 'Xóa',
    foundPrefix: 'Tìm thấy',
    foundSuffix: 'lô nông sản phù hợp',
    loadErr: 'Không thể tải danh sách tra cứu.',
    emptyTitle: 'Không tìm thấy lô nông sản phù hợp',
    emptyDesc: 'Hãy thử tìm bằng từ khóa khác (ví dụ: Xoài, Sầu riêng, Cà phê, Đà Lạt) hoặc xóa bớt bộ lọc.',
    emptyBtn: 'Xem toàn bộ lô hàng',
    scansSuffix: 'lượt quét',
    scanToSeeDetail: 'Quét QR để xem chi tiết',
  },
  en: {
    title: 'Search Batches & Produce',
    subtitle: 'Look up by traceability code (D4T-...), produce name, or farm / cooperative.',
    searchPh: 'Batch code, produce name, farm...',
    searchAria: 'Search keyword',
    allProvinces: 'All provinces',
    provinceAria: 'Filter by province',
    allCategories: 'All categories',
    categoryAria: 'Filter by category',
    searchBtn: 'Search',
    resetAria: 'Reset filters',
    certLabel: 'Certification:',
    certs: [
      { key: '', label: 'All Certifications' },
      { key: 'vietgap', label: 'VietGAP' },
      { key: 'globalgap', label: 'GlobalGAP' },
      { key: 'organic', label: 'Organic' },
      { key: 'utz', label: 'UTZ' },
    ],
    recentTitle: 'Recently Scanned Batches',
    clearShort: 'Clear',
    foundPrefix: 'Found',
    foundSuffix: 'matching produce batches',
    loadErr: 'Unable to load search results.',
    emptyTitle: 'No matching agricultural batches found',
    emptyDesc: 'Try another keyword (e.g., Mango, Durian, Coffee, Da Lat) or clear active filters.',
    emptyBtn: 'View all batches',
    scansSuffix: 'scans',
    scanToSeeDetail: 'Scan QR for details',
  },
};

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang } = useLanguage();
  const t = SEARCH_COPY[lang] || SEARCH_COPY.vi;

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [province, setProvince] = useState(searchParams.get('province') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [certFilter, setCertFilter] = useState('');
  const [recentScans, setRecentScans] = useState(() => getRecentScans());

  const [items, setItems] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runSearch = useCallback(async (params) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/public/search', { params: { ...params, pageSize: 50 } });
      const data = unwrap(res);
      const list = Array.isArray(data)
        ? data
        : data?.batches || data?.items || data?.results || [];
      setItems(list);

      const filterObj = res.data?.filters || data?.filters;
      if (Array.isArray(filterObj?.provinces)) {
        setProvinces(filterObj.provinces);
      } else if (Array.isArray(data?.provinces)) {
        setProvinces(data.provinces);
      } else if (list.length > 0 && provinces.length === 0) {
        const uniqueP = [...new Set(list.map((i) => i.farm_province || i.province).filter(Boolean))];
        if (uniqueP.length) setProvinces(uniqueP);
      }

      if (Array.isArray(filterObj?.categories)) {
        setCategories(filterObj.categories);
      } else if (Array.isArray(data?.categories)) {
        setCategories(data.categories);
      } else if (list.length > 0 && categories.length === 0) {
        const uniqueC = [...new Set(list.map((i) => i.product_category || i.category).filter(Boolean))];
        if (uniqueC.length) setCategories(uniqueC);
      }
    } catch (err) {
      setError(getErrorMessage(err, SEARCH_COPY.vi.loadErr));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const curQ = searchParams.get('q') || '';
    const curProv = searchParams.get('province') || '';
    const curCat = searchParams.get('category') || '';
    setQ(curQ);
    setProvince(curProv);
    setCategory(curCat);
    runSearch({
      ...(curQ ? { q: curQ } : {}),
      ...(curProv ? { province: curProv } : {}),
      ...(curCat ? { category: curCat } : {}),
    });
  }, [searchParams, runSearch]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const next = {};
    if (q.trim()) next.q = q.trim();
    if (province) next.province = province;
    if (category) next.category = category;
    setSearchParams(next);
  };

  const handleReset = () => {
    setQ('');
    setProvince('');
    setCategory('');
    setCertFilter('');
    setSearchParams({});
  };

  const visibleItems = items.filter((item) => {
    if (!certFilter) return true;
    const cert = String(item.farm_certification || item.certification || '').toLowerCase();
    if (certFilter === 'organic') {
      return cert.includes('organic') || cert.includes('hữu cơ') || cert.includes('huu co');
    }
    return cert.includes(certFilter);
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-earth-900 sm:text-3xl">
          {t.title}
        </h1>
        <p className="mt-1 text-sm text-earth-600">{t.subtitle}</p>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={handleSubmit}
        className="card mb-4 grid grid-cols-1 gap-3 p-4 md:grid-cols-12"
      >
        <div className="relative md:col-span-5">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.searchPh}
            aria-label={t.searchAria}
            className="input-field pl-10"
          />
        </div>

        <div className="relative md:col-span-3">
          <MapPin
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
            aria-hidden="true"
          />
          <select
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            aria-label={t.provinceAria}
            className="input-field pl-10"
          >
            <option value="">{t.allProvinces}</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {translateProvince(p, lang)}
              </option>
            ))}
          </select>
        </div>

        <div className="relative md:col-span-2">
          <Tag
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
            aria-hidden="true"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label={t.categoryAria}
            className="input-field pl-10"
          >
            <option value="">{t.allCategories}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {translateCategory(c, lang)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 md:col-span-2">
          <button type="submit" className="btn-primary flex-1">
            {t.searchBtn}
          </button>
          {(q || province || category || certFilter) && (
            <button
              type="button"
              onClick={handleReset}
              aria-label={t.resetAria}
              title={t.resetAria}
              className="btn-secondary px-3"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      {/* Quick Certification Filter Chips */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-earth-500">
          <Award className="h-3.5 w-3.5 text-harvest-600" aria-hidden="true" />
          {t.certLabel}
        </span>
        {t.certs.map((cf) => (
          <button
            key={cf.key || 'all'}
            type="button"
            onClick={() => setCertFilter(cf.key)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              certFilter === cf.key
                ? 'border-brand-700 bg-brand-700 text-white'
                : 'border-earth-200 bg-white text-earth-700 hover:border-brand-300 hover:bg-brand-50'
            }`}
          >
            {cf.label}
          </button>
        ))}
      </div>

      {/* Recently Scanned Batches */}
      {recentScans.length > 0 && (
        <section className="mb-7 rounded-2xl border border-brand-200/80 bg-brand-50/40 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-brand-900">
              <History className="h-4 w-4 text-brand-700" aria-hidden="true" />
              {t.recentTitle}
            </h2>
            <button
              type="button"
              onClick={() => {
                clearRecentScans();
                setRecentScans([]);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-earth-500 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.clearShort}
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {recentScans.map((item) => {
              const name = translateProductName(item.product_name, lang) || item.trace_code;
              return (
                <Link
                  key={item.trace_code}
                  to={`/trace/${encodeURIComponent(item.trace_code)}?qr=${encodeURIComponent(item.qr)}`}
                  className="flex w-64 shrink-0 items-center gap-2.5 rounded-xl border border-earth-200 bg-white p-2.5 shadow-sm transition-colors hover:border-brand-300"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-earth-100">
                    <SmartImage
                      src={item.product_image}
                      alt={name}
                      className="h-full w-full object-cover"
                      containerClassName="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-earth-900">{name}</p>
                    <p className="truncate font-mono text-[10px] font-semibold text-brand-700">
                      {item.trace_code}
                    </p>
                    <p className="text-[10px] text-earth-400">
                      {formatDateTime(item.scanned_at, lang)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Results Header */}
      {!loading && !error && (
        <div className="mb-4 flex items-center justify-between text-sm text-earth-600">
          <p>
            {t.foundPrefix} <strong className="text-earth-900">{visibleItems.length}</strong>{' '}
            {t.foundSuffix}
          </p>
        </div>
      )}

      {error ? (
        <ErrorState
          message={lang === 'en' ? t.loadErr : error}
          onRetry={() => runSearch({ q, province, category })}
        />
      ) : loading ? (
        <CardGridSkeleton count={6} />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={QrCode}
          title={t.emptyTitle}
          description={t.emptyDesc}
          action={
            <button type="button" onClick={handleReset} className="btn-primary">
              {t.emptyBtn}
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => {
            const statusInfo = getBatchStatusInfo(item.status, lang);
            const traceCode = item.trace_code;
            const prodName = translateProductName(item.product_name || item.name, lang);
            const catName = translateCategory(item.product_category || item.category, lang);
            const farmName = translateFarm({ name: item.farm_name }, lang).name;
            const provName = translateProvince(item.farm_province || item.province, lang);
            const certText = translateFallbackText(
              item.farm_certification || item.certification,
              lang
            );

            return (
              <Link
                key={item.id || traceCode}
                to={`/trace/${traceCode}`}
                className="card group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
              >
                <div className="relative h-48 overflow-hidden bg-earth-100">
                  <SmartImage
                    src={item.product_image || item.product_image_url || item.image_url}
                    alt={prodName}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    containerClassName="h-full w-full"
                  />
                  <span
                    className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border bg-white/95 px-2.5 py-1 text-[11px] font-semibold shadow-sm ${statusInfo.color}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                    {statusInfo.label}
                  </span>
                  {catName && (
                    <span className="absolute right-3 top-3 rounded-full bg-earth-900/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                      {catName}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-earth-900 group-hover:text-brand-700">
                      {prodName}
                    </h2>
                  </div>

                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-earth-600">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                    <span className="truncate">
                      {farmName}
                      {provName ? ` • ${provName}` : ''}
                    </span>
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-earth-100 px-2 py-1 font-mono text-xs font-semibold text-earth-800">
                      {traceCode}
                    </span>
                    {certText && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-harvest-50 px-2 py-1 text-[11px] font-semibold text-harvest-700">
                        <Award className="h-3 w-3" aria-hidden="true" />
                        {certText}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-earth-100 pt-3 text-xs text-earth-600">
                    <span className="flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5 text-earth-400" aria-hidden="true" />
                      {formatNumber(item.qr_scan_count, lang)} {t.scansSuffix}
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-brand-700">
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.scanToSeeDetail}
                      <ArrowRight className="ml-0.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
