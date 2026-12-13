import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Tractor,
  Package,
  QrCode,
  Eye,
  FileSpreadsheet,
  Loader2,
  TrendingUp,
  ArrowRight,
  Flag,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api, downloadProtectedFile, unwrap } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ErrorState, PageHeader, SmartImage } from '../../components/common/UI';
import {
  formatNumber,
  getBatchStatusInfo,
  getErrorMessage,
} from '../../utils/format';

const PERIODS = [
  { key: 'day', label: 'Theo ngày' },
  { key: 'week', label: 'Theo tuần' },
  { key: 'month', label: 'Theo tháng' },
];

const PIE_COLORS = ['#15803d', '#d97706', '#0284c7', '#10b981', '#dc2626', '#78716c'];

export default function DashboardOverviewPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [period, setPeriod] = useState('day');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = useCallback(async (selectedPeriod) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics/overview', { params: { period: selectedPeriod } });
      setData(unwrap(res));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải dữ liệu thống kê.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(period);
  }, [period, loadAnalytics]);

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      await downloadProtectedFile(
        `/analytics/export.xlsx?period=${period}`,
        `BaoCao-TruyXuat-D4T-${period}-${dateStr}.xlsx`
      );
      toast.success('Đã xuất file báo cáo Excel (.xlsx) thành công.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xuất file Excel.'));
    } finally {
      setExporting(false);
    }
  };

  const summary = data?.summary || data?.totals || data?.overview || data || {};
  const scanSeriesRaw =
    data?.scan_series || data?.scans_by_period || data?.scans_chart || data?.timeline || [];
  const scanSeries = scanSeriesRaw.map((item) => ({
    label: item.label || item.period || item.date || item.bucket || '',
    scans: Number(item.scans ?? item.count ?? item.total ?? 0),
  }));

  const statusRaw =
    data?.status_distribution || data?.batches_by_status || data?.status_breakdown || [];
  const statusData = statusRaw.map((item) => {
    const info = getBatchStatusInfo(item.status || item.name);
    return {
      name: info.label,
      value: Number(item.count ?? item.value ?? item.total ?? 0),
    };
  });

  const topProducts = data?.top_products || data?.top_scanned_products || [];

  const kpis = [
    {
      label: isAdmin ? 'Tổng nông trại / HTX' : 'Nông trại của tôi',
      value: summary.total_farms ?? summary.farms ?? 0,
      icon: Tractor,
      bg: 'bg-brand-50 text-brand-700',
      to: '/dashboard/farms',
    },
    {
      label: isAdmin ? 'Tổng sản phẩm' : 'Sản phẩm của tôi',
      value: summary.total_products ?? summary.products ?? 0,
      icon: Package,
      bg: 'bg-harvest-50 text-harvest-700',
      to: '/dashboard/products',
    },
    {
      label: isAdmin ? 'Tổng lô hàng QR' : 'Lô hàng đã tạo',
      value: summary.total_batches ?? summary.batches ?? 0,
      icon: QrCode,
      bg: 'bg-sky-50 text-sky-700',
      to: '/dashboard/batches',
    },
    {
      label: 'Tổng lượt quét QR',
      value: summary.total_scans ?? summary.total_qr_scans ?? summary.scans ?? 0,
      icon: Eye,
      bg: 'bg-emerald-50 text-emerald-700',
      to: '/dashboard/batches',
    },
  ];

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Tổng quan hệ thống D4T AgriTrace' : 'Bảng điều khiển Nhà sản xuất'}
        subtitle="Theo dõi lượt quét mã QR, tiến độ lô hàng và xuất báo cáo thống kê Excel"
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="inline-flex rounded-xl border border-earth-200 bg-white p-1 shadow-sm"
              role="group"
              aria-label="Chọn kỳ thống kê"
            >
              {PERIODS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPeriod(p.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    period === p.key
                      ? 'bg-brand-700 text-white'
                      : 'text-earth-600 hover:bg-earth-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exporting}
              className="btn-accent"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
              Xuất báo cáo Excel
            </button>
          </div>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={() => loadAnalytics(period)} />
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card h-28 animate-pulse bg-white p-5" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="card h-80 animate-pulse lg:col-span-8" />
            <div className="card h-80 animate-pulse lg:col-span-4" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Link
                  key={kpi.label}
                  to={kpi.to}
                  className="card group flex items-center justify-between p-5 transition-all hover:border-brand-300 hover:shadow-card"
                >
                  <div>
                    <p className="text-xs font-semibold text-earth-500">{kpi.label}</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-earth-900 sm:text-3xl">
                      {formatNumber(kpi.value)}
                    </p>
                  </div>
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${kpi.bg}`}>
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* QR Scans Trend */}
            <div className="card p-5 lg:col-span-8">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-earth-900">
                    <TrendingUp className="h-4 w-4 text-brand-700" aria-hidden="true" />
                    Biểu đồ lượt quét mã QR ({PERIODS.find((p) => p.key === period)?.label})
                  </h2>
                  <p className="text-xs text-earth-500">
                    Thống kê số lượt người tiêu dùng truy xuất thực tế
                  </p>
                </div>
              </div>

              {scanSeries.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-earth-400">
                  Chưa có dữ liệu lượt quét trong kỳ này.
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={scanSeries} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="scanFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#15803d" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#15803d" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#57534e' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#57534e' }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #d6d3d1',
                          fontSize: '12px',
                        }}
                        formatter={(val) => [`${val} lượt quét`, 'Lượt quét']}
                      />
                      <Area
                        type="monotone"
                        dataKey="scans"
                        stroke="#15803d"
                        strokeWidth={2.5}
                        fill="url(#scanFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Batch Status Pie Chart */}
            <div className="card p-5 lg:col-span-4">
              <h2 className="text-base font-bold text-earth-900">Phân bố trạng thái lô</h2>
              <p className="mb-4 text-xs text-earth-500">Tỷ lệ các lô hàng theo tiến độ chuỗi cung ứng</p>

              {statusData.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-earth-400">
                  Chưa có dữ liệu lô hàng.
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="44%"
                        innerRadius={48}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {statusData.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => [`${val} lô`, 'Số lượng']} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Top Scanned Products + Quick Links */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="card p-5 lg:col-span-8">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-earth-900">
                    Top nông sản được quét mã QR nhiều nhất
                  </h2>
                  <p className="text-xs text-earth-500">
                    Xếp hạng theo tổng lượt truy xuất từ người tiêu dùng
                  </p>
                </div>
                <Link
                  to="/dashboard/batches"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                >
                  Xem lô hàng
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {topProducts.length === 0 ? (
                <p className="py-8 text-center text-sm text-earth-400">Chưa có thống kê sản phẩm.</p>
              ) : (
                <div className="space-y-3">
                  {topProducts.slice(0, 6).map((prod, idx) => {
                    const maxScans = Math.max(
                      ...topProducts.map((p) => Number(p.total_scans ?? p.scans ?? p.scan_count ?? 1)),
                      1
                    );
                    const val = Number(prod.total_scans ?? prod.scans ?? prod.scan_count ?? 0);
                    const pct = Math.min(100, Math.round((val / maxScans) * 100));

                    return (
                      <div
                        key={prod.id || prod.product_id || idx}
                        className="flex items-center gap-3.5 rounded-xl border border-earth-100 bg-earth-50/60 p-3"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-xs font-extrabold text-brand-800">
                          #{idx + 1}
                        </span>
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-earth-100">
                          <SmartImage
                            src={prod.image_url}
                            alt={prod.name || prod.product_name}
                            className="h-full w-full object-cover"
                            containerClassName="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-earth-900">
                              {prod.name || prod.product_name}
                            </p>
                            <span className="shrink-0 text-xs font-bold text-brand-800">
                              {formatNumber(val)} lượt
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-earth-200">
                            <div
                              className="h-full rounded-full bg-brand-600 transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card flex flex-col justify-between p-5 lg:col-span-4">
              <div>
                <h2 className="text-base font-bold text-earth-900">Tình trạng vận hành</h2>
                <p className="mt-1 text-xs text-earth-500">
                  Theo dõi nhanh các cảnh báo và truy cập công cụ xử lý
                </p>

                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-harvest-200 bg-harvest-50/70 p-3.5">
                    <div className="flex items-center gap-2.5">
                      <Flag className="h-5 w-5 text-harvest-700" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-medium text-earth-600">Báo cáo nghi vấn</p>
                        <p className="text-lg font-extrabold text-earth-900">
                          {formatNumber(summary.open_reports ?? summary.pending_reports ?? summary.total_reports ?? 0)}
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/dashboard/reports"
                      className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-harvest-700 shadow-sm hover:bg-harvest-100"
                    >
                      Xử lý
                    </Link>
                  </div>

                  <div className="rounded-xl border border-earth-200 bg-earth-50 p-3.5 text-xs leading-relaxed text-earth-600">
                    <p className="font-semibold text-earth-900">Mẹo vận hành nhanh:</p>
                    <p className="mt-1">
                      Sau khi hoàn tất nhật ký 6 giai đoạn cho mỗi lô, hãy bấm{' '}
                      <strong className="text-brand-800">Chốt nhật ký</strong> và in tem QR dạng PDF để dán lên bao bì nông sản.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <Link to="/dashboard/batches" className="btn-primary py-2 text-xs">
                  Quản lý lô
                </Link>
                <Link to="/dashboard/products" className="btn-secondary py-2 text-xs">
                  Sản phẩm
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
