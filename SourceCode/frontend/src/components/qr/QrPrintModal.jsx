import React, { useEffect, useState } from 'react';
import {
  Download,
  FileText,
  Printer,
  QrCode,
  ExternalLink,
  Loader2,
  Leaf,
  Award,
  Grid2x2,
  Square,
  MapPin,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, downloadProtectedFile } from '../../api/client';
import { Modal } from '../common/UI';
import { formatDate, getErrorMessage } from '../../utils/format';
import { useToast } from '../../context/ToastContext';

function SupermarketQrLabel({
  productName,
  farmName,
  farmProvince,
  certification,
  traceCode,
  batchNumber,
  harvestDate,
  expiryDate,
  qrObjectUrl,
  loadingImg,
  compact = false,
}) {
  return (
    <div
      className={`qr-label-card overflow-hidden rounded-2xl border-2 border-brand-800 bg-white shadow-sm ${
        compact ? 'text-[11px]' : 'mx-auto max-w-sm'
      }`}
    >
      {/* Top Green Certification Band */}
      <div
        className={`flex items-center justify-between bg-brand-800 text-white ${
          compact ? 'px-3 py-2' : 'px-4 py-2.5'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <Leaf className={compact ? 'h-4 w-4 text-brand-200' : 'h-5 w-5 text-brand-200'} aria-hidden="true" />
          <div className="leading-tight">
            <p className={`font-extrabold uppercase tracking-wide ${compact ? 'text-[10px]' : 'text-xs'}`}>
              TEM TRUY XUẤT NGUỒN GỐC ĐIỆN TỬ
            </p>
            <p className={`text-brand-200 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
              D4T AgriTrace • Chuẩn TCVN 12850
            </p>
          </div>
        </div>
        <QrCode className={compact ? 'h-4 w-4 text-brand-200' : 'h-5 w-5 text-brand-200'} aria-hidden="true" />
      </div>

      {/* Label Main Body */}
      <div className={compact ? 'p-3' : 'p-4'}>
        <div className="text-center">
          <h3
            className={`font-extrabold leading-snug text-earth-900 ${
              compact ? 'line-clamp-1 text-sm' : 'text-lg'
            }`}
          >
            {productName}
          </h3>
          <p
            className={`mt-0.5 flex items-center justify-center gap-1 font-semibold text-brand-800 ${
              compact ? 'truncate text-[11px]' : 'text-xs'
            }`}
          >
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {farmName}
              {farmProvince ? ` • ${farmProvince}` : ''}
            </span>
          </p>
          {certification && (
            <span
              className={`mt-1.5 inline-flex items-center gap-1 rounded-full border border-harvest-200 bg-harvest-50 font-bold text-harvest-700 ${
                compact ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-0.5 text-[11px]'
              }`}
            >
              <Award className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="max-w-[220px] truncate">{certification}</span>
            </span>
          )}
        </div>

        {/* QR Code + Metadata Side-by-Side (compact) or Stacked (single) */}
        <div
          className={
            compact
              ? 'mt-2.5 flex items-center gap-2.5'
              : 'mt-3.5 flex flex-col items-center gap-3'
          }
        >
          <div
            className={`flex shrink-0 items-center justify-center rounded-xl border border-earth-200 bg-white ${
              compact ? 'h-24 w-24 p-1.5' : 'min-h-[196px] w-52 p-2.5'
            }`}
          >
            {loadingImg ? (
              <div className="flex flex-col items-center gap-1.5 text-earth-500">
                <Loader2 className="h-6 w-6 animate-spin text-brand-700" />
                {!compact && <span className="text-xs">Đang tạo mã QR...</span>}
              </div>
            ) : qrObjectUrl ? (
              <img
                src={qrObjectUrl}
                alt={`Mã QR lô ${traceCode}`}
                className={compact ? 'h-full w-full object-contain' : 'h-44 w-44 object-contain'}
              />
            ) : (
              <span className="text-[10px] text-red-600">Lỗi tải QR</span>
            )}
          </div>

          <div
            className={`w-full rounded-xl border border-brand-100 bg-brand-50/60 text-left text-earth-700 ${
              compact ? 'space-y-1 px-2.5 py-2 text-[10px]' : 'px-3.5 py-2.5 text-xs'
            }`}
          >
            <div className="flex items-center justify-between gap-2 py-0.5">
              <span className="text-earth-500">Mã lô:</span>
              <span className="font-mono font-extrabold text-brand-900">{traceCode}</span>
            </div>
            {!compact && (
              <div className="flex items-center justify-between gap-2 border-t border-brand-100 py-1">
                <span className="text-earth-500">Số lô nội bộ:</span>
                <span className="font-semibold text-earth-900">{batchNumber || '—'}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 border-t border-brand-100 py-0.5">
              <span className="text-earth-500">NSX / Thu hoạch:</span>
              <span className="font-semibold text-earth-900">{formatDate(harvestDate)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-brand-100 py-0.5">
              <span className="text-earth-500">HSD:</span>
              <span className="font-semibold text-earth-900">{formatDate(expiryDate)}</span>
            </div>
          </div>
        </div>

        {/* Footer instruction */}
        <p
          className={`mt-2.5 border-t border-dashed border-earth-200 pt-2 text-center font-medium text-earth-600 ${
            compact ? 'text-[9px]' : 'text-[11px]'
          }`}
        >
          Quét bằng Camera điện thoại hoặc Zalo để kiểm chứng nguồn gốc
        </p>
      </div>
    </div>
  );
}

export default function QrPrintModal({ batch, isOpen, onClose }) {
  const toast = useToast();
  const [qrObjectUrl, setQrObjectUrl] = useState('');
  const [loadingImg, setLoadingImg] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [printMode, setPrintMode] = useState('single'); // single | sheet6

  useEffect(() => {
    if (!isOpen || !batch?.id) return;
    let active = true;
    let createdUrl = '';

    const loadQr = async () => {
      setLoadingImg(true);
      try {
        const res = await api.get(`/batches/${batch.id}/qr.png`, {
          params: { t: Date.now() },
          responseType: 'blob',
        });
        if (!active) return;
        createdUrl = window.URL.createObjectURL(res.data);
        setQrObjectUrl(createdUrl);
      } catch (err) {
        if (active) toast.error(getErrorMessage(err, 'Không thể tải ảnh mã QR.'));
      } finally {
        if (active) setLoadingImg(false);
      }
    };

    loadQr();
    return () => {
      active = false;
      if (createdUrl) window.URL.revokeObjectURL(createdUrl);
    };
  }, [isOpen, batch?.id, toast]);

  if (!batch) return null;

  const productName = batch.product_name || batch.product?.name || 'Nông sản sạch';
  const farmName = batch.farm_name || batch.farm?.name || 'Nông trại / HTX';
  const farmProvince = batch.farm_province || batch.farm?.province || '';
  const certification = batch.farm_certification || batch.certification || batch.farm?.certification || '';
  const traceCode = batch.trace_code || '';

  const handleDownload = async (type) => {
    setDownloading(type);
    try {
      const ext = type === 'pdf' ? 'pdf' : 'png';
      await downloadProtectedFile(`/batches/${batch.id}/qr.${ext}`, `QR-${traceCode}.${ext}`);
      toast.success(`Đã tải tem QR (${ext.toUpperCase()}) thành công.`);
    } catch (err) {
      toast.error(getErrorMessage(err, `Không thể tải file ${type.toUpperCase()}.`));
    } finally {
      setDownloading('');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const labelProps = {
    productName,
    farmName,
    farmProvince,
    certification,
    traceCode,
    batchNumber: batch.batch_number,
    harvestDate: batch.harvest_date,
    expiryDate: batch.expiry_date,
    qrObjectUrl,
    loadingImg,
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tem truy xuất nguồn gốc điện tử"
      subtitle={`Mã truy xuất: ${traceCode}`}
      maxWidth={printMode === 'sheet6' ? 'max-w-3xl' : 'max-w-lg'}
      footer={
        <div className="no-print flex w-full flex-wrap items-center justify-between gap-2">
          <Link
            to={`/trace/${traceCode}?preview=1`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
          >
            <ExternalLink className="h-4 w-4" />
            Xem trước trang truy xuất
          </Link>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleDownload('png')}
              disabled={Boolean(downloading)}
              className="btn-secondary"
            >
              {downloading === 'png' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Tải PNG
            </button>
            <button
              type="button"
              onClick={() => handleDownload('pdf')}
              disabled={Boolean(downloading)}
              className="btn-secondary"
            >
              {downloading === 'pdf' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              Tải PDF
            </button>
            <button type="button" onClick={handlePrint} className="btn-primary">
              <Printer className="h-4 w-4" />
              {printMode === 'sheet6' ? 'In bảng 6 tem (A4)' : 'In tem ngay'}
            </button>
          </div>
        </div>
      }
    >
      {/* Print Mode Switcher */}
      <div className="no-print mb-4 flex items-center justify-center">
        <div
          className="inline-flex rounded-xl border border-earth-200 bg-earth-100/80 p-1"
          role="group"
          aria-label="Chọn chế độ in tem QR"
        >
          <button
            type="button"
            onClick={() => setPrintMode('single')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              printMode === 'single'
                ? 'bg-brand-700 text-white shadow-sm'
                : 'text-earth-700 hover:bg-white/80'
            }`}
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            In 1 tem đơn
          </button>
          <button
            type="button"
            onClick={() => setPrintMode('sheet6')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              printMode === 'sheet6'
                ? 'bg-brand-700 text-white shadow-sm'
                : 'text-earth-700 hover:bg-white/80'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
            In bảng 6 tem (khổ A4)
          </button>
        </div>
      </div>

      {/* Printable Label Area */}
      <div className="qr-print-area">
        {printMode === 'single' ? (
          <SupermarketQrLabel {...labelProps} compact={false} />
        ) : (
          <div className="qr-sheet-grid grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SupermarketQrLabel key={idx} {...labelProps} compact={true} />
            ))}
          </div>
        )}
      </div>

      {batch.trace_url && (
        <div className="no-print mt-4 rounded-xl border border-earth-200 bg-earth-50 px-3.5 py-2.5 text-xs">
          <p className="font-semibold text-earth-700">Đường dẫn mã QR động (tự nhận diện IP Wi-Fi):</p>
          <p className="mt-1 break-all font-mono text-[11px] text-brand-800">{batch.trace_url}</p>
        </div>
      )}
    </Modal>
  );
}
