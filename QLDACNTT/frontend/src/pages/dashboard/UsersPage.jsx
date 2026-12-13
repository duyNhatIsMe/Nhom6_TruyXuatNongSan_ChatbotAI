import React, { useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Lock,
  Unlock,
  Users as UsersIcon,
  Search,
  Loader2,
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
  TableSkeleton,
} from '../../components/common/UI';
import { formatDate, getErrorMessage, ROLE_LABELS } from '../../utils/format';

const EMPTY_FORM = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  organization: '',
  role: 'PRODUCER',
};

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/users', { params: { pageSize: 100 } });
      setUsers(extractArray(res, ['users', 'items']));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải danh sách người dùng.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const getRoleCode = (u) =>
    String(u.role_code || u.role?.code || u.role || 'CONSUMER').toUpperCase();

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      full_name: u.full_name || '',
      email: u.email || '',
      password: '',
      phone: u.phone || '',
      organization: u.organization || '',
      role: getRoleCode(u),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.email.trim()) {
      toast.warning('Vui lòng nhập họ tên và tài khoản/email.');
      return;
    }
    if (!editing && form.password.length < 3) {
      toast.warning('Mật khẩu tài khoản mới phải có ít nhất 3 ký tự.');
      return;
    }

    setSaving(true);
    const payload = {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      organization: form.organization.trim(),
      role: form.role,
      role_code: form.role,
      ...(form.password.trim() ? { password: form.password.trim() } : {}),
    };

    try {
      if (editing) {
        await api.put(`/users/${editing.id}`, payload);
        toast.success('Đã cập nhật thông tin tài khoản.');
      } else {
        await api.post('/users', payload);
        toast.success('Đã tạo tài khoản người dùng mới.');
      }
      setModalOpen(false);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể lưu tài khoản người dùng.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (u) => {
    try {
      await api.patch(`/users/${u.id}/toggle`);
      toast.success(
        u.is_active ? `Đã khóa tài khoản ${u.email}.` : `Đã mở khóa tài khoản ${u.email}.`
      );
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể thay đổi trạng thái tài khoản.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/users/${deleteTarget.id}`);
      toast.success(`Đã xóa tài khoản ${deleteTarget.email}.`);
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xóa tài khoản này.'));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = users.filter((u) => {
    const role = getRoleCode(u);
    if (roleFilter && role !== roleFilter) return false;
    if (!search.trim()) return true;
    const kw = search.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(kw) ||
      u.email?.toLowerCase().includes(kw) ||
      u.organization?.toLowerCase().includes(kw)
    );
  });

  return (
    <div>
      <PageHeader
        title="Quản lý Người dùng & Phân quyền"
        subtitle="Thêm tài khoản mới, phân quyền Admin / Nhà sản xuất / Người tiêu dùng và khóa tài khoản"
        actions={
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" />
            Thêm người dùng
          </button>
        }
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
            placeholder="Tìm theo họ tên, tài khoản/email, tổ chức..."
            className="input-field pl-10"
          />
        </div>
        <div className="sm:col-span-5">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Lọc theo vai trò"
            className="input-field"
          >
            <option value="">Tất cả vai trò</option>
            <option value="ADMIN">Quản trị viên (ADMIN)</option>
            <option value="PRODUCER">Nhà sản xuất / HTX (PRODUCER)</option>
            <option value="CONSUMER">Người tiêu dùng (CONSUMER)</option>
          </select>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadUsers} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={UsersIcon} title="Không có tài khoản nào phù hợp" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-earth-200 bg-earth-50 text-xs font-semibold uppercase tracking-wider text-earth-500">
                  <th className="px-4 py-3.5">Người dùng</th>
                  <th className="px-4 py-3.5">Vai trò</th>
                  <th className="px-4 py-3.5">Đơn vị / SĐT</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5">Ngày tạo</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-100">
                {filtered.map((u) => {
                  const roleCode = getRoleCode(u);
                  const roleMeta = ROLE_LABELS[roleCode] || ROLE_LABELS.CONSUMER;
                  const isSelf = u.id === currentUser?.id;
                  const isActive = Boolean(u.is_active ?? 1);

                  return (
                    <tr key={u.id} className="hover:bg-brand-50/30">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-earth-900">
                          {u.full_name} {isSelf && <span className="text-xs text-brand-700">(Bạn)</span>}
                        </p>
                        <p className="text-xs text-earth-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleMeta.color}`}
                        >
                          {roleMeta.vi}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-earth-700">
                        <p>{u.organization || '—'}</p>
                        <p className="text-earth-500">{u.phone || ''}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            isActive
                              ? 'border-brand-200 bg-brand-50 text-brand-800'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {isActive ? 'Đang hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-earth-500">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            aria-label={`Sửa tài khoản ${u.email}`}
                            className="rounded-lg border border-earth-200 p-1.5 text-earth-600 hover:bg-earth-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggle(u)}
                            title={isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                            className="rounded-lg border border-harvest-200 bg-harvest-50 p-1.5 text-harvest-700 hover:bg-harvest-100 disabled:opacity-40"
                          >
                            {isActive ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(u)}
                            aria-label={`Xóa tài khoản ${u.email}`}
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-40"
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

      {/* Modal Create/Edit User */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" form="user-form" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Lưu thay đổi' : 'Tạo tài khoản'}
            </button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="u-name" className="label-field">
                Họ và tên <span className="text-red-500">*</span>
              </label>
              <input
                id="u-name"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="u-role" className="label-field">
                Vai trò phân quyền
              </label>
              <select
                id="u-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="input-field"
              >
                <option value="ADMIN">Quản trị viên (ADMIN)</option>
                <option value="PRODUCER">Nhà sản xuất / HTX (PRODUCER)</option>
                <option value="CONSUMER">Người tiêu dùng (CONSUMER)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="u-email" className="label-field">
              Tài khoản / Email <span className="text-red-500">*</span>
            </label>
            <input
              id="u-email"
              type="text"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="VD: producer3 hoặc email@domain.vn"
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="u-phone" className="label-field">
                Số điện thoại
              </label>
              <input
                id="u-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="u-org" className="label-field">
                Đơn vị / HTX
              </label>
              <input
                id="u-org"
                type="text"
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label htmlFor="u-pw" className="label-field">
              {editing ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu *'}
            </label>
            <input
              id="u-pw"
              type="password"
              required={!editing}
              minLength={3}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Tối thiểu 3 ký tự"
              className="input-field"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Xác nhận xóa tài khoản"
        message={`Bạn có chắc muốn xóa vĩnh viễn tài khoản "${deleteTarget?.email}"?`}
        confirmLabel="Xóa tài khoản"
      />
    </div>
  );
}
