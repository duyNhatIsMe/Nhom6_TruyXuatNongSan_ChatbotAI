import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Sprout, Mail, Lock, Eye, EyeOff, Loader2, Shield, Tractor, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/format';

const LOGIN_COPY = {
  vi: {
    title: 'Đăng nhập hệ thống',
    subtitle: 'Quản lý nông trại, nhật ký sản xuất và truy xuất mã QR',
    missingErr: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.',
    invalidErr: 'Tài khoản hoặc mật khẩu không chính xác.',
    welcomeToast: (name) => `Chào mừng ${name} quay trở lại!`,
    accountLabel: 'Tài khoản / Email',
    accountPh: 'VD: admin, producer1 hoặc email@...',
    passwordLabel: 'Mật khẩu',
    forgotLink: 'Quên mật khẩu?',
    showPw: 'Hiện mật khẩu',
    hidePw: 'Ẩn mật khẩu',
    submitBtn: 'Đăng nhập',
    noAccount: 'Chưa có tài khoản?',
    registerLink: 'Đăng ký ngay',
    demoTitle: 'Điền nhanh tài khoản dùng thử',
    roles: {
      admin: 'Quản trị viên',
      producer1: 'Nhà sản xuất 1',
      producer2: 'Nhà sản xuất 2',
      user: 'Người tiêu dùng',
    },
  },
  en: {
    title: 'Sign In',
    subtitle: 'Manage farms, production logs, and QR traceability labels',
    missingErr: 'Please enter both your username/email and password.',
    invalidErr: 'Invalid username/email or password.',
    welcomeToast: (name) => `Welcome back, ${name}!`,
    accountLabel: 'Username / Email',
    accountPh: 'e.g. admin, producer1 or email@...',
    passwordLabel: 'Password',
    forgotLink: 'Forgot password?',
    showPw: 'Show password',
    hidePw: 'Hide password',
    submitBtn: 'Sign In',
    noAccount: "Don't have an account?",
    registerLink: 'Register now',
    demoTitle: 'Quick-fill demo accounts',
    roles: {
      admin: 'Administrator',
      producer1: 'Producer 1',
      producer2: 'Producer 2',
      user: 'Consumer',
    },
  },
};

const DEMO_ACCOUNTS = [
  { id: 'admin', hint: 'admin / 123', role: 'ADMIN', email: 'admin', password: '123', icon: Shield },
  { id: 'producer1', hint: 'producer1 / 123', role: 'PRODUCER', email: 'producer1', password: '123', icon: Tractor },
  { id: 'producer2', hint: 'producer2 / 123', role: 'PRODUCER', email: 'producer2', password: '123', icon: Tractor },
  { id: 'user', hint: 'user / 123', role: 'CONSUMER', email: 'user', password: '123', icon: User },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { lang } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const t = LOGIN_COPY[lang] || LOGIN_COPY.vi;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(t.missingErr);
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(t.welcomeToast(user.full_name || user.email));
      const from = location.state?.from;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else if (user.role === 'ADMIN' || user.role === 'PRODUCER') {
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/profile', { replace: true });
      }
    } catch (err) {
      setError(lang === 'en' ? t.invalidErr : getErrorMessage(err, t.invalidErr));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md flex-col justify-center px-4 py-10">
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
          <div>
            <label htmlFor="login-email" className="label-field">
              {t.accountLabel}
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="text"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.accountPh}
                className="input-field pl-10"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-password" className="text-sm font-medium text-earth-800">
                {t.passwordLabel}
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                {t.forgotLink}
              </Link>
            </div>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400"
                aria-hidden="true"
              />
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? t.hidePw : t.showPw}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-earth-400 hover:text-earth-700"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t.submitBtn}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-earth-600">
          {t.noAccount}{' '}
          <Link to="/register" className="font-semibold text-brand-700 hover:underline">
            {t.registerLink}
          </Link>
        </p>

        {/* Quick-fill Demo Accounts */}
        <div className="mt-6 border-t border-earth-200 pt-5">
          <p className="mb-2.5 text-center text-xs font-semibold text-earth-500">{t.demoTitle}</p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => fillDemo(acc)}
                  className="flex flex-col items-center gap-0.5 rounded-xl border border-earth-200 bg-earth-50 px-2.5 py-2 text-xs font-semibold text-earth-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                >
                  <Icon className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  <span className="text-center leading-tight">{t.roles[acc.id]}</span>
                  <span className="font-mono text-[11px] font-normal text-earth-500">
                    {acc.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
