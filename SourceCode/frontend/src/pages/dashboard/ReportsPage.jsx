import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, ExternalLink, CheckCircle2, Loader2, Search } from 'lucide-react';
import { api, extractArray } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  TableSkeleton,
} from '../../components/common/UI';
import {
  formatDateTime,
  getErrorMessage,
  getReportStatusInfo,
  REPORT_STATUSES,
} from '../../utils/format';

export default function ReportsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ status: 'dang_xu_ly', resolution_note: '' });
  const [saving, setSaving] = useState(false);

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports', { params: { pageSize: 100 } });
      setReports(extractArray(res, ['reports', 'items']));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải danh sách báo cáo nghi vấn.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const openHandleModal = (rep) => {
    setSelected(rep);
    setForm({
      status: rep.status || 'dang_xu_ly',
      resolution_note: rep.resolution_note || '',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await api.patch(`/reports/${selected.id}`, {
        status: form.status,
        resolution_note: form.resolution_note.trim(),
      });
      toast.success('Đã cập nhật trạng thái xử lý báo cáo nghi vấn.');
      setSelected(null);
      loadReports();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể cập nhật báo cáo.'));
    } finally {
      setSaving(false);
    }
  };

  const filtered = reports.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const kw = search.toLowerCase();
    return (
      r.trace_code?.toLowerCase().includes(kw) ||
      r.product_name?.toLowerCase().includes(kw) ||
      r.reporter_name?.toLowerCase().includes(kw) ||
      r.reason?.toLowerCase().includes(kw)
    );
  });

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Quản lý Báo cáo nghi vấn toàn hệ thống' : 'Báo cáo nghi vấn thuộc lô của tôi'}
        subtitle="Tiếp nhận, xác minh và phản hồi nghi vấn từ người tiêu dùng về chất lượng / nguồn gốc lô hàng"
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-7">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã lô, tên sản phẩm, người báo cáo, lý do..."
            className="input-field pl-10"
          />
        </div>
        <div className="sm:col-span-5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Lọc trạng thái báo cáo"
            className="input-field"
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(REPORT_STATUSES).map(([key, val]) => (
              <option key={key} value={key}>
                {val.vi}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadReports} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="Không có báo cáo nghi vấn nào"
          description="Hiện tại chưa có phản ánh nghi vấn nào khớp với bộ lọc."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((rep) => {
            const statusInfo = getReportStatusInfo(rep.status);
            return (
              <div key={rep.id} className="card p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.color}`}
                      >
                        {statusInfo.label}
                      </span>
                      {rep.trace_code && (
                        <Link
                          to={`/trace/${rep.trace_code}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-earth-100 px-2 py-0.5 font-mono text-xs font-bold text-brand-800 hover:bg-brand-50"
                        >
                          {rep.trace_code}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                      {rep.product_name && (
                        <span className="text-xs font-semibold text-earth-700">
                          • {rep.product_name}
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-bold text-earth-900">{rep.reason}</h2>
                    <p className="text-sm leading-relaxed text-earth-700">{rep.description}</p>
                    <p className="text-xs text-earth-500">
                      Người gửi: <strong>{rep.reporter_name}</strong>
                      {rep.reporter_contact ? ` (${rep.reporter_contact})` : ''} •{' '}
                      {formatDateTime(rep.created_at)}
                    </p>

                    {rep.resolution_note && (
                      <div className="mt-2 rounded-xl border border-brand-200 bg-brand-50/70 px-3.5 py-2.5 text-xs text-brand-900">
                        <strong>Ghi chú xử lý:</strong> {rep.resolution_note}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openHandleModal(rep)}
                    className="btn-primary shrink-0 py-2 text-xs"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Cập nhật xử lý
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Xử lý báo cáo nghi vấn lô hàng"
        subtitle={selected ? `Mã lô: ${selected.trace_code || `#${selected.batch_id}`}` : ''}
        footer={
          <>
            <button type="button" onClick={() => setSelected(null)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" form="report-update-form" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Lưu kết quả xử lý
            </button>
          </>
        }
      >
        <form id="report-update-form" onSubmit={handleSave} className="space-y-4">
          <div className="rounded-xl bg-earth-50 p-3.5 text-xs text-earth-700">
            <p className="font-bold text-earth-900">{selected?.reason}</p>
            <p className="mt-1">{selected?.description}</p>
          </div>
          <div>
            <label htmlFor="rep-status" className="label-field">
              Trạng thái xử lý
            </label>
            <select
              id="rep-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="input-field"
            >
              {Object.entries(REPORT_STATUSES).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.vi}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-note" className="label-field">
              Ghi chú / Kết quả xác minh
            </label>
            <textarea
              id="rep-note"
              rows={4}
              value={form.resolution_note}
              onChange={(e) => setForm({ ...form, resolution_note: e.target.value })}
              placeholder="Ghi rõ kết quả đối chiếu nhật ký, biện pháp khắc phục..."
              className="input-field"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
