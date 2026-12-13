import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  Loader2,
  Image as ImageIcon,
  AlertCircle,
  Inbox,
  RefreshCw,
} from 'lucide-react';
import { uploadImageFile } from '../../api/client';
import { getErrorMessage, resolveImageUrl } from '../../utils/format';

export function Modal({ isOpen, onClose, title, subtitle, maxWidth = 'max-w-xl', children, footer }) {
  const closeBtnRef = useRef(null);
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKeyDown);
    const timerId = setTimeout(() => {
      if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
        closeBtnRef.current?.focus();
      }
    }, 30);
    return () => {
      clearTimeout(timerId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-earth-900/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ${maxWidth}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-earth-200 px-5 py-4 sm:px-6">
          <div>
            <h2 id="modal-title" className="text-lg font-bold text-earth-900">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-sm text-earth-500">{subtitle}</p>}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-earth-400 transition-colors hover:bg-earth-100 hover:text-earth-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-earth-200 bg-earth-50/70 px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Xác nhận thao tác',
  message,
  confirmLabel = 'Xác nhận',
  danger = true,
  loading = false,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary" disabled={loading}>
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={danger ? 'btn-danger' : 'btn-primary'}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-earth-700">{message}</p>
    </Modal>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'Chưa có dữ liệu', description, action }) {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-earth-300 bg-white/70 px-6 py-12 text-center"
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-earth-900">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-earth-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Không thể tải dữ liệu.', onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/70 px-6 py-10 text-center"
    >
      <AlertCircle className="mb-2.5 h-8 w-8 text-red-600" aria-hidden="true" />
      <p className="text-sm font-medium text-red-900">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-4">
          <RefreshCw className="h-4 w-4" />
          Thử lại
        </button>
      )}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Đang tải dữ liệu"
      className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card overflow-hidden p-4">
          <div className="h-44 w-full animate-pulse rounded-xl bg-earth-200/80" />
          <div className="mt-4 h-5 w-3/4 animate-pulse rounded bg-earth-200" />
          <div className="mt-2 h-4 w-1/2 animate-pulse rounded bg-earth-100" />
          <div className="mt-4 flex gap-2">
            <div className="h-6 w-20 animate-pulse rounded-full bg-earth-100" />
            <div className="h-6 w-24 animate-pulse rounded-full bg-earth-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div role="status" aria-busy="true" aria-label="Đang tải bảng dữ liệu" className="card p-5 space-y-3">
      <div className="h-8 w-full animate-pulse rounded-lg bg-earth-100" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-12 w-full animate-pulse rounded-lg bg-earth-100/70" />
      ))}
    </div>
  );
}

export function SmartImage({ src, alt, className = '', containerClassName = '', onClick }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!resolved || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-earth-100 text-earth-400 ${containerClassName || className}`}
      >
        <ImageIcon className="h-8 w-8 opacity-60" aria-hidden="true" />
        <span className="mt-1 text-xs">Chưa có ảnh</span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt || 'Hình ảnh nông sản'}
      loading="lazy"
      onError={() => setFailed(true)}
      onClick={onClick}
      className={className}
    />
  );
}

export function ImageUploadField({ label = 'Hình ảnh', value, onChange, hint = 'JPG, PNG, WebP (tối đa 5MB)' }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (file.size > 5 * 1024 * 1024) {
      setError('Ảnh vượt quá kích thước 5MB.');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      if (url) {
        onChange(url);
      } else {
        setError('Không nhận được đường dẫn ảnh từ máy chủ.');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Tải ảnh lên thất bại.'));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <label className="label-field">{label}</label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="h-28 w-full overflow-hidden rounded-xl border border-earth-200 bg-earth-50 sm:w-36 sm:shrink-0">
          <SmartImage
            src={value}
            alt={label}
            className="h-full w-full object-cover"
            containerClassName="h-full w-full"
          />
        </div>
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="btn-secondary"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {uploading ? 'Đang tải lên...' : 'Chọn ảnh từ máy'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="text-xs font-medium text-red-600 hover:underline"
              >
                Xóa ảnh
              </button>
            )}
          </div>
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/uploads/images/..."
            className="input-field py-1.5 text-xs"
          />
          <p className="text-xs text-earth-500">{hint}</p>
          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export function Lightbox({ image, caption, onClose }) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!image) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [image]);

  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh phóng to"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng xem ảnh"
        className="absolute right-4 top-4 rounded-full bg-white/15 p-2.5 text-white transition-colors hover:bg-white/25"
      >
        <X className="h-6 w-6" />
      </button>
      <div className="max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
        <img
          src={resolveImageUrl(image)}
          alt={caption || 'Ảnh phóng to'}
          className="max-h-[80vh] w-auto rounded-xl object-contain shadow-2xl"
        />
        {caption && <p className="mt-3 text-center text-sm text-white/90">{caption}</p>}
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-earth-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-earth-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
