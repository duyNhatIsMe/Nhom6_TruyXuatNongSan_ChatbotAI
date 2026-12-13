import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Package, MapPin, Loader2, Search } from 'lucide-react';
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
  farm_id: '',
  name: '',
  variety: '',
  category: 'Trái cây',
  description: '',
  storage_guide: '',
  usage_guide: '',
  image_url: '',
};

const CATEGORIES = ['Trái cây', 'Rau củ', 'Cà phê & Trà', 'Lương thực', 'Đặc sản chế biến', 'Khác'];

export default function ProductsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [farmFilter, setFarmFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [prodRes, farmRes] = await Promise.all([
        api.get('/products', { params: { pageSize: 100 } }),
        api.get('/farms', { params: { pageSize: 100 } }),
      ]);
      setProducts(extractArray(prodRes, ['products', 'items']));
      setFarms(extractArray(farmRes, ['farms', 'items']));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải danh sách sản phẩm.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      farm_id: farms[0]?.id ? String(farms[0].id) : '',
    });
    setModalOpen(true);
  };

  const openEdit = (prod) => {
    setEditing(prod);
    setForm({
      farm_id: String(prod.farm_id || ''),
      name: prod.name || '',
      variety: prod.variety || '',
      category: prod.category || 'Trái cây',
      description: prod.description || '',
      storage_guide: prod.storage_guide || '',
      usage_guide: prod.usage_guide || '',
      image_url: prod.image_url || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.farm_id || !form.name.trim()) {
      toast.warning('Vui lòng chọn nông trại và nhập tên sản phẩm.');
      return;
    }

    setSaving(true);
    const payload = {
      ...form,
      farm_id: Number(form.farm_id),
      name: form.name.trim(),
    };

    try {
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
        toast.success('Đã cập nhật thông tin sản phẩm.');
      } else {
        await api.post('/products', payload);
        toast.success('Đã tạo sản phẩm mới thành công.');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể lưu sản phẩm.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/products/${deleteTarget.id}`);
      toast.success(`Đã xóa sản phẩm "${deleteTarget.name}".`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xóa sản phẩm này (có thể đang có lô hàng).'));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = products.filter((p) => {
    if (farmFilter && String(p.farm_id) !== farmFilter) return false;
    if (!search.trim()) return true;
    const kw = search.toLowerCase();
    return (
      p.name?.toLowerCase().includes(kw) ||
      p.variety?.toLowerCase().includes(kw) ||
      p.category?.toLowerCase().includes(kw) ||
      p.farm_name?.toLowerCase().includes(kw)
    );
  });

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Quản lý toàn bộ Sản phẩm' : 'Danh mục Sản phẩm nông sản'}
        subtitle="Quản lý thông tin giống, danh mục, ảnh thực tế và hướng dẫn bảo quản / sử dụng"
        actions={
          <button
            type="button"
            onClick={openCreate}
            disabled={farms.length === 0}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Thêm sản phẩm
          </button>
        }
      />

      {/* Filters */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên sản phẩm, giống, danh mục..."
            className="input-field pl-10"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={farmFilter}
            onChange={(e) => setFarmFilter(e.target.value)}
            aria-label="Lọc theo nông trại"
            className="input-field"
          >
            <option value="">Tất cả nông trại</option>
            {farms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-end text-sm text-earth-500 sm:col-span-2">
          <strong className="mr-1 text-earth-900">{filtered.length}</strong> sản phẩm
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : loading ? (
        <CardGridSkeleton count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Chưa có sản phẩm nào"
          description={
            farms.length === 0
              ? 'Bạn cần tạo ít nhất một Nông trại trước khi thêm sản phẩm.'
              : 'Hãy thêm sản phẩm nông sản đầu tiên để tạo lô hàng và mã QR.'
          }
          action={
            farms.length > 0 && (
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="h-4 w-4" />
                Thêm sản phẩm
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((prod) => (
            <div key={prod.id} className="card flex flex-col overflow-hidden">
              <div className="relative h-44 bg-earth-100">
                <SmartImage
                  src={prod.image_url}
                  alt={prod.name}
                  className="h-full w-full object-cover"
                  containerClassName="h-full w-full"
                />
                {prod.category && (
                  <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-brand-800 shadow-sm">
                    {prod.category}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col p-4">
                <h2 className="text-base font-bold text-earth-900">{prod.name}</h2>
                {prod.variety && (
                  <p className="mt-0.5 text-xs font-medium text-earth-500">Giống: {prod.variety}</p>
                )}
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-brand-700">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {prod.farm_name || farms.find((f) => f.id === prod.farm_id)?.name || '—'}
                  </span>
                </p>
                {prod.description && (
                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-earth-600">
                    {prod.description}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-earth-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(prod)}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(prod)}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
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

      {/* Modal Create/Edit Product */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm nông sản mới'}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" form="product-form" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="prod-farm" className="label-field">
                Nông trại / Hợp tác xã <span className="text-red-500">*</span>
              </label>
              <select
                id="prod-farm"
                required
                value={form.farm_id}
                onChange={(e) => setForm({ ...form, farm_id: e.target.value })}
                className="input-field"
              >
                <option value="">-- Chọn nông trại --</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.province})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-name" className="label-field">
                Tên sản phẩm <span className="text-red-500">*</span>
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Xoài Cát Hòa Lộc"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="prod-variety" className="label-field">
                Giống cây trồng
              </label>
              <input
                id="prod-variety"
                type="text"
                value={form.variety}
                onChange={(e) => setForm({ ...form, variety: e.target.value })}
                placeholder="VD: Cát Hòa Lộc thuần chủng"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-cat" className="label-field">
                Danh mục
              </label>
              <select
                id="prod-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-desc" className="label-field">
                Mô tả sản phẩm
              </label>
              <textarea
                id="prod-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Đặc điểm hương vị, tiêu chuẩn chất lượng..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-storage" className="label-field">
                Hướng dẫn bảo quản
              </label>
              <textarea
                id="prod-storage"
                rows={2}
                value={form.storage_guide}
                onChange={(e) => setForm({ ...form, storage_guide: e.target.value })}
                placeholder="VD: Bảo quản nơi thoáng mát 12-15°C hoặc ngăn mát tủ lạnh sau khi chín..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-usage" className="label-field">
                Hướng dẫn sử dụng
              </label>
              <textarea
                id="prod-usage"
                rows={2}
                value={form.usage_guide}
                onChange={(e) => setForm({ ...form, usage_guide: e.target.value })}
                placeholder="VD: Rửa sạch vỏ trước khi gọt, ngon nhất khi ăn tươi..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <ImageUploadField
                label="Ảnh thực tế sản phẩm"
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
        title="Xác nhận xóa sản phẩm"
        message={`Bạn có chắc chắn muốn xóa sản phẩm "${deleteTarget?.name}"?`}
        confirmLabel="Xóa sản phẩm"
      />
    </div>
  );
}
