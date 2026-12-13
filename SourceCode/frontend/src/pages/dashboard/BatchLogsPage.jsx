import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Lock,
  History,
  QrCode,
  MapPin,
  Clock,
  ExternalLink,
  Loader2,
  ClipboardList,
  ShieldAlert,
} from 'lucide-react';
import { api, extractArray, unwrap } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ImageUploadField,
  Lightbox,
  Modal,
  PageHeader,
  SmartImage,
  TableSkeleton,
} from '../../components/common/UI';
import QrPrintModal from '../../components/qr/QrPrintModal';
import {
  formatDateTime,
  getErrorMessage,
  getStageInfo,
  PRODUCTION_STAGES,
  toInputDateTime,
} from '../../utils/format';

const EMPTY_LOG = {
  stage: 'gieo_trong',
  title: '',
  content: '',
  logged_at: '',
  location: '',
  image_url: '',
  edit_reason: '',
};

function safeParseJson(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return { raw: String(value) };
  }
}

export default function BatchLogsPage() {
  const { batchId } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [batch, setBatch] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_LOG);
  const [saving, setSaving] = useState(false);

  const [lockTarget, setLockTarget] = useState(null);
  const [locking, setLocking] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [historyModal, setHistoryModal] = useState({
    open: false,
    logTitle: '',
    loading: false,
    items: [],
  });

  const [qrOpen, setQrOpen] = useState(false);
  const [lightbox, setLightbox] = useState({ image: '', caption: '' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [batchRes, logsRes] = await Promise.all([
        api.get(`/batches/${batchId}`),
        api.get(`/batches/${batchId}/logs`),
      ]);
      const bData = unwrap(batchRes);
      setBatch(bData?.batch || bData);
      setLogs(extractArray(logsRes, ['logs', 'production_logs', 'items']));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải nhật ký sản xuất của lô hàng.'));
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_LOG,
      logged_at: toInputDateTime(new Date()),
      location: batch?.farm_name || '',
    });
    setModalOpen(true);
  };

  const openEdit = (log) => {
    setEditing(log);
    setForm({
      stage: log.stage || 'gieo_trong',
      title: log.title || '',
      content: log.content || '',
      logged_at: toInputDateTime(log.logged_at),
      location: log.location || '',
      image_url: log.image_url || '',
      edit_reason: '',
    });
    setModalOpen(true);
  };

  const isEditingLocked = Boolean(editing?.is_locked);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      toast.warning('Vui lòng nhập tiêu đề và nội dung nhật ký.');
      return;
    }
    if (isEditingLocked && form.edit_reason.trim().length < 5) {
      toast.warning('Nhật ký đã chốt: Quản trị viên bắt buộc nhập Lý do chỉnh sửa (tối thiểu 5 ký tự).');
      return;
    }

    setSaving(true);
    const payload = {
      stage: form.stage,
      title: form.title.trim(),
      content: form.content.trim(),
      logged_at: form.logged_at ? new Date(form.logged_at).toISOString() : new Date().toISOString(),
      location: form.location.trim(),
      image_url: form.image_url,
      ...(isEditingLocked ? { edit_reason: form.edit_reason.trim() } : {}),
    };

    try {
      if (editing) {
        await api.put(`/logs/${editing.id}`, payload);
        toast.success(
          isEditingLocked
            ? 'Đã điều chỉnh nhật ký đã chốt và lưu lịch sử kiểm toán.'
            : 'Đã cập nhật nhật ký sản xuất.'
        );
      } else {
        await api.post(`/batches/${batchId}/logs`, payload);
        toast.success('Đã thêm bước nhật ký sản xuất mới.');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể lưu nhật ký sản xuất.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLock = async () => {
    if (!lockTarget) return;
    setLocking(true);
    try {
      await api.patch(`/logs/${lockTarget.id}/lock`);
      toast.success('Đã chốt nhật ký! Dữ liệu giờ đây được bảo vệ nguyên vẹn.');
      setLockTarget(null);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể chốt nhật ký này.'));
    } finally {
      setLocking(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/logs/${deleteTarget.id}`);
      toast.success('Đã xóa nhật ký sản xuất.');
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xóa nhật ký này.'));
    } finally {
      setDeleting(false);
    }
  };

  const openHistory = async (log) => {
    setHistoryModal({ open: true, logTitle: log.title, loading: true, items: [] });
    try {
      const res = await api.get(`/logs/${log.id}/history`);
      const list = unwrap(res);
      setHistoryModal({
        open: true,
        logTitle: log.title,
        loading: false,
        items: Array.isArray(list) ? list : list?.history || [],
      });
    } catch (err) {
      setHistoryModal((prev) => ({ ...prev, loading: false }));
      toast.error(getErrorMessage(err, 'Không thể tải lịch sử chỉnh sửa.'));
    }
  };

  return (
    <div>
      <div className="mb-4">
        <Link
          to="/dashboard/batches"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-earth-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại danh sách lô hàng
        </Link>
      </div>

      <PageHeader
        title={`Nhật ký sản xuất${batch ? ` — ${batch.product_name || batch.trace_code}` : ''}`}
        subtitle={
          batch
            ? `Mã truy xuất: ${batch.trace_code} • Số lô: ${batch.batch_number} • ${batch.farm_name || ''}`
            : 'Quản lý chi tiết 6 giai đoạn canh tác và chốt dữ liệu minh bạch'
        }
        actions={
          <>
            {batch && (
              <>
                <Link
                  to={`/trace/${batch.trace_code}?preview=1`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary"
                >
                  <ExternalLink className="h-4 w-4" />
                  Xem trước trang công khai
                </Link>
                <button type="button" onClick={() => setQrOpen(true)} className="btn-accent">
                  <QrCode className="h-4 w-4" />
                  Xem & In tem QR
                </button>
              </>
            )}
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" />
              Thêm nhật ký
            </button>
          </>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Chưa có nhật ký sản xuất cho lô này"
          description="Bắt đầu ghi nhật ký từ giai đoạn Gieo trồng, Chăm sóc, Thu hoạch đến Phân phối kèm ảnh thực tế."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" />
              Thêm nhật ký đầu tiên
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {logs.map((log) => {
            const stageInfo = getStageInfo(log.stage);
            const isLocked = Boolean(log.is_locked);
            const editCount = log.edit_count ?? log.edit_history_count ?? 0;

            return (
              <div key={log.id} className="card p-5">
                <div className="flex flex-col gap-4 md:flex-row">
                  {log.image_url && (
                    <button
                      type="button"
                      onClick={() => setLightbox({ image: log.image_url, caption: log.title })}
                      className="h-40 w-full shrink-0 overflow-hidden rounded-xl border border-earth-200 bg-earth-100 md:h-32 md:w-44"
                    >
                      <SmartImage
                        src={log.image_url}
                        alt={log.title}
                        className="h-full w-full object-cover"
                        containerClassName="h-full w-full"
                      />
                    </button>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stageInfo.badge}`}
                        >
                          {stageInfo.order}. {stageInfo.label}
                        </span>
                        {isLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Đã chốt {isAdmin ? '' : '— chỉ Admin được sửa'}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-earth-100 px-2.5 py-0.5 text-xs font-medium text-earth-600">
                            Đang mở (có thể sửa/xóa)
                          </span>
                        )}
                      </div>
                      <span className="flex items-center gap-1 text-xs text-earth-500">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDateTime(log.logged_at)}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-base font-bold text-earth-900">{log.title}</h3>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-earth-700">
                      {log.content}
                    </p>
                    {log.location && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-earth-500">
                        <MapPin className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                        {log.location}
                      </p>
                    )}

                    {/* Action buttons with strict lock RBAC */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-earth-100 pt-3">
                      {!isLocked && (
                        <>
                          <button
                            type="button"
                            onClick={() => setLockTarget(log)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-800"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Chốt nhật ký
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(log)}
                            className="btn-secondary py-1.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Chỉnh sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(log)}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </button>
                        </>
                      )}

                      {isLocked && isAdmin && (
                        <button
                          type="button"
                          onClick={() => openEdit(log)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-harvest-300 bg-harvest-50 px-3 py-1.5 text-xs font-semibold text-harvest-700 transition-colors hover:bg-harvest-100"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Sửa nhật ký đã chốt (Admin)
                        </button>
                      )}

                      {(isLocked || editCount > 0) && (
                        <button
                          type="button"
                          onClick={() => openHistory(log)}
                          className="btn-secondary py-1.5 text-xs"
                        >
                          <History className="h-3.5 w-3.5" />
                          Lịch sử sửa {editCount > 0 ? `(${editCount})` : ''}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Log Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          isEditingLocked
            ? 'Điều chỉnh nhật ký đã chốt (Quyền Quản trị)'
            : editing
            ? 'Cập nhật nhật ký sản xuất'
            : 'Thêm bước nhật ký sản xuất'
        }
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" form="log-form" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Lưu thay đổi' : 'Thêm nhật ký'}
            </button>
          </>
        }
      >
        <form id="log-form" onSubmit={handleSubmit} className="space-y-4">
          {isEditingLocked && (
            <div className="rounded-xl border border-harvest-200 bg-harvest-50 p-3.5 text-xs text-harvest-900">
              <p className="font-bold">Lưu ý kiểm toán nhật ký đã chốt:</p>
              <p className="mt-1">
                Hệ thống sẽ tự động lưu bản sao dữ liệu trước và sau khi sửa cùng người thực hiện và lý do chỉnh sửa để công khai minh bạch.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="log-stage" className="label-field">
                Giai đoạn sản xuất <span className="text-red-500">*</span>
              </label>
              <select
                id="log-stage"
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
                className="input-field"
              >
                {PRODUCTION_STAGES.map((st) => (
                  <option key={st.key} value={st.key}>
                    {st.order}. {st.vi}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="log-time" className="label-field">
                Thời gian thực hiện
              </label>
              <input
                id="log-time"
                type="datetime-local"
                value={form.logged_at}
                onChange={(e) => setForm({ ...form, logged_at: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="log-title" className="label-field">
                Tiêu đề công việc <span className="text-red-500">*</span>
              </label>
              <input
                id="log-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VD: Bón phân hữu cơ vi sinh đợt 2"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="log-content" className="label-field">
                Mô tả chi tiết <span className="text-red-500">*</span>
              </label>
              <textarea
                id="log-content"
                rows={4}
                required
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Ghi rõ quy trình, vật tư sử dụng, điều kiện thời tiết, kết quả kiểm tra..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="log-loc" className="label-field">
                Địa điểm thực hiện
              </label>
              <input
                id="log-loc"
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="VD: Vườn số 2 — HTX Xoài Cao Lãnh"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <ImageUploadField
                label="Ảnh minh chứng công đoạn"
                value={form.image_url}
                onChange={(url) => setForm({ ...form, image_url: url })}
              />
            </div>

            {isEditingLocked && (
              <div className="sm:col-span-2">
                <label htmlFor="log-reason" className="label-field text-harvest-700">
                  Lý do chỉnh sửa nhật ký đã chốt <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="log-reason"
                  rows={2}
                  required
                  value={form.edit_reason}
                  onChange={(e) => setForm({ ...form, edit_reason: e.target.value })}
                  placeholder="VD: Đính chính số lượng phân bón theo biên bản kiểm tra thực tế ngày..."
                  className="input-field border-harvest-300 focus:border-harvest-600 focus:ring-harvest-500/20"
                />
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Edit History Modal */}
      <Modal
        isOpen={historyModal.open}
        onClose={() => setHistoryModal((prev) => ({ ...prev, open: false }))}
        title="Lịch sử chỉnh sửa nhật ký (Audit Log)"
        subtitle={historyModal.logTitle}
        maxWidth="max-w-3xl"
      >
        {historyModal.loading ? (
          <div className="flex items-center justify-center py-8 text-sm text-earth-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-700" />
            Đang tải lịch sử...
          </div>
        ) : historyModal.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-earth-500">
            Nhật ký này chưa từng bị chỉnh sửa sau khi chốt.
          </p>
        ) : (
          <div className="space-y-4">
            {historyModal.items.map((entry, idx) => {
              const oldData = safeParseJson(entry.old_data_json || entry.old_data);
              const newData = safeParseJson(entry.new_data_json || entry.new_data);
              return (
                <div
                  key={entry.id || idx}
                  className="rounded-xl border border-earth-200 bg-earth-50/70 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-earth-200 pb-2">
                    <span className="font-semibold text-earth-900">
                      Người sửa: {entry.editor_name || entry.edited_by_name || `Admin #${entry.edited_by}`}
                    </span>
                    <span className="text-xs text-earth-500">
                      {formatDateTime(entry.edited_at)}
                    </span>
                  </div>
                  <p className="mt-2 rounded-lg bg-harvest-50 px-3 py-2 text-xs text-harvest-900">
                    <strong>Lý do:</strong> {entry.edit_reason}
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-red-200 bg-white p-3">
                      <p className="text-xs font-bold text-red-700">Trước khi sửa</p>
                      <p className="mt-1 font-medium text-earth-900">{oldData?.title || '—'}</p>
                      <p className="mt-1 whitespace-pre-line text-xs text-earth-600">
                        {oldData?.content || '—'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-brand-200 bg-white p-3">
                      <p className="text-xs font-bold text-brand-700">Sau khi sửa</p>
                      <p className="mt-1 font-medium text-earth-900">{newData?.title || '—'}</p>
                      <p className="mt-1 whitespace-pre-line text-xs text-earth-600">
                        {newData?.content || '—'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(lockTarget)}
        onClose={() => setLockTarget(null)}
        onConfirm={handleLock}
        loading={locking}
        danger={false}
        title="Chốt nhật ký sản xuất?"
        message={`Sau khi chốt nhật ký "${lockTarget?.title}", Nhà sản xuất sẽ không thể sửa hoặc xóa bước này nữa. Chỉ Quản trị viên mới có thể điều chỉnh kèm lý do lưu lịch sử.`}
        confirmLabel="Xác nhận chốt"
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Xác nhận xóa nhật ký"
        message={`Bạn có chắc chắn muốn xóa nhật ký "${deleteTarget?.title}"?`}
        confirmLabel="Xóa nhật ký"
      />

      <QrPrintModal batch={batch} isOpen={qrOpen} onClose={() => setQrOpen(false)} />

      <Lightbox
        image={lightbox.image}
        caption={lightbox.caption}
        onClose={() => setLightbox({ image: '', caption: '' })}
      />
    </div>
  );
}
