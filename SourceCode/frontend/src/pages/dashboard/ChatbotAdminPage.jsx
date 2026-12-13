import React, { useEffect, useState } from 'react';
import {
  Bot,
  Power,
  MessageSquareText,
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  Clock,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  Search,
} from 'lucide-react';
import { api, extractArray, unwrap } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  TableSkeleton,
} from '../../components/common/UI';
import { formatDateTime, getErrorMessage } from '../../utils/format';

const EMPTY_KB = {
  category: 'bao_quan',
  title: '',
  keywords: '',
  content: '',
  is_active: true,
};

const KB_CATEGORIES = [
  { value: 'bao_quan', label: 'Bảo quản nông sản' },
  { value: 'huong_dan_qr', label: 'Hướng dẫn quét QR & tra cứu' },
  { value: 'quy_trinh', label: 'Quy trình canh tác & tiêu chuẩn' },
  { value: 'chung', label: 'Thông tin hệ thống chung' },
];

export default function ChatbotAdminPage() {
  const toast = useToast();

  const [tab, setTab] = useState('logs');
  const [enabled, setEnabled] = useState(true);
  const [provider, setProvider] = useState('local_grounded');
  const [toggling, setToggling] = useState(false);

  const [logs, setLogs] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [kbModalOpen, setKbModalOpen] = useState(false);
  const [editingKb, setEditingKb] = useState(null);
  const [kbForm, setKbForm] = useState(EMPTY_KB);
  const [savingKb, setSavingKb] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, logsRes, kbRes] = await Promise.all([
        api.get('/chatbot/status'),
        api.get('/chatbot/logs', { params: { pageSize: 100 } }),
        api.get('/chatbot/knowledge'),
      ]);
      const st = unwrap(statusRes) || {};
      setEnabled(typeof st.enabled === 'boolean' ? st.enabled : true);
      setProvider(st.provider || 'local_grounded');
      setLogs(extractArray(logsRes, ['logs', 'items']));
      setKnowledge(extractArray(kbRes, ['knowledge', 'items']));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải dữ liệu quản trị Chatbot AI.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleToggleChatbot = async () => {
    setToggling(true);
    const nextState = !enabled;
    try {
      const res = await api.put('/chatbot/toggle', { enabled: nextState });
      const data = unwrap(res) || {};
      const finalState = typeof data.enabled === 'boolean' ? data.enabled : nextState;
      setEnabled(finalState);
      toast.success(
        finalState
          ? 'Đã BẬT trợ lý Chatbot AI công khai.'
          : 'Đã TẮT trợ lý Chatbot AI (chuyển sang chế độ bảo trì).'
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể thay đổi trạng thái Chatbot.'));
    } finally {
      setToggling(false);
    }
  };

  const openCreateKb = () => {
    setEditingKb(null);
    setKbForm(EMPTY_KB);
    setKbModalOpen(true);
  };

  const openEditKb = (item) => {
    setEditingKb(item);
    setKbForm({
      category: item.category || 'bao_quan',
      title: item.title || '',
      keywords: item.keywords || '',
      content: item.content || '',
      is_active: Boolean(item.is_active ?? 1),
    });
    setKbModalOpen(true);
  };

  const handleSaveKb = async (e) => {
    e.preventDefault();
    if (!kbForm.title.trim() || kbForm.content.trim().length < 10) {
      toast.warning('Vui lòng nhập tiêu đề và nội dung tri thức (tối thiểu 10 ký tự).');
      return;
    }

    setSavingKb(true);
    const payload = {
      ...kbForm,
      title: kbForm.title.trim(),
      keywords: kbForm.keywords.trim(),
      content: kbForm.content.trim(),
      is_active: Boolean(kbForm.is_active),
    };

    try {
      if (editingKb) {
        await api.put(`/chatbot/knowledge/${editingKb.id}`, payload);
        toast.success('Đã cập nhật bài tri thức Chatbot.');
      } else {
        await api.post('/chatbot/knowledge', payload);
        toast.success('Đã thêm bài tri thức mới cho Chatbot.');
      }
      setKbModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể lưu kho tri thức.'));
    } finally {
      setSavingKb(false);
    }
  };

  const handleDeleteKb = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/chatbot/knowledge/${deleteTarget.id}`);
      toast.success(`Đã xóa tri thức "${deleteTarget.title}".`);
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xóa bài tri thức này.'));
    } finally {
      setDeleting(false);
    }
  };

  const filteredLogs = logs.filter((l) => {
    if (!search.trim()) return true;
    const kw = search.toLowerCase();
    return (
      l.question?.toLowerCase().includes(kw) ||
      l.answer?.toLowerCase().includes(kw) ||
      l.trace_code?.toLowerCase().includes(kw)
    );
  });

  const filteredKb = knowledge.filter((k) => {
    if (!search.trim()) return true;
    const kw = search.toLowerCase();
    return (
      k.title?.toLowerCase().includes(kw) ||
      k.keywords?.toLowerCase().includes(kw) ||
      k.content?.toLowerCase().includes(kw)
    );
  });

  return (
    <div>
      <PageHeader
        title="Quản trị Chatbot AI"
        subtitle="Bật/tắt trợ lý AI theo thời gian thực, giám sát nhật ký hội thoại và quản lý kho tri thức"
      />

      {/* Master Toggle Card */}
      <div className="card mb-6 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              enabled ? 'bg-brand-100 text-brand-700' : 'bg-harvest-100 text-harvest-700'
            }`}
          >
            <Bot className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-earth-900">Trạng thái Trợ lý AI công khai</h2>
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  enabled ? 'bg-brand-100 text-brand-800' : 'bg-harvest-100 text-harvest-800'
                }`}
              >
                {enabled ? 'Đang hoạt động' : 'Đang tắt (Bảo trì)'}
              </span>
            </div>
            <p className="mt-1 text-xs text-earth-600">
              Bộ xử lý: <code className="rounded bg-earth-100 px-1.5 py-0.5 font-mono">{provider}</code> •
              Khi tắt, khung chat ngoài trang truy xuất sẽ lập tức hiển thị thông báo tạm bảo trì.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleChatbot}
          disabled={toggling}
          role="switch"
          aria-checked={enabled}
          className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors ${
            enabled ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-700 hover:bg-brand-800'
          }`}
        >
          {toggling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
          {enabled ? 'Tắt Chatbot ngay' : 'Bật lại Chatbot'}
        </button>
      </div>

      {/* Tabs + Search */}
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="inline-flex rounded-xl border border-earth-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === 'logs' ? 'bg-brand-700 text-white' : 'text-earth-600 hover:bg-earth-100'
            }`}
          >
            <MessageSquareText className="h-4 w-4" />
            Log hội thoại ({logs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('knowledge')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === 'knowledge' ? 'bg-brand-700 text-white' : 'text-earth-600 hover:bg-earth-100'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Kho tri thức ({knowledge.length})
          </button>
        </div>

        <div className="flex flex-1 items-center justify-end gap-2.5">
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'logs' ? 'Tìm câu hỏi, mã lô...' : 'Tìm tiêu đề, từ khóa...'}
              className="input-field py-2 pl-9 text-xs"
            />
          </div>
          {tab === 'knowledge' && (
            <button type="button" onClick={openCreateKb} className="btn-primary shrink-0 py-2 text-xs">
              <Plus className="h-4 w-4" />
              Thêm tri thức
            </button>
          )}
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : tab === 'logs' ? (
        filteredLogs.length === 0 ? (
          <EmptyState
            icon={MessageSquareText}
            title="Chưa có lịch sử hội thoại nào"
            description="Các câu hỏi người tiêu dùng gửi tới Trợ lý AI sẽ được ghi nhận tại đây để kiểm soát chất lượng."
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-earth-200 bg-earth-50 text-xs font-semibold uppercase tracking-wider text-earth-500">
                    <th className="px-4 py-3.5">Câu hỏi người dùng</th>
                    <th className="px-4 py-3.5">Phản hồi của AI</th>
                    <th className="px-4 py-3.5">Mã lô</th>
                    <th className="px-4 py-3.5">Phạm vi</th>
                    <th className="px-4 py-3.5">Độ trễ</th>
                    <th className="px-4 py-3.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-earth-100">
                  {filteredLogs.map((log) => {
                    const inScope = Boolean(log.in_scope ?? 1);
                    return (
                      <tr key={log.id} className="align-top hover:bg-brand-50/30">
                        <td className="max-w-[220px] px-4 py-3.5 font-medium text-earth-900">
                          {log.question}
                        </td>
                        <td className="max-w-[320px] px-4 py-3.5 text-xs leading-relaxed text-earth-600">
                          <p className="line-clamp-3 whitespace-pre-line">{log.answer}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          {log.trace_code ? (
                            <span className="rounded bg-earth-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-brand-800">
                              {log.trace_code}
                            </span>
                          ) : (
                            <span className="text-xs text-earth-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {inScope ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Trong phạm vi
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-harvest-50 px-2 py-0.5 text-xs font-semibold text-harvest-700">
                              <ShieldAlert className="h-3 w-3" />
                              Từ chối / Ngoài phạm vi
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-earth-600">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-earth-400" />
                            {log.response_time_ms ?? 0} ms
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-earth-500">
                          {formatDateTime(log.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filteredKb.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Chưa có bài tri thức nào"
          description="Thêm hướng dẫn bảo quản, quy trình canh tác và câu hỏi thường gặp để Trợ lý AI trả lời chính xác hơn."
          action={
            <button type="button" onClick={openCreateKb} className="btn-primary">
              <Plus className="h-4 w-4" />
              Thêm bài tri thức
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredKb.map((item) => (
            <div key={item.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
                    {KB_CATEGORIES.find((c) => c.value === item.category)?.label || item.category}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      item.is_active
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-earth-100 text-earth-500'
                    }`}
                  >
                    {item.is_active ? 'Đang dùng' : 'Ẩn'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditKb(item)}
                    aria-label="Sửa tri thức"
                    className="rounded-lg border border-earth-200 p-1.5 text-earth-600 hover:bg-earth-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label="Xóa tri thức"
                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="mt-2.5 text-base font-bold text-earth-900">{item.title}</h3>
              {item.keywords && (
                <p className="mt-1 text-xs text-brand-700">
                  <strong>Từ khóa:</strong> {item.keywords}
                </p>
              )}
              <p className="mt-2 flex-1 whitespace-pre-line text-xs leading-relaxed text-earth-600">
                {item.content}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Modal Create / Edit Knowledge */}
      <Modal
        isOpen={kbModalOpen}
        onClose={() => setKbModalOpen(false)}
        title={editingKb ? 'Chỉnh sửa bài tri thức Chatbot' : 'Thêm bài tri thức mới'}
        maxWidth="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setKbModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" form="kb-form" disabled={savingKb} className="btn-primary">
              {savingKb && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingKb ? 'Lưu thay đổi' : 'Thêm tri thức'}
            </button>
          </>
        }
      >
        <form id="kb-form" onSubmit={handleSaveKb} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="kb-cat" className="label-field">
                Chủ đề
              </label>
              <select
                id="kb-cat"
                value={kbForm.category}
                onChange={(e) => setKbForm({ ...kbForm, category: e.target.value })}
                className="input-field"
              >
                {KB_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-earth-800">
                <input
                  type="checkbox"
                  checked={kbForm.is_active}
                  onChange={(e) => setKbForm({ ...kbForm, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-earth-300 text-brand-700 focus:ring-brand-600"
                />
                Kích hoạt cho Trợ lý AI sử dụng
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="kb-title" className="label-field">
              Tiêu đề tri thức <span className="text-red-500">*</span>
            </label>
            <input
              id="kb-title"
              type="text"
              required
              value={kbForm.title}
              onChange={(e) => setKbForm({ ...kbForm, title: e.target.value })}
              placeholder="VD: Cách bảo quản xoài Cát Hòa Lộc sau khi thu hoạch"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="kb-kw" className="label-field">
              Từ khóa nhận diện (cách nhau bằng dấu phẩy)
            </label>
            <input
              id="kb-kw"
              type="text"
              value={kbForm.keywords}
              onChange={(e) => setKbForm({ ...kbForm, keywords: e.target.value })}
              placeholder="xoài, bảo quản, tủ lạnh, chín"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="kb-content" className="label-field">
              Nội dung trả lời chuẩn <span className="text-red-500">*</span>
            </label>
            <textarea
              id="kb-content"
              rows={5}
              required
              value={kbForm.content}
              onChange={(e) => setKbForm({ ...kbForm, content: e.target.value })}
              placeholder="Nội dung chi tiết, chính xác để chatbot trích dẫn..."
              className="input-field"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteKb}
        loading={deleting}
        title="Xác nhận xóa bài tri thức"
        message={`Bạn có chắc muốn xóa bài tri thức "${deleteTarget?.title}"?`}
        confirmLabel="Xóa tri thức"
      />
    </div>
  );
}
