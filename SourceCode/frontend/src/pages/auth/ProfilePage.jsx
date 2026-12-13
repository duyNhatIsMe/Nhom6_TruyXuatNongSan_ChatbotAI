import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { User, Save, Loader2, Flag, ExternalLink } from 'lucide-react';
import { api, extractArray } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { EmptyState, PageHeader } from '../../components/common/UI';
import {
  formatDateTime,
  getErrorMessage,
  getReportStatusInfo,
  ROLE_LABELS,
} from '../../utils/format';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    organization: user?.organization || '',
    current_password: '',
    new_password: '',
  });
  const [saving, setSaving] = useState(false);

  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(true);

  useEffect(() => {
    if (user) {
      setForm({
        full_name: user.full_name || '',
        phone: user.phone || '',
        organization: user.organization || '',
        current_password: '',
        new_password: '',
      });
    }
  }, [user]);

  useEffect(() => {
    const loadReports = async () => {
      setLoadingReports(true);
      try {
        const res = await api.get('/reports');
        setReports(extractArray(res, ['reports', 'items']));
      } catch {
        setReports([]);
      } finally {
        setLoadingReports(false);
      }
    };
    loadReports();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        organization: form.organization.trim(),
      };
      if (form.new_password.trim()) {
        if (!form.current_password) {
          toast.warning('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu mới.');
          setSaving(false);
          return;
        }
        payload.current_password = form.current_password;
        payload.new_password = form.new_password.trim();
      }
      await updateProfile(payload);
      setForm((prev) => ({ ...prev, current_password: '', new_password: '' }));
      toast.success('Đã cập nhật hồ sơ cá nhân.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể cập nhật thông tin.'));
    } finally {
      setSaving(false);
    }
  };

  const roleMeta = ROLE_LABELS[user?.role] || ROLE_LABELS.CONSUMER;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        title="Hồ sơ cá nhân & Báo cáo của tôi"
        subtitle="Cập nhật thông tin tài khoản và theo dõi trạng thái các báo cáo nghi vấn bạn đã gửi"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <div className="card p-6 lg:col-span-5">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <User className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-earth-900">{user?.full_name}</h2>
              <span
                className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${roleMeta.color}`}
              >
                {roleMeta.vi}
              </span>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="label-field">Tài khoản / Email</label>
              <input type="text" value={user?.email || ''} disabled className="input-field" />
            </div>
            <div>
              <label htmlFor="prof-name" className="label-field">
                Họ và tên
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className="label-field">
                Số điện thoại
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="prof-org" className="label-field">
                Đơn vị / Tổ chức
              </label>
              <input
                id="prof-org"
                type="text"
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="prof-cur-pw" className="label-field">
                Mật khẩu hiện tại (nếu muốn đổi mật khẩu)
              </label>
              <input
                id="prof-cur-pw"
                type="password"
                value={form.current_password}
                onChange={(e) => setForm({ ...form, current_password: e.target.value })}
                placeholder="••••••••"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="prof-pw" className="label-field">
                Mật khẩu mới (để trống nếu giữ nguyên)
              </label>
              <input
                id="prof-pw"
                type="password"
                minLength={3}
                value={form.new_password}
                onChange={(e) => setForm({ ...form, new_password: e.target.value })}
                placeholder="Tối thiểu 3 ký tự"
                className="input-field"
              />
            </div>
            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Lưu thay đổi
            </button>
          </form>
        </div>

        {/* Reports Submitted */}
        <div className="card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-earth-900">
              Báo cáo nghi vấn đã gửi ({reports.length})
            </h2>
          </div>

          {loadingReports ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-xl bg-earth-100" />
              ))}
            </div>
          ) : reports.length === 0 ? (
            <EmptyState
              icon={Flag}
              title="Chưa có báo cáo nghi vấn nào"
              description="Khi phát hiện dấu hiệu bất thường trên một lô nông sản, bạn có thể gửi báo cáo ngay tại trang truy xuất."
              action={
                <Link to="/search" className="btn-secondary">
                  Tra cứu lô nông sản
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => {
                const statusInfo = getReportStatusInfo(rep.status);
                return (
                  <div
                    key={rep.id}
                    className="rounded-xl border border-earth-200 bg-earth-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.color}`}
                      >
                        {statusInfo.label}
                      </span>
                      <span className="text-xs text-earth-500">
                        {formatDateTime(rep.created_at)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-bold text-earth-900">{rep.reason}</p>
                    <p className="mt-1 text-xs leading-relaxed text-earth-600">{rep.description}</p>
                    {rep.resolution_note && (
                      <div className="mt-2.5 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-900">
                        <strong>Phản hồi xử lý:</strong> {rep.resolution_note}
                      </div>
                    )}
                    {rep.trace_code && (
                      <div className="mt-2.5">
                        <Link
                          to={`/trace/${rep.trace_code}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                        >
                          Xem lô {rep.trace_code}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
