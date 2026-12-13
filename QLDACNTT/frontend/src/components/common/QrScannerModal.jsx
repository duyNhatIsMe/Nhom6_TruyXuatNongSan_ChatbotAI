import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import {
  Camera,
  Upload,
  QrCode,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Image as ImageIcon,
  ShieldCheck,
} from 'lucide-react';
import { Modal } from './UI';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';

const SCANNER_COPY = {
  vi: {
    modalTitle: 'Quét mã QR truy xuất nguồn gốc',
    modalSub: 'Quét trực tiếp bằng camera hoặc tải ảnh tem mã QR (.png/.jpg) để mở khóa thông tin lô hàng',
    tabCamera: 'Quét bằng Camera',
    tabUpload: 'Tải ảnh mã QR',
    startCamera: 'Bật camera quét mã',
    startingCamera: 'Đang mở camera...',
    cameraHint: 'Đưa mã QR trên tem sản phẩm vào giữa khung hình',
    cameraUnsupported:
      'Trình duyệt hiện tại không hỗ trợ mở camera trực tiếp (hoặc kết nối HTTP LAN bị chặn quyền camera). Bạn hãy dùng Camera điện thoại quét tem QR, hoặc chuyển sang tab "Tải ảnh mã QR".',
    cameraDenied:
      'Không thể truy cập camera (thiết bị không có camera hoặc bạn chưa cấp quyền). Bạn có thể chuyển sang tab "Tải ảnh mã QR" để xác thực ngay.',
    switchToUpload: 'Chuyển sang tải ảnh mã QR',
    uploadTitle: 'Chọn hoặc kéo thả ảnh mã QR tại đây',
    uploadSub: 'Hỗ trợ file ảnh tem QR định dạng PNG, JPG, WebP xuất từ hệ thống D4T AgriTrace',
    chooseFile: 'Chọn ảnh mã QR từ máy',
    decoding: 'Đang giải mã QR...',
    invalidQr:
      'Ảnh không chứa mã QR truy xuất D4T AgriTrace hợp lệ (hoặc thiếu chữ ký xác thực QR). Vui lòng dùng đúng tem QR do hệ thống phát hành.',
    noQrFound:
      'Không nhận diện được mã QR trong ảnh này. Hãy chọn ảnh tem QR rõ nét hơn.',
    readImgFailed: 'Không thể đọc tệp hình ảnh này. Vui lòng chọn tệp PNG hoặc JPG hợp lệ.',
    scanSuccess: (code) => `Xác thực mã QR thành công! Đang mở thông tin lô ${code}...`,
    retryCamera: 'Thử mở lại camera',
  },
  en: {
    modalTitle: 'Scan Traceability QR Code',
    modalSub: 'Scan live with your camera or upload a QR label image (.png/.jpg) to unlock batch details',
    tabCamera: 'Scan with Camera',
    tabUpload: 'Upload QR Image',
    startCamera: 'Enable Camera Scanner',
    startingCamera: 'Opening camera...',
    cameraHint: 'Align the product QR label inside the frame',
    cameraUnsupported:
      'Live camera access is unavailable in this browser context (or blocked on non-HTTPS LAN). Scan the label with your phone camera, or switch to the "Upload QR Image" tab.',
    cameraDenied:
      'Could not access the camera (no camera detected or permission denied). Switch to the "Upload QR Image" tab to verify immediately.',
    switchToUpload: 'Switch to Upload QR Image',
    uploadTitle: 'Select or drop a QR code image here',
    uploadSub: 'Supports PNG, JPG, and WebP QR label images issued by D4T AgriTrace',
    chooseFile: 'Choose QR Image File',
    decoding: 'Decoding QR code...',
    invalidQr:
      'This QR code is not a valid signed D4T AgriTrace label. Please scan or upload an official QR label issued by the system.',
    noQrFound: 'No QR code could be detected in this image. Please try a clearer QR label image.',
    readImgFailed: 'Could not read this image file. Please select a valid PNG or JPG file.',
    scanSuccess: (code) => `QR verified! Opening traceability details for batch ${code}...`,
    retryCamera: 'Retry Camera',
  },
};

export function parseSignedQrText(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  try {
    const url = /^https?:\/\//i.test(trimmed)
      ? new URL(trimmed)
      : new URL(trimmed.startsWith('/') ? trimmed : `/${trimmed}`, window.location.origin);

    const match = url.pathname.match(/\/trace\/([^/?#]+)/i);
    if (!match) return null;

    const traceCode = decodeURIComponent(match[1]).trim();
    const qrToken = (url.searchParams.get('qr') || '').trim();
    if (!traceCode || !qrToken) return null;

    return {
      traceCode,
      qrToken,
      path: `/trace/${encodeURIComponent(traceCode)}?qr=${encodeURIComponent(qrToken)}`,
    };
  } catch {
    return null;
  }
}

export function QrScannerPanel({
  active = true,
  defaultTab = 'camera',
  onSuccess,
}) {
  const { lang } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();
  const t = SCANNER_COPY[lang] || SCANNER_COPY.vi;

  const [tab, setTab] = useState(defaultTab);
  const [cameraState, setCameraState] = useState('idle'); // idle | starting | active | error
  const [cameraError, setCameraError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [decoding, setDecoding] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileInputRef = useRef(null);
  const handledRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDecodedRaw = useCallback(
    (rawText, source) => {
      const parsed = parseSignedQrText(rawText);
      if (!parsed) {
        if (source === 'upload') {
          setUploadError(t.invalidQr);
        } else {
          setCameraError(t.invalidQr);
        }
        return false;
      }

      handledRef.current = true;
      stopCamera();
      toast.success(t.scanSuccess(parsed.traceCode));
      if (onSuccess) {
        onSuccess(parsed);
      } else {
        navigate(parsed.path);
      }
      return true;
    },
    [navigate, onSuccess, stopCamera, t, toast]
  );

  const startCamera = useCallback(async () => {
    stopCamera();
    handledRef.current = false;
    setCameraError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraError(t.cameraUnsupported);
      return;
    }

    setCameraState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
      }
      setCameraState('active');

      const scanFrame = () => {
        if (handledRef.current || !videoRef.current || !canvasRef.current) return;
        const video = videoRef.current;
        if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
          const canvas = canvasRef.current;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (code?.data) {
            const ok = handleDecodedRaw(code.data, 'camera');
            if (ok) return;
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      stopCamera();
      setCameraState('error');
      setCameraError(t.cameraDenied);
    }
  }, [handleDecodedRaw, stopCamera, t.cameraDenied, t.cameraUnsupported]);

  useEffect(() => {
    if (!active) {
      stopCamera();
      setCameraState('idle');
      return;
    }
    if (tab === 'camera') {
      startCamera();
    } else {
      stopCamera();
      setCameraState('idle');
    }
    return () => {
      stopCamera();
    };
  }, [active, tab, startCamera, stopCamera]);

  const decodeImageFile = (file) => {
    if (!file) return;
    setUploadError('');
    setDecoding(true);

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxDim = 1200;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        // Add quiet-zone white margin so tightly-cropped QR PNGs decode reliably
        const pad = 20;
        const canvas = document.createElement('canvas');
        canvas.width = width + pad * 2;
        canvas.height = height + pad * 2;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, pad, pad, width, height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (!decoded?.data) {
          setUploadError(t.noQrFound);
        } else {
          handleDecodedRaw(decoded.data, 'upload');
        }
      } catch {
        setUploadError(t.readImgFailed);
      } finally {
        URL.revokeObjectURL(objectUrl);
        setDecoding(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setDecoding(false);
      setUploadError(t.readImgFailed);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };

    img.src = objectUrl;
  };

  return (
    <div className="space-y-4">
      {/* Mode Switch Tabs */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-earth-200 bg-earth-100/80 p-1"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'camera'}
          onClick={() => {
            setUploadError('');
            setTab('camera');
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
            tab === 'camera'
              ? 'bg-brand-700 text-white shadow-sm'
              : 'text-earth-700 hover:bg-white/80'
          }`}
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          {t.tabCamera}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'upload'}
          onClick={() => {
            setCameraError('');
            setTab('upload');
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
            tab === 'upload'
              ? 'bg-brand-700 text-white shadow-sm'
              : 'text-earth-700 hover:bg-white/80'
          }`}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          {t.tabUpload}
        </button>
      </div>

      {/* Tab 1: Live Camera Scanner */}
      {tab === 'camera' && (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-2xl border border-earth-200 bg-earth-900">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`aspect-[4/3] w-full object-cover ${
                cameraState === 'active' ? 'block' : 'hidden'
              }`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraState === 'active' && (
              <>
                {/* Scanning reticle */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-48 w-48 rounded-2xl border-2 border-brand-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)] sm:h-56 sm:w-56" />
                </div>
                <div className="absolute inset-x-0 bottom-3 flex justify-center px-3">
                  <span className="rounded-full bg-black/70 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
                    {t.cameraHint}
                  </span>
                </div>
              </>
            )}

            {cameraState !== 'active' && (
              <div className="flex min-h-[240px] flex-col items-center justify-center bg-earth-50 p-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                  <Camera className="h-6 w-6" aria-hidden="true" />
                </div>
                {cameraState === 'starting' ? (
                  <p className="mt-3 text-sm font-medium text-earth-600">{t.startingCamera}</p>
                ) : cameraError ? (
                  <>
                    <p className="mt-3 max-w-md text-xs leading-relaxed text-earth-700">
                      {cameraError}
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={startCamera} className="btn-secondary py-2 text-xs">
                        <RefreshCw className="h-3.5 w-3.5" />
                        {t.retryCamera}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('upload')}
                        className="btn-primary py-2 text-xs"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {t.switchToUpload}
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="btn-primary mt-4"
                  >
                    <Camera className="h-4 w-4" />
                    {t.startCamera}
                  </button>
                )}
              </div>
            )}
          </div>

          {cameraState === 'active' && cameraError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{cameraError}</span>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Upload QR Image */}
      {tab === 'upload' && (
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer?.files?.[0];
              if (file) decodeImageFile(file);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition-colors ${
              dragActive
                ? 'border-brand-600 bg-brand-50'
                : 'border-earth-300 bg-earth-50/70 hover:border-brand-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => decodeImageFile(e.target.files?.[0])}
              className="hidden"
            />
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
              {decoding ? (
                <QrCode className="h-6 w-6 animate-pulse" aria-hidden="true" />
              ) : (
                <ImageIcon className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <p className="mt-3 text-sm font-bold text-earth-900">
              {decoding ? t.decoding : t.uploadTitle}
            </p>
            <p className="mt-1 max-w-sm text-xs text-earth-500">{t.uploadSub}</p>
            <button
              type="button"
              disabled={decoding}
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary mt-4"
            >
              <Upload className="h-4 w-4" />
              {t.chooseFile}
            </button>
          </div>

          {uploadError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function QrScannerModal({ isOpen, onClose, defaultTab = 'camera' }) {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const t = SCANNER_COPY[lang] || SCANNER_COPY.vi;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.modalTitle}
      subtitle={t.modalSub}
      maxWidth="max-w-lg"
    >
      <QrScannerPanel
        active={isOpen}
        defaultTab={defaultTab}
        onSuccess={(parsed) => {
          onClose?.();
          navigate(parsed.path);
        }}
      />
    </Modal>
  );
}
