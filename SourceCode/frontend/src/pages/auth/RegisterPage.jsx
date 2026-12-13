import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, Loader2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/format';

const REG_COPY = {
  vi: {
    title: 'Tạo tài khoản mới',
    subtitle: 'Tham gia hệ thống truy xuất nguồn gốc nông sản D4T AgriTrace',
    pwMinErr: 'Mật khẩu phải có ít nhất 3 ký tự.',
    pwMismatchErr: 'Xác nhận mật khẩu không khớp.',
    regSuccess: 'Đăng ký tài khoản thành công!',
    regErr: 'Không thể đăng ký tài khoản. Vui lòng kiểm tra lại thông tin.',
    fullName: 'Họ và tên',
    fullNamePh: 'Nguyễn Văn An',
    phone: 'Số điện thoại',
    accountLabel: 'Tài khoản / Email',
    accountPh: 'VD: nongtrai01 hoặc email@domain.vn',
    accountType: 'Loại tài khoản',
    consumer: 'Người tiêu dùng',
    producer: 'Nhà sản xuất / HTX',
    org: 'Đơn vị / HTX (nếu có)',
    orgPh: 'HTX Nông sản...',
    password: 'Mật khẩu',
    passwordPh: 'Tối thiểu 3 ký tự',
    confirmPw: 'Xác nhận mật khẩu',
    confirmPwPh: 'Nhập lại mật khẩu',
    submitBtn: 'Đăng ký tài khoản',
    haveAccount: 'Đã có tài khoản?',
    loginLink: 'Đăng nhập',
  },
  en: {
    title: 'Create Account',
    subtitle: 'Join the D4T AgriTrace agricultural traceability platform',
    pwMinErr: 'Password must be at least 3 characters.',
    pwMismatchErr: 'Password confirmation does not match.',
    regSuccess: 'Account created successfully!',
    regErr: 'Could not create account. Please check your details.',
    fullName: 'Full Name',
    fullNamePh: 'John Nguyen',
    phone: 'Phone Number',
    accountLabel: 'Username / Email',
    accountPh: 'e.g. farm01 or email@domain.com',
    accountType: 'Account Role',
    consumer: 'Consumer',
    producer: 'Producer / Cooperative',
    org: 'Organization / Coop (optional)',
    orgPh: 'Green Agricultural Coop...',
    password: 'Password',
    passwordPh: 'At least 3 characters',
    confirmPw: 'Confirm Password',
    confirmPwPh: 'Re-enter password',
    submitBtn: 'Create Account',
    haveAccount: 'Already have an account?',
    loginLink: 'Sign In',
  },
};

export default function RegisterPage() {
  const { register } = useAuth();
  const { lang } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();
  const t = REG_COPY[lang] || REG_COPY.vi;

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    organization: '',
    role: 'CONSUMER',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password.length < 3) {
      setError(t.pwMinErr);
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(t.pwMismatchErr);
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        organization: form.organization.trim(),
        role: form.role,
        password: form.password,
      });
      toast.success(t.regSuccess);
      if (user?.role === 'PRODUCER' || user?.role === 'ADMIN') {
        navigate('/dashboard', { replace: true });
      } else if (user?.id) {
        navigate('/profile', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setError(lang === 'en' ? t.regErr : getErrorMessage(err, t.regErr));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-lg flex-col justify-center px-4 py-10">
      <div className="card p-6 sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-sm">
            <Sprout className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-earth-900">{t.title}</h1>
          <p className="mt-1 text-sm text-earth-600">{t.subtitle}</p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-name" className="label-field">
                {t.fullName} <span className="text-red-500">*</span>
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder={t.fullNamePh}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="label-field">
                {t.phone}
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0901234567"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="label-field">
              {t.accountLabel} <span className="text-red-500">*</span>
            </label>
            <input
              id="reg-email"
              type="text"
              required
              autoComplete="username"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder={t.accountPh}
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-role" className="label-field">
                {t.accountType}
              </label>
              <select
                id="reg-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="input-field"
              >
                <option value="CONSUMER">{t.consumer}</option>
                <option value="PRODUCER">{t.producer}</option>
              </select>
            </div>
            <div>
              <label htmlFor="reg-org" className="label-field">
                {t.org}
              </label>
              <input
                id="reg-org"
                type="text"
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                placeholder={t.orgPh}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-pw" className="label-field">
                {t.password} <span className="text-red-500">*</span>
              </label>
              <input
                id="reg-pw"
                type="password"
                required
                minLength={3}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={t.passwordPh}
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="reg-pw2" className="label-field">
                {t.confirmPw} <span className="text-red-500">*</span>
              </label>
              <input
                id="reg-pw2"
                type="password"
                required
                minLength={3}
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder={t.confirmPwPh}
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {t.submitBtn}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-earth-600">
          {t.haveAccount}{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:underline">
            {t.loginLink}
          </Link>
        </p>
      </div>
    </div>
  );
}
