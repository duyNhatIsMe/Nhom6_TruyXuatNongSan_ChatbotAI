import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Pencil,
  Trash2,
  QrCode,
  ClipboardList,
  ExternalLink,
  Search,
  Loader2,
  Eye,
} from 'lucide-react';
import { api, extractArray } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  SmartImage,
  TableSkeleton,
} from '../../components/common/UI';
import QrPrintModal from '../../components/qr/QrPrintModal';
import {
  BATCH_STATUSES,
  formatDate,
  formatNumber,
  getBatchStatusInfo,
  getErrorMessage,
  toInputDate,
} from '../../utils/format';

const EMPTY_FORM = {
  product_id: '',
  batch_number: '',
  harvest_date: '',
  expiry_date: '',
  quantity: '',
  unit: 'kg',
  status: 'dang_canh_tac',
  notes: '',
};

export default function BatchesPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [batches, setBatches] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [qrBatch, setQrBatch] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [batchRes, prodRes] = await Promise.all([
        api.get('/batches', { params: { pageSize: 100 } }),
        api.get('/products', { params: { pageSize: 100 } }),
      ]);
      setBatches(extractArray(batchRes, ['batches', 'items']));
      setProducts(extractArray(prodRes, ['products', 'items']));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải danh sách lô hàng.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    const today = new Date().toISOString().slice(0, 10);
    setForm({
      ...EMPTY_FORM,
      product_id: products[0]?.id ? String(products[0].id) : '',
      batch_number: `LO-${today.replace(/-/g, '')}-01`,
      harvest_date: today,
    });
    setModalOpen(true);
  };

  const openEdit = (batch) => {
    setEditing(batch);
    setForm({
      product_id: String(batch.product_id || ''),
      batch_number: batch.batch_number || '',
      harvest_date: toInputDate(batch.harvest_date),
      expiry_date: toInputDate(batch.expiry_date),
      quantity: batch.quantity ?? '',
      unit: batch.unit || 'kg',
      status: batch.status || 'dang_canh_tac',
      notes: batch.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.product_id || !form.batch_number.trim()) {
      toast.warning('Vui lòng chọn sản phẩm và nhập số lô.');
      return;
    }

    const selectedProd = products.find((p) => String(p.id) === String(form.product_id));
    setSaving(true);
    const payload = {
      ...form,
      product_id: Number(form.product_id),
      farm_id: selectedProd?.farm_id ? Number(selectedProd.farm_id) : undefined,
      quantity: form.quantity !== '' ? Number(form.quantity) : 0,
    };

    try {
      if (editing) {
        await api.put(`/batches/${editing.id}`, payload);
        toast.success('Đã cập nhật lô hàng.');
      } else {
        await api.post('/batches', payload);
        toast.success('Đã tạo lô hàng mới và sinh mã truy xuất QR.');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể lưu thông tin lô hàng.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/batches/${deleteTarget.id}`);
      toast.success(`Đã xóa lô hàng ${deleteTarget.trace_code}.`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xóa lô hàng này.'));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = batches.filter((b) => {
    if (statusFilter && b.status !== statusFilter) return false;
    if (productFilter && String(b.product_id) !== productFilter) return false;
    if (!search.trim()) return true;
    const kw = search.toLowerCase();
    return (
      b.trace_code?.toLowerCase().includes(kw) ||
      b.batch_number?.toLowerCase().includes(kw) ||
      b.product_name?.toLowerCase().includes(kw) ||
      b.farm_name?.toLowerCase().includes(kw)
    );
  });

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Quản lý toàn bộ Lô hàng & Mã QR' : 'Lô hàng & Nhật ký sản xuất'}
        subtitle="Tạo lô hàng mới, quản lý nhật ký 6 giai đoạn và in tem mã QR truy xuất nguồn gốc"
        actions={
          <button
            type="button"
            onClick={openCreate}
            disabled={products.length === 0}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Tạo lô hàng mới
          </button>
        }
      />

      {/* Filters */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã QR, số lô, tên sản phẩm..."
            className="input-field pl-10"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            aria-label="Lọc theo sản phẩm"
            className="input-field"
          >
            <option value="">Tất cả sản phẩm</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Lọc theo trạng thái"
            className="input-field"
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(BATCH_STATUSES).map(([key, val]) => (
              <option key={key} value={key}>
                {val.vi}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : loading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={QrCode}
          title="Chưa có lô hàng nào"
          description="Tạo lô hàng để tự động sinh mã truy xuất QR và ghi nhật ký sản xuất."
          action={
            products.length > 0 && (
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="h-4 w-4" />
                Tạo lô hàng đầu tiên
              </button>
            )
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-earth-200 bg-earth-50 text-xs font-semibold uppercase tracking-wider text-earth-500">
                  <th className="px-4 py-3.5">Sản phẩm & Nông trại</th>
                  <th className="px-4 py-3.5">Mã truy xuất</th>
                  <th className="px-4 py-3.5">Thu hoạch / HSD</th>
                  <th className="px-4 py-3.5">Sản lượng</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-center">Lượt quét</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-100">
                {filtered.map((batch) => {
                  const statusInfo = getBatchStatusInfo(batch.status);
                  return (
                    <tr key={batch.id} className="transition-colors hover:bg-brand-50/30">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-earth-100">
                            <SmartImage
                              src={batch.product_image || batch.product_image_url}
                              alt={batch.product_name}
                              className="h-full w-full object-cover"
                              containerClassName="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-earth-900">
                              {batch.product_name || `Sản phẩm #${batch.product_id}`}
                            </p>
                            <p className="truncate text-xs text-earth-500">
                              {batch.farm_name || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-earth-100 px-2 py-0.5 font-mono text-xs font-bold text-earth-900">
                            {batch.trace_code}
                          </span>
                          <Link
                            to={`/trace/${batch.trace_code}?preview=1`}
                            target="_blank"
                            rel="noreferrer"
                            title="Xem trước trang truy xuất công khai"
                            className="text-brand-700 hover:text-brand-900"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                        <p className="mt-0.5 text-xs text-earth-500">Số lô: {batch.batch_number}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-earth-700">
                        <p>{formatDate(batch.harvest_date)}</p>
                        <p className="text-earth-400">HSD: {formatDate(batch.expiry_date)}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-earth-800">
                        {formatNumber(batch.quantity)} {batch.unit || 'kg'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.color}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-800">
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatNumber(batch.qr_scan_count)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/dashboard/batches/${batch.id}/logs`}
                            className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800 transition-colors hover:bg-brand-100"
                          >
                            <ClipboardList className="h-3.5 w-3.5" />
                            Nhật ký
                          </Link>
                          <button
                            type="button"
                            onClick={() => setQrBatch(batch)}
                            title="Xem & in tem QR"
                            className="inline-flex items-center gap-1 rounded-lg border border-harvest-200 bg-harvest-50 px-2.5 py-1.5 text-xs font-semibold text-harvest-700 transition-colors hover:bg-harvest-100"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            QR
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(batch)}
                            aria-label={`Sửa lô ${batch.trace_code}`}
                            className="rounded-lg border border-earth-200 p-1.5 text-earth-600 hover:bg-earth-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(batch)}
                            aria-label={`Xóa lô ${batch.trace_code}`}
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Batch Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cập nhật lô ${editing.trace_code}` : 'Tạo lô hàng truy xuất mới'}
        subtitle={
          editing ? undefined : 'Mã truy xuất QR (D4T-...) sẽ được tự động sinh ngẫu nhiên bảo mật'
        }
        maxWidth="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" form="batch-form" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Lưu thay đổi' : 'Tạo lô hàng'}
            </button>
          </>
        }
      >
        <form id="batch-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="batch-prod" className="label-field">
              Sản phẩm nông sản <span className="text-red-500">*</span>
            </label>
            <select
              id="batch-prod"
              required
              value={form.product_id}
              onChange={(e) => setForm({ ...form, product_id: e.target.value })}
              className="input-field"
            >
              <option value="">-- Chọn sản phẩm --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.farm_name || `Nông trại #${p.farm_id}`})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="batch-num" className="label-field">
                Số lô nội bộ <span className="text-red-500">*</span>
              </label>
              <input
                id="batch-num"
                type="text"
                required
                value={form.batch_number}
                onChange={(e) => setForm({ ...form, batch_number: e.target.value })}
                placeholder="VD: LO-202604-01"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="batch-status" className="label-field">
                Trạng thái lô
              </label>
              <select
                id="batch-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                {Object.entries(BATCH_STATUSES).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.vi}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="batch-harvest" className="label-field">
                Ngày thu hoạch
              </label>
              <input
                id="batch-harvest"
                type="date"
                value={form.harvest_date}
                onChange={(e) => setForm({ ...form, harvest_date: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="batch-expiry" className="label-field">
                Hạn sử dụng
              </label>
              <input
                id="batch-expiry"
                type="date"
                value={form.expiry_date}
                onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="batch-qty" className="label-field">
                Sản lượng
              </label>
              <input
                id="batch-qty"
                type="number"
                step="0.1"
                min="0"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="500"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="batch-unit" className="label-field">
                Đơn vị tính
              </label>
              <input
                id="batch-unit"
                type="text"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="kg, tấn, hộp, thùng..."
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label htmlFor="batch-notes" className="label-field">
              Ghi chú lô hàng
            </label>
            <textarea
              id="batch-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Ghi chú phân loại, xuất xứ đóng gói..."
              className="input-field"
            />
          </div>
        </form>
      </Modal>

      <QrPrintModal
        batch={qrBatch}
        isOpen={Boolean(qrBatch)}
        onClose={() => setQrBatch(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Xác nhận xóa lô hàng"
        message={`Bạn có chắc muốn xóa lô hàng "${deleteTarget?.trace_code}" và toàn bộ nhật ký liên quan?`}
        confirmLabel="Xóa lô hàng"
      />
    </div>
  );
}
