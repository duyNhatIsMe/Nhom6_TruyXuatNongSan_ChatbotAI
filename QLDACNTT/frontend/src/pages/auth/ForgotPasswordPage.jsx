import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, ArrowLeft, CheckCircle2, Copy } from 'lucide-react';
import { api, unwrap } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/format';

export default function ForgotPasswordPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [previewToken, setPreviewToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRequestToken = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      const data = unwrap(res) || {};
      const token =
        data.reset_token_preview || data.reset_token || data.resetToken || data.preview_token || data.token || '';
      setPreviewToken(token);
      if (token) setResetToken(token);
      toast.success('Đã tạo mã xác nhận khôi phục mật khẩu.');
      setStep(2);
    } catch (err) {
      setError(getErrorMessage(err, 'Không tìm thấy tài khoản hoặc không thể tạo mã xác nhận.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 3) {
      setError('Mật khẩu mới phải có ít nhất 3 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        email: email.trim(),
        token: resetToken.trim(),
        new_password: newPassword,
      });
      toast.success('Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay.');
      navigate('/login');
    } catch (err) {
      setError(getErrorMessage(err, 'Mã xác nhận không hợp lệ hoặc đã hết hạn.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md flex-col justify-center px-4 py-10">
      <div className="card p-6 sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-harvest-100 text-harvest-700">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-earth-900">
            {step === 1 ? 'Quên mật khẩu' : 'Đặt lại mật khẩu mới'}
          </h1>
          <p className="mt-1 text-sm text-earth-600">
            {step === 1
              ? 'Nhập tài khoản hoặc email để nhận mã xác nhận đặt lại mật khẩu'
              : 'Nhập mã xác nhận và thiết lập mật khẩu mới cho tài khoản của bạn'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleRequestToken} className="mt-6 space-y-4">
            <div>
              <label htmlFor="fp-email" className="label-field">
                Tài khoản / Email
              </label>
              <input
                id="fp-email"
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="VD: producer1 hoặc email@..."
                className="input-field"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Gửi yêu cầu mã xác nhận
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
            {previewToken && (
              <div className="rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-xs text-brand-900">
                <p className="font-semibold">Mã xác nhận khôi phục (môi trường demo):</p>
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 font-mono text-sm font-bold text-brand-800">
                  <span className="truncate">{previewToken}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(previewToken);
                      toast.info('Đã sao chép mã xác nhận.');
                    }}
                    className="rounded p-1 text-earth-500 hover:bg-earth-100"
                    aria-label="Sao chép mã"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="fp-token" className="label-field">
                Mã xác nhận
              </label>
              <input
                id="fp-token"
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Nhập mã xác nhận"
                className="input-field font-mono"
              />
            </div>

            <div>
              <label htmlFor="fp-pw" className="label-field">
                Mật khẩu mới
              </label>
              <input
                id="fp-pw"
                type="password"
                required
                minLength={3}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 3 ký tự"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="fp-pw2" className="label-field">
                Xác nhận mật khẩu mới
              </label>
              <input
                id="fp-pw2"
                type="password"
                required
                minLength={3}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Đặt lại mật khẩu
            </button>
          </form>
        )}

        <div className="mt-5 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-earth-600 hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
}
