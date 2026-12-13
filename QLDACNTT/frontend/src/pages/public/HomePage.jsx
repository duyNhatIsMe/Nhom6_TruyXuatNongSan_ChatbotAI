import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  QrCode,
  ShieldCheck,
  Bot,
  MapPin,
  ArrowRight,
  Eye,
  Sprout,
  CheckCircle2,
  History,
  Trash2,
} from 'lucide-react';
import { api, unwrap } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { CardGridSkeleton, ErrorState, SmartImage } from '../../components/common/UI';
import QrScannerModal from '../../components/common/QrScannerModal';
import {
  formatDateTime,
  formatNumber,
  getBatchStatusInfo,
  getErrorMessage,
} from '../../utils/format';
import { clearRecentScans, getRecentScans } from '../../utils/recentScans';
import {
  translateFarm,
  translateProduct,
  translateProductName,
  translateProvince,
} from '../../utils/traceTranslate';

const HOME_COPY = {
  vi: {
    loadErr: 'Không thể tải dữ liệu trang chủ.',
    heroBadge: 'Nông sản Việt minh bạch • Quét QR không cần đăng nhập',
    heroTitle1: 'Truy xuất nguồn gốc nông sản sạch',
    heroTitle2: 'từ nông trại đến bàn ăn',
    heroSub:
      'Kiểm chứng nhật ký canh tác thực tế, nguồn gốc hợp tác xã và hỏi đáp tức thì cùng trợ lý AI trên từng lô nông sản Việt Nam.',
    searchPh: 'Nhập mã lô (VD: D4T-XHL-...) hoặc tên nông sản, nông trại...',
    searchAria: 'Tra cứu nhanh mã lô hoặc tên nông sản',
    searchBtn: 'Tra cứu ngay',
    scanQrBtn: 'Quét mã QR',
    sampleCodes: 'Thử mã lô mẫu:',
    statFarms: 'Nông trại / HTX',
    statProducts: 'Nông sản sạch',
    statBatches: 'Lô đã công bố',
    statScans: 'Lượt quét QR',
    heroCardCaption: 'Dữ liệu canh tác có hình ảnh xác thực từng giai đoạn',
    heroFallback: 'Minh bạch nguồn gốc từng lô nông sản Việt Nam',
    recentTitle: 'Lô hàng bạn đã quét gần đây',
    clearHistory: 'Xóa lịch sử',
    featuredEyebrow: 'Đặc sản vùng miền',
    featuredTitle: 'Nông sản tiêu biểu đang truy xuất',
    viewAllProducts: 'Xem tất cả nông sản',
    varietyLabel: 'Giống:',
    scanToSeeDetail: 'Quét QR để xem chi tiết',
    howEyebrow: 'Đơn giản & Nhanh chóng',
    howTitle: '3 bước kiểm chứng nông sản sạch bằng mã QR',
    steps: [
      {
        num: '01',
        icon: QrCode,
        title: 'Quét mã QR trên tem sản phẩm',
        desc: 'Dùng camera điện thoại quét mã QR in trên bao bì hoặc tải ảnh tem QR để mở khóa dữ liệu nguồn gốc điện tử.',
      },
      {
        num: '02',
        icon: ShieldCheck,
        title: 'Xem hành trình 6 giai đoạn',
        desc: 'Kiểm tra đầy đủ hồ sơ nông trại, chứng nhận VietGAP/GlobalGAP và nhật ký ảnh thật từ gieo trồng, chăm sóc đến phân phối.',
      },
      {
        num: '03',
        icon: Bot,
        title: 'Hỏi trợ lý AI & phản ánh nghi vấn',
        desc: 'Đặt câu hỏi trực tiếp cho trợ lý AI về lô hàng đang xem, cách bảo quản hoặc gửi báo cáo ngay nếu phát hiện bất thường.',
      },
    ],
    latestEyebrow: 'Cập nhật mới nhất',
    latestTitle: 'Lô hàng mới công bố truy xuất',
    advancedSearch: 'Tra cứu nâng cao',
    scansSuffix: 'lượt quét',
  },
  en: {
    loadErr: 'Unable to load homepage data.',
    heroBadge: 'Transparent Vietnamese Produce • Instant QR Scan Without Sign-In',
    heroTitle1: 'Clean agricultural traceability',
    heroTitle2: 'from farm to table',
    heroSub:
      'Verify real-world farming logs, cooperative origins, and ask our AI traceability assistant about every Vietnamese agricultural batch.',
    searchPh: 'Enter batch code (e.g. D4T-XHL-...) or produce / farm name...',
    searchAria: 'Quick search by batch code or produce name',
    searchBtn: 'Search Now',
    scanQrBtn: 'Scan QR',
    sampleCodes: 'Sample batch codes:',
    statFarms: 'Farms / Coops',
    statProducts: 'Clean Produce',
    statBatches: 'Published Batches',
    statScans: 'QR Scans',
    heroCardCaption: 'Verified farming logs with photographic evidence at every stage',
    heroFallback: 'Origin transparency for every Vietnamese agricultural batch',
    recentTitle: 'Recently Scanned Batches',
    clearHistory: 'Clear history',
    featuredEyebrow: 'Regional Specialties',
    featuredTitle: 'Featured Traceable Produce',
    viewAllProducts: 'View all produce',
    varietyLabel: 'Variety:',
    scanToSeeDetail: 'Scan QR for details',
    howEyebrow: 'Simple & Fast',
    howTitle: '3 Steps to Verify Clean Produce with QR Codes',
    steps: [
      {
        num: '01',
        icon: QrCode,
        title: 'Scan the QR code on the label',
        desc: 'Use your phone camera to scan the printed QR code on the packaging or upload a QR image to unlock electronic origin records.',
      },
      {
        num: '02',
        icon: ShieldCheck,
        title: 'Inspect the 6-stage journey',
        desc: 'Review farm profiles, VietGAP/GlobalGAP certifications, and real photo logs from planting and care to distribution.',
      },
      {
        num: '03',
        icon: Bot,
        title: 'Ask the AI Assistant & Report Issues',
        desc: 'Ask our AI assistant about batch origin and storage tips, or submit an issue report immediately if anything looks suspicious.',
      },
    ],
    latestEyebrow: 'Latest Releases',
    latestTitle: 'Recently Published Traceable Batches',
    advancedSearch: 'Advanced search',
    scansSuffix: 'scans',
  },
};

export default function HomePage() {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const t = HOME_COPY[lang] || HOME_COPY.vi;

  const [query, setQuery] = useState('');
  const [homeData, setHomeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [recentScans, setRecentScans] = useState(() => getRecentScans());

  const fetchHome = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/public/home');
      setHomeData(unwrap(res));
    } catch (err) {
      setError(getErrorMessage(err, HOME_COPY.vi.loadErr));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHome();
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      navigate('/search');
      return;
    }
    if (/^D4T-[A-Z0-9-]+$/i.test(q)) {
      navigate(`/trace/${encodeURIComponent(q.toUpperCase())}`);
    } else {
      navigate(`/search?q=${encodeURIComponent(q)}`);
    }
  };

  const stats = homeData?.stats || homeData?.overview || {};
  const products = homeData?.featured_products || homeData?.products || [];
  const latestBatches = homeData?.latest_batches || homeData?.batches || [];
  const farms = homeData?.farms || [];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-brand-100 bg-gradient-to-b from-brand-50/90 via-earth-50 to-earth-50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-800 shadow-sm">
                <Sprout className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                {t.heroBadge}
              </div>

              <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-earth-900 sm:text-4xl lg:text-5xl">
                {t.heroTitle1}{' '}
                <span className="text-brand-700">{t.heroTitle2}</span>
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-earth-600 sm:text-lg">
                {t.heroSub}
              </p>

              {/* Quick Search Box */}
              <form
                onSubmit={handleQuickSearch}
                className="mt-7 flex flex-col gap-2.5 rounded-2xl border border-earth-200 bg-white p-2 shadow-card sm:flex-row sm:items-center"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-earth-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.searchPh}
                    aria-label={t.searchAria}
                    className="w-full rounded-xl py-3 pl-11 pr-4 text-sm text-earth-900 placeholder:text-earth-400 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn-primary flex-1 py-3 sm:flex-none sm:px-5">
                    {t.searchBtn}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="btn-accent flex-1 py-3 sm:flex-none sm:px-5"
                  >
                    <QrCode className="h-4 w-4" />
                    {t.scanQrBtn}
                  </button>
                </div>
              </form>

              {/* Quick Demo Batch Chips */}
              {latestBatches.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-earth-600">
                  <span className="font-medium">{t.sampleCodes}</span>
                  {latestBatches.slice(0, 3).map((b) => (
                    <Link
                      key={b.id || b.trace_code}
                      to={`/trace/${b.trace_code}`}
                      className="rounded-full border border-brand-200 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-brand-800 transition-colors hover:bg-brand-50"
                    >
                      {b.trace_code}
                    </Link>
                  ))}
                </div>
              )}

              {/* Live Stats */}
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: t.statFarms, value: stats.total_farms ?? farms.length ?? 4 },
                  { label: t.statProducts, value: stats.total_products ?? products.length ?? 8 },
                  { label: t.statBatches, value: stats.total_batches ?? latestBatches.length ?? 32 },
                  { label: t.statScans, value: stats.total_scans ?? stats.total_qr_scans ?? 0 },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-earth-200/80 bg-white/90 px-4 py-3"
                  >
                    <p className="text-xl font-extrabold text-brand-800 sm:text-2xl">
                      {formatNumber(item.value, lang)}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-earth-600">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero Visual Showcase Card using Real Photos */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl border border-brand-200/70 bg-white p-4 shadow-card">
                <div className="grid grid-cols-2 gap-3">
                  {(products.slice(0, 4).length > 0 ? products.slice(0, 4) : []).map((prod, idx) => {
                    const tp = translateProduct(prod, lang);
                    const prov = translateProvince(prod.farm_province || prod.province, lang);
                    return (
                      <Link
                        key={prod.id || idx}
                        to={`/search?q=${encodeURIComponent(prod.name)}`}
                        className="group relative overflow-hidden rounded-2xl border border-earth-100 bg-earth-50"
                      >
                        <SmartImage
                          src={prod.image_url}
                          alt={tp.name}
                          className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-105 sm:h-40"
                          containerClassName="h-36 w-full sm:h-40"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-2.5 text-white">
                          <p className="truncate text-xs font-bold">{tp.name}</p>
                          <p className="truncate text-[10px] text-white/85">
                            {prov || translateFarm({ name: prod.farm_name }, lang).name || 'Vietnam'}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                  {!loading && products.length === 0 && (
                    <div className="col-span-2 flex h-72 flex-col items-center justify-center rounded-2xl bg-brand-50 p-6 text-center text-brand-800">
                      <QrCode className="h-12 w-12 text-brand-700" />
                      <p className="mt-3 text-sm font-semibold">{t.heroFallback}</p>
                    </div>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-brand-50 px-3.5 py-2.5 text-xs font-medium text-brand-900">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-brand-700" aria-hidden="true" />
                    {t.heroCardCaption}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl space-y-16 px-4 pt-12 sm:px-6 lg:px-8">
        {error && <ErrorState message={lang === 'en' ? t.loadErr : error} onRetry={fetchHome} />}

        {/* Recently Scanned Batches (from localStorage) */}
        {recentScans.length > 0 && (
          <section aria-labelledby="recent-scans-heading">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-brand-700" aria-hidden="true" />
                <h2
                  id="recent-scans-heading"
                  className="text-lg font-bold tracking-tight text-earth-900 sm:text-xl"
                >
                  {t.recentTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearRecentScans();
                  setRecentScans([]);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-earth-500 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t.clearHistory}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {recentScans.map((item) => {
                const name = translateProductName(item.product_name, lang) || item.trace_code;
                const farmName = translateFarm({ name: item.farm_name }, lang).name;
                return (
                  <Link
                    key={item.trace_code}
                    to={`/trace/${encodeURIComponent(item.trace_code)}?qr=${encodeURIComponent(item.qr)}`}
                    className="card group flex items-center gap-3.5 p-3.5 transition-all hover:border-brand-300 hover:shadow-card"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-earth-100">
                      <SmartImage
                        src={item.product_image}
                        alt={name}
                        className="h-full w-full object-cover"
                        containerClassName="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-earth-900 group-hover:text-brand-700">
                        {name}
                      </p>
                      <p className="truncate text-xs text-earth-500">{farmName}</p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="rounded bg-brand-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-800">
                          {item.trace_code}
                        </span>
                        <span className="text-[10px] text-earth-400">
                          {formatDateTime(item.scanned_at, lang)}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Featured Products */}
        <section aria-labelledby="featured-products-heading">
          <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand-700">
                {t.featuredEyebrow}
              </span>
              <h2
                id="featured-products-heading"
                className="mt-1 text-2xl font-bold tracking-tight text-earth-900"
              >
                {t.featuredTitle}
              </h2>
            </div>
            <Link
              to="/search"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800"
            >
              {t.viewAllProducts}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <CardGridSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {products.slice(0, 8).map((rawItem) => {
                const item = translateProduct(rawItem, lang);
                const prov = translateProvince(rawItem.farm_province || rawItem.province, lang);
                const farmName = translateFarm({ name: rawItem.farm_name }, lang).name;
                return (
                  <Link
                    key={rawItem.id}
                    to={
                      rawItem.sample_trace_code || rawItem.latest_trace_code
                        ? `/trace/${rawItem.sample_trace_code || rawItem.latest_trace_code}`
                        : `/search?q=${encodeURIComponent(rawItem.name)}`
                    }
                    className="card group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
                  >
                    <div className="relative h-48 overflow-hidden bg-earth-100">
                      <SmartImage
                        src={rawItem.image_url}
                        alt={item.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        containerClassName="h-full w-full"
                      />
                      {item.category && (
                        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-brand-800 shadow-sm">
                          {item.category}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="text-base font-bold text-earth-900 group-hover:text-brand-700">
                        {item.name}
                      </h3>
                      {item.variety && (
                        <p className="mt-0.5 text-xs font-medium text-earth-500">
                          {t.varietyLabel} {item.variety}
                        </p>
                      )}
                      <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-earth-600">
                        {item.description}
                      </p>
                      <div className="mt-3 flex items-center justify-between border-t border-earth-100 pt-3 text-xs text-earth-600">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                          <span className="truncate">{prov || farmName}</span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-700">
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.scanToSeeDetail}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* 3-Step QR Traceability Guide */}
        <section
          aria-labelledby="how-it-works-heading"
          className="rounded-3xl border border-brand-200/70 bg-white p-6 shadow-soft sm:p-10"
        >
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-700">
              {t.howEyebrow}
            </span>
            <h2
              id="how-it-works-heading"
              className="mt-1 text-2xl font-bold tracking-tight text-earth-900 sm:text-3xl"
            >
              {t.howTitle}
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {t.steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="relative rounded-2xl border border-earth-200/80 bg-earth-50/70 p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-700 text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="text-2xl font-extrabold text-brand-200">{step.num}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-earth-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-earth-600">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Latest Published Batches */}
        <section aria-labelledby="latest-batches-heading">
          <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-harvest-600">
                {t.latestEyebrow}
              </span>
              <h2
                id="latest-batches-heading"
                className="mt-1 text-2xl font-bold tracking-tight text-earth-900"
              >
                {t.latestTitle}
              </h2>
            </div>
            <Link
              to="/search"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800"
            >
              {t.advancedSearch}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <CardGridSkeleton count={6} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {latestBatches.slice(0, 6).map((batch) => {
                const statusInfo = getBatchStatusInfo(batch.status, lang);
                const prodName = translateProductName(batch.product_name, lang);
                const farmName = translateFarm({ name: batch.farm_name }, lang).name;
                return (
                  <Link
                    key={batch.id || batch.trace_code}
                    to={`/trace/${batch.trace_code}`}
                    className="card group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
                  >
                    <div className="flex gap-4 p-4">
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-earth-100">
                        <SmartImage
                          src={batch.product_image || batch.product_image_url || batch.image_url}
                          alt={prodName}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          containerClassName="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusInfo.color}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                          {statusInfo.label}
                        </span>
                        <h3 className="mt-1.5 truncate text-base font-bold text-earth-900 group-hover:text-brand-700">
                          {prodName}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-earth-600">{farmName}</p>
                        <p className="mt-1.5 inline-block rounded bg-earth-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-earth-800">
                          {batch.trace_code}
                        </p>
                      </div>
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-earth-100 bg-earth-50/70 px-4 py-2.5 text-xs text-earth-600">
                      <span className="flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5 text-earth-400" aria-hidden="true" />
                        {formatNumber(batch.qr_scan_count, lang)} {t.scansSuffix}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-brand-700">
                        <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.scanToSeeDetail}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <QrScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
}
