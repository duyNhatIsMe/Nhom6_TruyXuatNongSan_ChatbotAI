import React, { useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  MapPin,
  Phone,
  Award,
  Ruler,
  Tractor,
  Loader2,
  Search,
} from 'lucide-react';
import { api, extractArray } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  CardGridSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ImageUploadField,
  Modal,
  PageHeader,
  SmartImage,
} from '../../components/common/UI';
import { getErrorMessage } from '../../utils/format';

const EMPTY_FORM = {
  name: '',
  address: '',
  province: '',
  area_hectares: '',
  certification: '',
  phone: '',
  description: '',
  image_url: '',
};

export default function FarmsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadFarms = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/farms', { params: { pageSize: 100 } });
      setFarms(extractArray(res, ['farms', 'items']));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải danh sách nông trại.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFarms();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (farm) => {
    setEditing(farm);
    setForm({
      name: farm.name || '',
      address: farm.address || '',
      province: farm.province || '',
      area_hectares: farm.area_hectares ?? '',
      certification: farm.certification || '',
      phone: farm.phone || '',
      description: farm.description || '',
      image_url: farm.image_url || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.warning('Vui lòng nhập tên nông trại / HTX.');
      return;
    }

    setSaving(true);
    const payload = {
      ...form,
      name: form.name.trim(),
      area_hectares: form.area_hectares !== '' ? Number(form.area_hectares) : null,
    };

    try {
      if (editing) {
        await api.put(`/farms/${editing.id}`, payload);
        toast.success('Đã cập nhật thông tin nông trại.');
      } else {
        await api.post('/farms', payload);
        toast.success('Đã thêm nông trại mới thành công.');
      }
      setModalOpen(false);
      loadFarms();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể lưu thông tin nông trại.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/farms/${deleteTarget.id}`);
      toast.success(`Đã xóa nông trại "${deleteTarget.name}".`);
      setDeleteTarget(null);
      loadFarms();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xóa nông trại này (có thể đang có sản phẩm liên kết).'));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = farms.filter((f) => {
    if (!search.trim()) return true;
    const kw = search.toLowerCase();
    return (
      f.name?.toLowerCase().includes(kw) ||
      f.province?.toLowerCase().includes(kw) ||
      f.certification?.toLowerCase().includes(kw)
    );
  });

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Quản lý toàn bộ Nông trại / HTX' : 'Nông trại của tôi'}
        subtitle="Quản lý hồ sơ vùng trồng, diện tích, chứng nhận tiêu chuẩn và hình ảnh thực tế"
        actions={
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" />
            Thêm nông trại
          </button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên nông trại, tỉnh thành, chứng nhận..."
            className="input-field pl-10"
          />
        </div>
        <span className="text-sm text-earth-500">
          Tổng số: <strong className="text-earth-900">{filtered.length}</strong> nông trại
        </span>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadFarms} />
      ) : loading ? (
        <CardGridSkeleton count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Tractor}
          title="Chưa có nông trại nào"
          description="Tạo hồ sơ nông trại / hợp tác xã để bắt đầu đăng ký sản phẩm và lô hàng truy xuất."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" />
              Thêm nông trại đầu tiên
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((farm) => (
            <div key={farm.id} className="card flex flex-col overflow-hidden">
              <div className="relative h-48 bg-earth-100">
                <SmartImage
                  src={farm.image_url}
                  alt={farm.name}
                  className="h-full w-full object-cover"
                  containerClassName="h-full w-full"
                />
                {farm.certification && (
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-harvest-700 shadow-sm">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    {farm.certification}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-bold text-earth-900">{farm.name}</h2>
                {farm.owner_name && isAdmin && (
                  <p className="mt-0.5 text-xs font-medium text-brand-700">
                    Chủ sở hữu: {farm.owner_name}
                  </p>
                )}
                {farm.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-earth-600">{farm.description}</p>
                )}

                <div className="mt-4 space-y-1.5 text-xs text-earth-600">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                    <span>{[farm.address, farm.province].filter(Boolean).join(', ') || '—'}</span>
                  </p>
                  <div className="flex flex-wrap gap-4">
                    {farm.area_hectares && (
                      <span className="flex items-center gap-1">
                        <Ruler className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                        {farm.area_hectares} ha
                      </span>
                    )}
                    {farm.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                        {farm.phone}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2 border-t border-earth-100 pt-4">
                  <button
                    type="button"
                    onClick={() => openEdit(farm)}
                    className="btn-secondary py-2 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Chỉnh sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(farm)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Farm Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Cập nhật nông trại / HTX' : 'Thêm nông trại / HTX mới'}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" form="farm-form" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Lưu thay đổi' : 'Tạo nông trại'}
            </button>
          </>
        }
      >
        <form id="farm-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="farm-name" className="label-field">
                Tên nông trại / Hợp tác xã <span className="text-red-500">*</span>
              </label>
              <input
                id="farm-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: HTX Xoài Cao Lãnh Xanh"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="farm-province" className="label-field">
                Tỉnh / Thành phố <span className="text-red-500">*</span>
              </label>
              <input
                id="farm-province"
                type="text"
                required
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
                placeholder="VD: Đồng Tháp"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="farm-phone" className="label-field">
                Số điện thoại liên hệ
              </label>
              <input
                id="farm-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0277 385 1234"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="farm-address" className="label-field">
                Địa chỉ chi tiết <span className="text-red-500">*</span>
              </label>
              <input
                id="farm-address"
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Ấp 3, Xã Mỹ Xương, Huyện Cao Lãnh"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="farm-area" className="label-field">
                Diện tích (hecta)
              </label>
              <input
                id="farm-area"
                type="number"
                step="0.1"
                min="0"
                value={form.area_hectares}
                onChange={(e) => setForm({ ...form, area_hectares: e.target.value })}
                placeholder="15.5"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="farm-cert" className="label-field">
                Chứng nhận tiêu chuẩn
              </label>
              <input
                id="farm-cert"
                type="text"
                value={form.certification}
                onChange={(e) => setForm({ ...form, certification: e.target.value })}
                placeholder="VietGAP, GlobalGAP, OCOP 4 sao..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="farm-desc" className="label-field">
                Giới thiệu vùng trồng
              </label>
              <textarea
                id="farm-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Mô tả điều kiện thổ nhưỡng, phương pháp canh tác..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <ImageUploadField
                label="Ảnh thực tế nông trại"
                value={form.image_url}
                onChange={(url) => setForm({ ...form, image_url: url })}
              />
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Xác nhận xóa nông trại"
        message={`Bạn có chắc muốn xóa nông trại "${deleteTarget?.name}"? Thao tác này không thể hoàn tác.`}
        confirmLabel="Xóa nông trại"
      />
    </div>
  );
}
