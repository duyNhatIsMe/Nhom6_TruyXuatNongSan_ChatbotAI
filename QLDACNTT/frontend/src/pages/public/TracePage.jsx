import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  MapPin,
  Phone,
  Award,
  Calendar,
  Package,
  Eye,
  ShieldCheck,
  Lock,
  History,
  Flag,
  Languages,
  ArrowLeft,
  Info,
  Sparkles,
  CheckCircle2,
  Maximize2,
  Loader2,
  Ruler,
  Clock,
  FileText,
  ShieldAlert,
  Smartphone,
  Wifi,
  Camera,
  Copy,
  Share2,
  Navigation,
  Route as RouteIcon,
  Building2,
  BadgeCheck,
  Shield,
} from 'lucide-react';
import { api, unwrap } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import {
  ErrorState,
  Lightbox,
  Modal,
  SmartImage,
} from '../../components/common/UI';
import QrScannerModal from '../../components/common/QrScannerModal';
import {
  formatDate,
  formatDateTime,
  formatNumber,
  getBatchStatusInfo,
  getErrorMessage,
  getStageInfo,
  PRODUCTION_STAGES,
} from '../../utils/format';
import {
  translateAuditSnapshot,
  translateBatchNotes,
  translateCategory,
  translateEditReason,
  translateFarm,
  translateLogTitle,
  translateProduct,
  translateProductName,
  translateProductionLog,
  translateProvince,
  translateUnit,
} from '../../utils/traceTranslate';
import { saveRecentScan } from '../../utils/recentScans';

const COPY = {
  vi: {
    backSearch: 'Quay lại tra cứu',
    switchLangAria: 'Chuyển đổi ngôn ngữ',
    defaultProductName: 'Nông sản sạch',
    zoomProductImg: 'Phóng to ảnh sản phẩm',
    zoomStageImg: 'Phóng to ảnh giai đoạn',
    verifiedHeaderTitle: 'ĐÃ XÁC THỰC NGUỒN GỐC ĐIỆN TỬ',
    verifiedHeaderSub: (count) => `Tem hợp lệ · Ghi nhận lượt quét thứ ${count}`,
    previewHeaderSub: 'Chế độ xem trước dành cho Nhà sản xuất / Quản trị viên',
    verifiedAt: 'Xác thực lúc',
    copyCode: 'Sao chép mã lô',
    copiedCode: 'Đã sao chép mã lô truy xuất!',
    share: 'Chia sẻ',
    sharedOk: 'Đã sao chép liên kết truy xuất để chia sẻ!',
    tabProduct: 'Thông tin sản phẩm',
    tabJourney: 'Hành trình 6 công đoạn',
    tabFarm: 'Đơn vị sản xuất',
    tabTransparency: 'Minh bạch & Phản ánh',
    traceCode: 'Mã truy xuất',
    batchNumber: 'Số lô',
    harvestDate: 'Ngày thu hoạch',
    expiryDate: 'Hạn sử dụng',
    quantity: 'Sản lượng lô',
    scans: 'Lượt quét QR',
    batchNotes: 'Ghi chú lô hàng',
    productSpecsTitle: 'Thông số tem sản phẩm',
    farmProfile: 'Hồ sơ Nông trại / Hợp tác xã',
    address: 'Địa chỉ vùng trồng',
    area: 'Diện tích canh tác',
    certification: 'Chứng nhận chất lượng',
    contact: 'Điện thoại liên hệ',
    callFarm: 'Gọi trực tiếp HTX',
    openMaps: 'Xem vùng trồng trên Google Maps',
    mobileCall: 'Gọi HTX',
    mobileMap: 'Bản đồ',
    mobileReport: 'Báo cáo',
    timelineTitle: 'Hành trình sản xuất (Farm-to-Table)',
    timelineSub: 'Nhật ký canh tác có hình ảnh thực tế tại từng công đoạn',
    stageProgress: (done) => `${done}/6 công đoạn đã xác thực`,
    lockedBadge: 'Đã chốt',
    viewHistory: 'Lịch sử chỉnh sửa',
    editCountSuffix: 'lần điều chỉnh',
    emptyLogs: 'Lô hàng này chưa có nhật ký sản xuất được công bố.',
    storageTitle: 'Hướng dẫn bảo quản',
    usageTitle: 'Hướng dẫn sử dụng',
    transparencyTitle: 'Quy chuẩn minh bạch truy xuất nguồn gốc điện tử',
    transparencySub:
      'Dữ liệu truy xuất được quản lý theo chuẩn TCVN 12850, đảm bảo tính toàn vẹn từ vùng trồng đến tay người tiêu dùng.',
    pillars: [
      {
        title: '6 bước Farm-to-Table đầy đủ',
        desc: 'Ghi nhận liên tục từ Gieo trồng, Chăm sóc, Thu hoạch, Sơ chế & Đóng gói, Vận chuyển đến Phân phối kèm ảnh chụp thực tế.',
      },
      {
        title: 'Khóa sổ điện tử chống chỉnh sửa',
        desc: 'Sau khi nhà sản xuất bấm chốt nhật ký, hệ thống khóa dữ liệu vĩnh viễn đối với tài khoản sản xuất để tránh sửa lùi ngày.',
      },
      {
        title: 'Lưu vết kiểm toán công khai',
        desc: 'Mọi điều chỉnh đính chính (nếu có) đều yêu cầu quyền Quản trị viên, bắt buộc ghi rõ lý do và hiển thị công khai bản trước/sau.',
      },
    ],
    reportBtn: 'Báo cáo nghi vấn hàng giả / sai lệch',
    reportModalTitle: 'Báo cáo nghi vấn lô hàng',
    reportModalSub: 'Phản ánh của bạn giúp hệ thống kiểm tra và đảm bảo minh bạch nông sản.',
    reporterName: 'Họ và tên của bạn',
    reporterNamePh: 'Nguyễn Văn A',
    reporterContact: 'Số điện thoại hoặc Email liên hệ',
    reporterContactPh: '090xxxxxxx hoặc email@domain.com',
    reason: 'Lý do nghi vấn',
    description: 'Mô tả chi tiết',
    descriptionPh: 'Mô tả rõ dấu hiệu nghi vấn bạn gặp phải...',
    submitReport: 'Gửi báo cáo',
    cancel: 'Hủy',
    historyModalTitle: 'Lịch sử chỉnh sửa nhật ký đã chốt',
    historyModalSub: 'Mọi điều chỉnh sau khi chốt đều phải có lý do và lưu vết minh bạch',
    historyLoading: 'Đang tải lịch sử...',
    historyEmpty: 'Chưa có bản ghi chỉnh sửa nào.',
    editReason: 'Lý do chỉnh sửa',
    editedBy: 'Người điều chỉnh',
    editedAt: 'Thời gian',
    before: 'Trước khi sửa',
    after: 'Sau khi sửa',
    toastMissingReportFields: 'Vui lòng nhập họ tên và mô tả nghi vấn.',
    toastReportSuccess: 'Đã gửi báo cáo nghi vấn thành công. Cảm ơn bạn đã đóng góp!',
    toastReportError: 'Không thể gửi báo cáo. Vui lòng thử lại.',
    toastHistoryError: 'Không thể tải lịch sử chỉnh sửa.',
    notFoundFallback: (code) =>
      `Không tìm thấy thông tin cho mã truy xuất "${code}". Vui lòng kiểm tra lại mã QR.`,
    gateBadge: 'Thông tin cơ bản · Chưa xác thực mã QR',
    gateLockedSectionTitle: 'Nguồn gốc chi tiết & Hành trình 6 công đoạn (Yêu cầu quét mã QR)',
    gateTitle: 'Quét mã QR lô hàng để mở khóa toàn bộ nguồn gốc',
    gateDesc:
      'Bạn đang xem thông tin giới thiệu cơ bản của sản phẩm. Để xem ngày thu hoạch, hạn sử dụng, sản lượng, địa chỉ/SĐT HTX và 6 giai đoạn canh tác có ảnh xác thực, hãy mở camera điện thoại (hoặc Zalo) quét mã QR bên dưới.',
    gateWifiNote: (baseUrl) => `Đảm bảo điện thoại cùng Wi-Fi với máy tính (${baseUrl})`,
    gateScannerBtn: 'Tải ảnh mã QR / Mở camera quét trên thiết bị này',
    gateQrAlt: (code) => `Mã QR truy xuất lô ${code}`,
    reportReasons: [
      'Thông tin ngày thu hoạch / hạn dùng không khớp bao bì',
      'Chất lượng sản phẩm có dấu hiệu bất thường',
      'Nghi ngờ mã QR bị sao chép hoặc giả mạo',
      'Hình ảnh / nguồn gốc nông trại chưa rõ ràng',
      'Lý do khác',
    ],
  },
  en: {
    backSearch: 'Back to Search',
    switchLangAria: 'Switch language',
    defaultProductName: 'Fresh Agricultural Produce',
    zoomProductImg: 'Enlarge product photo',
    zoomStageImg: 'Enlarge stage photo',
    verifiedHeaderTitle: 'VERIFIED ELECTRONIC ORIGIN',
    verifiedHeaderSub: (count) => `Authentic label · Scan #${count} recorded`,
    previewHeaderSub: 'Preview mode for Producer / Administrator',
    verifiedAt: 'Verified at',
    copyCode: 'Copy Code',
    copiedCode: 'Traceability code copied!',
    share: 'Share',
    sharedOk: 'Traceability link copied for sharing!',
    tabProduct: 'Product Info',
    tabJourney: '6-Stage Journey',
    tabFarm: 'Producer & Certs',
    tabTransparency: 'Transparency & Report',
    traceCode: 'Trace Code',
    batchNumber: 'Batch Number',
    harvestDate: 'Harvest Date',
    expiryDate: 'Expiry Date',
    quantity: 'Batch Quantity',
    scans: 'QR Scans',
    batchNotes: 'Batch Notes',
    productSpecsTitle: 'Label Specifications',
    farmProfile: 'Farm / Cooperative Profile',
    address: 'Growing Area Address',
    area: 'Cultivation Area',
    certification: 'Quality Certification',
    contact: 'Contact Phone',
    callFarm: 'Call Cooperative',
    openMaps: 'View Farm on Google Maps',
    mobileCall: 'Call Farm',
    mobileMap: 'Maps',
    mobileReport: 'Report',
    timelineTitle: 'Production Journey (Farm-to-Table)',
    timelineSub: 'Real-world farming logs with photographic evidence at every step',
    stageProgress: (done) => `${done}/6 stages verified`,
    lockedBadge: 'Locked & Verified',
    viewHistory: 'Edit History',
    editCountSuffix: 'edits',
    emptyLogs: 'No production logs have been published for this batch yet.',
    storageTitle: 'Storage Guide',
    usageTitle: 'Usage Guide',
    transparencyTitle: 'Electronic Traceability Transparency Standards',
    transparencySub:
      'Traceability records follow TCVN 12850 guidelines, guaranteeing data integrity from farm to consumer.',
    pillars: [
      {
        title: 'Complete 6-Stage Farm-to-Table Trail',
        desc: 'Continuously recorded from Sowing, Care, Harvesting, Processing & Packaging, and Transport to Distribution with real photos.',
      },
      {
        title: 'Tamper-Resistant Digital Log Locking',
        desc: 'Once producers lock a stage log, it becomes immutable to producer accounts to prevent backdating or tampering.',
      },
      {
        title: 'Public Audit Edit History',
        desc: 'Any necessary post-lock correction requires Administrator privileges, a mandatory reason, and public before/after history.',
      },
    ],
    reportBtn: 'Report Counterfeit / Discrepancy',
    reportModalTitle: 'Report Batch Issue',
    reportModalSub: 'Your report helps administrators and producers verify product integrity.',
    reporterName: 'Your Full Name',
    reporterNamePh: 'John Nguyen',
    reporterContact: 'Phone or Email',
    reporterContactPh: '090xxxxxxx or email@domain.com',
    reason: 'Issue Category',
    description: 'Detailed Description',
    descriptionPh: 'Describe the issue or inconsistency you noticed...',
    submitReport: 'Submit Report',
    cancel: 'Cancel',
    historyModalTitle: 'Locked Log Audit History',
    historyModalSub: 'Every post-lock modification requires a reason and is recorded transparently',
    historyLoading: 'Loading edit history...',
    historyEmpty: 'No edit history records found.',
    editReason: 'Reason for Edit',
    editedBy: 'Edited By',
    editedAt: 'Timestamp',
    before: 'Previous Data',
    after: 'Updated Data',
    toastMissingReportFields: 'Please enter your full name and a description of the issue.',
    toastReportSuccess: 'Report submitted successfully. Thank you for helping keep food transparent!',
    toastReportError: 'Could not submit the report. Please try again.',
    toastHistoryError: 'Could not load edit history.',
    notFoundFallback: (code) =>
      `No traceability record found for code "${code}". Please double-check the QR code.`,
    gateBadge: 'Basic Product Info · QR Verification Pending',
    gateLockedSectionTitle: 'Detailed Origin & 6-Stage Production Journey (QR Scan Required)',
    gateTitle: 'Scan the batch QR code to unlock full origin details',
    gateDesc:
      'You are viewing basic product information. To inspect harvest & expiry dates, batch volume, cooperative contact details, and the 6 verified farming stages with photos, scan the QR code below with your phone camera (or Zalo).',
    gateWifiNote: (baseUrl) => `Make sure your phone is on the same Wi-Fi network (${baseUrl})`,
    gateScannerBtn: 'Upload QR image / Open scanner on this device',
    gateQrAlt: (code) => `Traceability QR code for batch ${code}`,
    reportReasons: [
      'Harvest / expiry date does not match packaging',
      'Product quality appears abnormal',
      'Suspected counterfeit or duplicated QR code',
      'Farm origin or image seems inconsistent',
      'Other reason',
    ],
  },
};

function safeParseJson(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return { raw: String(value) };
  }
}

export default function TracePage() {
  const { traceCode } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { lang, setLang } = useLanguage();
  const toast = useToast();

  const qrToken = searchParams.get('qr') || '';
  const previewParam = searchParams.get('preview') || '';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [qrCacheKey, setQrCacheKey] = useState(() => Date.now());
  const [verifiedAt] = useState(() => new Date());
  const [activeTab, setActiveTab] = useState('product');

  const [lightbox, setLightbox] = useState({ image: '', caption: '' });

  const [historyModal, setHistoryModal] = useState({
    open: false,
    rawLogTitle: '',
    loading: false,
    items: [],
  });

  const [reportOpen, setReportOpen] = useState(false);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportForm, setReportForm] = useState(() => ({
    reporter_name: user?.full_name || '',
    reporter_contact: user?.phone || user?.email || '',
    reason: (COPY[lang] || COPY.vi).reportReasons[0],
    description: '',
  }));

  const t = COPY[lang] || COPY.vi;

  const handleLangChange = (nextLang) => {
    setLang(nextLang);
    setReportForm((prev) => {
      const oldList = COPY[lang].reportReasons;
      const newList = COPY[nextLang].reportReasons;
      const idx = oldList.indexOf(prev.reason);
      return {
        ...prev,
        reason: idx >= 0 ? newList[idx] : newList[0],
      };
    });
  };

  const loadTrace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (qrToken) params.qr = qrToken;
      if (previewParam) params.preview = previewParam;
      const res = await api.get(`/public/trace/${encodeURIComponent(traceCode)}`, { params });
      setData(unwrap(res));
    } catch (err) {
      setError(getErrorMessage(err, COPY.vi.notFoundFallback(traceCode)));
    } finally {
      setLoading(false);
    }
  }, [traceCode, qrToken, previewParam]);

  useEffect(() => {
    setQrCacheKey(Date.now());
    setActiveTab('product');
    loadTrace();
  }, [loadTrace]);

  useEffect(() => {
    if (user) {
      setReportForm((prev) => ({
        ...prev,
        reporter_name: prev.reporter_name || user.full_name || '',
        reporter_contact: prev.reporter_contact || user.phone || user.email || '',
      }));
    }
  }, [user]);

  // Save verified QR scan to localStorage (`d4t_recent_scans`)
  useEffect(() => {
    if (!data || data.qr_verified !== true || !qrToken) return;
    const batchObj = data.batch || data;
    const prodObj = data.product || batchObj.product || {};
    const farmObj = data.farm || batchObj.farm || {};
    saveRecentScan({
      trace_code: batchObj.trace_code || traceCode,
      qr: qrToken,
      product_name: prodObj.name || batchObj.product_name || '',
      product_image: prodObj.image_url || batchObj.product_image || '',
      farm_name: farmObj.name || batchObj.farm_name || '',
      scanned_at: new Date().toISOString(),
    });
  }, [data, qrToken, traceCode]);

  const completedStages = useMemo(() => {
    const rawLogs = data?.timeline || data?.logs || data?.production_logs || [];
    return new Set(rawLogs.map((l) => l.stage).filter(Boolean));
  }, [data]);

  const openHistoryModal = async (rawLog) => {
    const inlineHistory = rawLog.edit_history || rawLog.history;
    if (Array.isArray(inlineHistory) && inlineHistory.length > 0) {
      setHistoryModal({
        open: true,
        rawLogTitle: rawLog.title,
        loading: false,
        items: inlineHistory,
      });
      return;
    }

    setHistoryModal({ open: true, rawLogTitle: rawLog.title, loading: true, items: [] });
    try {
      const res = await api.get(`/logs/${rawLog.id}/history`);
      const list = unwrap(res);
      setHistoryModal({
        open: true,
        rawLogTitle: rawLog.title,
        loading: false,
        items: Array.isArray(list) ? list : list?.history || [],
      });
    } catch (err) {
      setHistoryModal((prev) => ({ ...prev, loading: false }));
      toast.error(getErrorMessage(err, t.toastHistoryError));
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportForm.reporter_name.trim() || !reportForm.description.trim()) {
      toast.warning(t.toastMissingReportFields);
      return;
    }

    setReportSubmitting(true);
    try {
      const batchObj = data?.batch || data;
      await api.post('/public/reports', {
        batch_id: batchObj?.id,
        trace_code: batchObj?.trace_code || traceCode,
        reporter_name: reportForm.reporter_name.trim(),
        reporter_contact: reportForm.reporter_contact.trim(),
        reason: reportForm.reason,
        description: reportForm.description.trim(),
      });
      toast.success(t.toastReportSuccess);
      setReportOpen(false);
      setReportForm((prev) => ({ ...prev, description: '' }));
    } catch (err) {
      toast.error(getErrorMessage(err, t.toastReportError));
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(t.copiedCode);
    } catch {
      toast.info(code);
    }
  };

  const handleShare = async (title) => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Fallback to clipboard if user cancels or share fails
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t.sharedOk);
    } catch {
      toast.info(url);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
        <div className="h-24 w-full animate-pulse rounded-2xl bg-brand-100" />
        <div className="card overflow-hidden p-5">
          <div className="h-64 w-full animate-pulse rounded-2xl bg-earth-200" />
          <div className="mt-5 h-7 w-2/3 animate-pulse rounded bg-earth-200" />
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-earth-100" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ErrorState message={lang === 'en' ? t.notFoundFallback(traceCode) : error} onRetry={loadTrace} />
        <div className="mt-6 text-center">
          <Link to="/search" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            {t.backSearch}
          </Link>
        </div>
      </div>
    );
  }

  // QR Scan Gate: show basic product info, but lock detailed origin & 6-stage timeline until QR scanned
  const isLockedByQrGate = data.qr_verified === false || data.require_qr_scan === true;
  if (isLockedByQrGate) {
    const preview = data.preview || {};
    const translatedPreviewProd = translateProduct(
      {
        name: preview.product_name,
        variety: preview.variety,
        category: preview.category,
        description: preview.description,
        storage_guide: preview.storage_guide,
        usage_guide: preview.usage_guide,
      },
      lang
    );
    const translatedPreviewFarm = translateFarm(
      {
        name: preview.farm_name,
        province: preview.farm_province,
        certification: preview.farm_certification,
      },
      lang
    );
    const gateProductName =
      translatedPreviewProd.name ||
      translateProductName(preview.product_name, lang) ||
      t.defaultProductName;
    const gateCategory = translatedPreviewProd.category || translateCategory(preview.category, lang);
    const gateFarmName = translatedPreviewFarm.name || preview.farm_name;
    const gateProvince = translatedPreviewFarm.province || translateProvince(preview.farm_province, lang);
    const gateCert = translatedPreviewFarm.certification || preview.farm_certification;
    const gateStatus = getBatchStatusInfo(preview.status, lang);
    const displayCode = preview.trace_code || traceCode;

    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Top Bar: Back */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/search"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-earth-600 transition-colors hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.backSearch}
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-harvest-200 bg-harvest-50 px-3 py-1 text-xs font-bold text-harvest-800">
            <Lock className="h-3.5 w-3.5 text-harvest-700" aria-hidden="true" />
            {t.gateBadge}
          </span>
        </div>

        {/* Basic Product Information Card */}
        <article className="card overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12">
            <div className="relative h-64 bg-earth-100 md:col-span-5 md:h-auto">
              <SmartImage
                src={preview.product_image}
                alt={gateProductName}
                onClick={() =>
                  preview.product_image &&
                  setLightbox({ image: preview.product_image, caption: gateProductName })
                }
                className="h-full w-full cursor-zoom-in object-cover"
                containerClassName="h-full w-full"
              />
              {preview.product_image && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({ image: preview.product_image, caption: gateProductName })
                  }
                  aria-label={t.zoomProductImg}
                  className="absolute bottom-3 right-3 rounded-lg bg-black/60 p-2 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${gateStatus.color}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${gateStatus.dot}`} />
                    {gateStatus.label}
                  </span>
                  {gateCategory && (
                    <span className="rounded-full border border-earth-200 bg-earth-50 px-2.5 py-1 text-xs font-semibold text-earth-700">
                      {gateCategory}
                    </span>
                  )}
                  <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 font-mono text-xs font-bold text-brand-800">
                    {displayCode}
                  </span>
                </div>

                <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-earth-900 sm:text-3xl">
                  {gateProductName}
                </h1>

                {translatedPreviewProd.variety && (
                  <p className="mt-1 text-sm font-medium text-earth-600">
                    {translatedPreviewProd.variety}
                  </p>
                )}

                {translatedPreviewProd.description && (
                  <p className="mt-3 text-sm leading-relaxed text-earth-700">
                    {translatedPreviewProd.description}
                  </p>
                )}
              </div>

              {/* Farm name, province & certification summary */}
              <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-earth-100 pt-4 sm:grid-cols-2">
                <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-earth-500">
                    <Building2 className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                    {t.farmProfile}
                  </span>
                  <p className="mt-1 text-xs font-bold text-earth-900 sm:text-sm">
                    {gateFarmName || '—'}
                  </p>
                  {gateProvince && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-earth-600">
                      <MapPin className="h-3 w-3 text-brand-700" aria-hidden="true" />
                      {gateProvince}
                    </p>
                  )}
                </div>
                {gateCert && (
                  <div className="rounded-xl border border-harvest-200 bg-harvest-50/70 p-3">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-harvest-700">
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.certification}
                    </span>
                    <p className="mt-1 text-xs font-bold text-earth-900 sm:text-sm">{gateCert}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </article>

        {/* Storage & Usage Guides (Basic Consumer Info) */}
        {(translatedPreviewProd.storage_guide || translatedPreviewProd.usage_guide) && (
          <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {translatedPreviewProd.storage_guide && (
              <div className="card p-5">
                <div className="flex items-center gap-2 text-brand-800">
                  <Info className="h-5 w-5" aria-hidden="true" />
                  <h2 className="text-base font-bold">{t.storageTitle}</h2>
                </div>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-earth-700">
                  {translatedPreviewProd.storage_guide}
                </p>
              </div>
            )}
            {translatedPreviewProd.usage_guide && (
              <div className="card p-5">
                <div className="flex items-center gap-2 text-harvest-700">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                  <h2 className="text-base font-bold">{t.usageTitle}</h2>
                </div>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-earth-700">
                  {translatedPreviewProd.usage_guide}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Locked Detailed Origin & 6-Stage Journey Block (QR Scan Required) */}
        <section className="card overflow-hidden border-2 border-brand-200">
          <div className="border-b border-harvest-200 bg-harvest-50/90 px-5 py-3.5 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-extrabold text-harvest-900 sm:text-sm">
              <ShieldAlert className="h-4 w-4 shrink-0 text-harvest-700" aria-hidden="true" />
              <span>{t.gateLockedSectionTitle}</span>
            </div>
          </div>

          <div className="p-5 text-center sm:p-7">
            <h2 className="text-lg font-extrabold text-earth-900 sm:text-xl">{t.gateTitle}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-earth-600">
              {t.gateDesc}
            </p>

            <div className="mt-5 flex justify-center">
              <div className="inline-flex flex-col items-center rounded-2xl border-2 border-brand-200 bg-white p-4 shadow-sm">
                <img
                  src={`${
                    data.qr_image_url ||
                    `/api/public/trace/${encodeURIComponent(displayCode)}/qr.png`
                  }?t=${qrCacheKey}`}
                  alt={t.gateQrAlt(displayCode)}
                  className="h-60 w-60 object-contain"
                />
                <span className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-brand-800">
                  <Smartphone className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                  {displayCode}
                </span>
              </div>
            </div>

            {data.public_base_url && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-earth-100 px-3 py-1 text-xs text-earth-600">
                <Wifi className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                <span>{t.gateWifiNote(data.public_base_url)}</span>
              </p>
            )}

            <div className="mt-6 border-t border-earth-200 pt-4">
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="btn-secondary text-xs sm:text-sm"
              >
                <Camera className="h-4 w-4 text-brand-700" aria-hidden="true" />
                {t.gateScannerBtn}
              </button>
            </div>
          </div>
        </section>

        <QrScannerModal
          isOpen={scannerOpen}
          onClose={() => setScannerOpen(false)}
          defaultTab="upload"
        />
        <Lightbox
          image={lightbox.image}
          caption={lightbox.caption}
          onClose={() => setLightbox({ image: '', caption: '' })}
        />
      </div>
    );
  }

  // ===== VERIFIED TRACEABILITY PORTAL (iCheck / TraceVerified / TCVN 12850 style) =====
  const batch = data.batch || data;
  const rawProduct = data.product || batch.product || {};
  const rawFarm = data.farm || batch.farm || {};
  const rawLogs = data.timeline || data.logs || data.production_logs || batch.logs || [];

  const product = translateProduct(rawProduct, lang);
  const farm = translateFarm(rawFarm, lang);

  const productName =
    product.name ||
    translateProductName(batch.product_name, lang) ||
    t.defaultProductName;
  const productImage = rawProduct.image_url || batch.product_image || batch.product_image_url;
  const statusInfo = getBatchStatusInfo(batch.status, lang);
  const displayUnit = translateUnit(batch.unit || 'kg', lang);
  const displayNotes = translateBatchNotes(batch.notes, lang);

  const displayFarmName = farm.name || translateFarm({ name: batch.farm_name }, lang).name;
  const displayAddress =
    farm.address && farm.province && farm.address.toLowerCase().includes(farm.province.toLowerCase())
      ? farm.address
      : [farm.address, farm.province].filter(Boolean).join(', ') || '—';

  const mapsQuery = [rawFarm.address, rawFarm.province].filter(Boolean).join(', ') || rawFarm.name || '';
  const googleMapsUrl = mapsQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`
    : '';

  const stageDoneCount = Math.min(6, completedStages.size);
  const stagePercent = Math.round((stageDoneCount / 6) * 100);

  const sections = [
    { id: 'sec-product', label: t.tabProduct, icon: Package },
    { id: 'sec-farm', label: t.tabFarm, icon: Building2 },
    { id: 'sec-journey', label: t.tabJourney, icon: RouteIcon, badge: `${stageDoneCount}/6` },
    { id: 'sec-transparency', label: t.tabTransparency, icon: Shield },
  ];

  const scrollToSection = (sectionId) => {
    setActiveTab(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-10">
      {/* Top Bar: Back */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link
          to="/search"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-earth-600 transition-colors hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.backSearch}
        </Link>
      </div>

      {/* Verified Authenticity Banner */}
      <section
        aria-label={t.verifiedHeaderTitle}
        className="overflow-hidden rounded-2xl bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 p-4 text-white shadow-card sm:p-5"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <ShieldCheck className="h-7 w-7 text-brand-200" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-wide text-white sm:text-base">
                {t.verifiedHeaderTitle}
              </p>
              <p className="mt-0.5 text-xs font-medium text-brand-100">
                {data.is_preview
                  ? t.previewHeaderSub
                  : t.verifiedHeaderSub(formatNumber(batch.qr_scan_count || 1, lang))}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-brand-200">
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>
                  {t.verifiedAt}: {formatDateTime(verifiedAt, lang)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyCode(batch.trace_code)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/25"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {t.copyCode}
            </button>
            <button
              type="button"
              onClick={() => handleShare(`${productName} (${batch.trace_code})`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-brand-900 shadow-sm transition-colors hover:bg-brand-50"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.share}
            </button>
          </div>
        </div>
      </section>

      {/* Sticky Quick-Jump Navigation Bar (All 4 sections visible on scroll) */}
      <nav
        aria-label="Điều hướng nhanh các mục truy xuất"
        className="no-print sticky top-[68px] z-20 mt-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-earth-200 bg-white/95 p-1.5 shadow-soft backdrop-blur sm:grid-cols-4"
      >
        {sections.map((sec) => {
          const Icon = sec.icon;
          const active = activeTab === sec.id || (activeTab === 'product' && sec.id === 'sec-product');
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollToSection(sec.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-colors sm:text-[13px] ${
                active
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'text-earth-700 hover:bg-brand-50 hover:text-brand-800'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{sec.label}</span>
              {sec.badge && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-brand-100 text-brand-800'
                  }`}
                >
                  {sec.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* SECTION 1: Product Info + Label Specs + Storage & Usage */}
      <div id="sec-product" className="mt-5 scroll-mt-36 space-y-5">
          <article className="card overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="relative h-64 bg-earth-100 md:col-span-5 md:h-auto">
                <SmartImage
                  src={productImage}
                  alt={productName}
                  onClick={() =>
                    productImage && setLightbox({ image: productImage, caption: productName })
                  }
                  className="h-full w-full cursor-zoom-in object-cover"
                  containerClassName="h-full w-full"
                />
                {productImage && (
                  <button
                    type="button"
                    onClick={() => setLightbox({ image: productImage, caption: productName })}
                    aria-label={t.zoomProductImg}
                    className="absolute bottom-3 right-3 rounded-lg bg-black/60 p-2 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusInfo.color}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                      {statusInfo.label}
                    </span>
                    {farm.certification && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-harvest-50 px-2.5 py-1 text-xs font-semibold text-harvest-700 border border-harvest-200">
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        {farm.certification}
                      </span>
                    )}
                  </div>

                  <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-earth-900 sm:text-3xl">
                    {productName}
                  </h1>

                  {(product.variety || product.category) && (
                    <p className="mt-1 text-sm font-medium text-earth-600">
                      {[product.variety, product.category].filter(Boolean).join(' • ')}
                    </p>
                  )}

                  {product.description && (
                    <p className="mt-3 text-sm leading-relaxed text-earth-700">
                      {product.description}
                    </p>
                  )}
                </div>

                {/* Standard Food Label Spec Grid */}
                <div className="mt-5">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-earth-500">
                    {t.productSpecsTitle}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3">
                      <span className="block text-[11px] font-medium text-earth-500">{t.traceCode}</span>
                      <span className="mt-0.5 block truncate font-mono text-xs font-bold text-brand-800 sm:text-sm">
                        {batch.trace_code}
                      </span>
                    </div>
                    <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3">
                      <span className="block text-[11px] font-medium text-earth-500">{t.harvestDate}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-earth-900 sm:text-sm">
                        <Calendar className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                        {formatDate(batch.harvest_date, lang)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3">
                      <span className="block text-[11px] font-medium text-earth-500">{t.expiryDate}</span>
                      <span className="mt-0.5 block text-xs font-bold text-earth-900 sm:text-sm">
                        {formatDate(batch.expiry_date, lang)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3">
                      <span className="block text-[11px] font-medium text-earth-500">{t.batchNumber}</span>
                      <span className="mt-0.5 block truncate text-xs font-bold text-earth-900 sm:text-sm">
                        {batch.batch_number || '—'}
                      </span>
                    </div>
                    <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3">
                      <span className="block text-[11px] font-medium text-earth-500">{t.quantity}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-earth-900 sm:text-sm">
                        <Package className="h-3.5 w-3.5 text-harvest-600" aria-hidden="true" />
                        {formatNumber(batch.quantity, lang)} {displayUnit}
                      </span>
                    </div>
                    <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3">
                      <span className="block text-[11px] font-medium text-earth-500">{t.scans}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-brand-800 sm:text-sm">
                        <Eye className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                        {formatNumber(batch.qr_scan_count, lang)}
                      </span>
                    </div>
                  </div>
                </div>

                {displayNotes && (
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-brand-100 bg-brand-50/50 px-3.5 py-2.5 text-xs leading-relaxed text-earth-700">
                    <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-earth-900">{t.batchNotes}:</strong>{' '}
                      {displayNotes}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </article>

          {(product.storage_guide || product.usage_guide) && (
            <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {product.storage_guide && (
                <div className="card p-5">
                  <div className="flex items-center gap-2 text-brand-800">
                    <Info className="h-5 w-5" aria-hidden="true" />
                    <h2 className="text-base font-bold">{t.storageTitle}</h2>
                  </div>
                  <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-earth-700">
                    {product.storage_guide}
                  </p>
                </div>
              )}
              {product.usage_guide && (
                <div className="card p-5">
                  <div className="flex items-center gap-2 text-harvest-700">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                    <h2 className="text-base font-bold">{t.usageTitle}</h2>
                  </div>
                  <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-earth-700">
                    {product.usage_guide}
                  </p>
                </div>
              )}
            </section>
          )}
      </div>

      {/* SECTION 2: Farm / Producer Profile & Certifications + Direct Call & Google Maps */}
      <section
        id="sec-farm"
        className="card mt-6 scroll-mt-36 overflow-hidden p-5 sm:p-6"
        aria-labelledby="farm-heading"
      >
        <div className="flex flex-col gap-6 sm:flex-row">
          <div className="relative h-52 w-full shrink-0 overflow-hidden rounded-2xl bg-earth-100 sm:h-52 sm:w-64">
            <SmartImage
              src={farm.image_url}
              alt={displayFarmName}
              onClick={() =>
                farm.image_url && setLightbox({ image: farm.image_url, caption: displayFarmName })
              }
              className="h-full w-full cursor-zoom-in object-cover"
              containerClassName="h-full w-full"
            />
          </div>
          <div className="flex-1">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-700">
              {t.farmProfile}
            </span>
            <h2 id="farm-heading" className="mt-1 text-2xl font-extrabold text-earth-900">
              {displayFarmName}
            </h2>
            {farm.description && (
              <p className="mt-2 text-sm leading-relaxed text-earth-600">{farm.description}</p>
            )}

            <div className="mt-5 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-earth-500">
                  <MapPin className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                  {t.address}
                </span>
                <p className="mt-1 text-sm font-medium text-earth-900">{displayAddress}</p>
              </div>

              {farm.certification && (
                <div className="rounded-xl border border-harvest-200 bg-harvest-50/70 p-3.5">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-harvest-700">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.certification}
                  </span>
                  <p className="mt-1 text-sm font-bold text-earth-900">{farm.certification}</p>
                </div>
              )}

              {farm.area_hectares && (
                <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3.5">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-earth-500">
                    <Ruler className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                    {t.area}
                  </span>
                  <p className="mt-1 text-sm font-bold text-earth-900">{farm.area_hectares} ha</p>
                </div>
              )}

              {farm.phone && (
                <div className="rounded-xl border border-earth-200/80 bg-earth-50 p-3.5">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-earth-500">
                    <Phone className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                    {t.contact}
                  </span>
                  <p className="mt-1 text-sm font-bold text-brand-800">{farm.phone}</p>
                </div>
              )}
            </div>

            {/* Free Real-World Actions: Direct Call & Google Maps */}
            <div className="mt-5 flex flex-wrap gap-3">
              {farm.phone && (
                <a href={`tel:${farm.phone}`} className="btn-primary">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {t.callFarm}
                </a>
              )}
              {googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary"
                >
                  <Navigation className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  {t.openMaps}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: 6-Stage Farm-to-Table Journey */}
      <section
        id="sec-journey"
        className="card mt-6 scroll-mt-36 p-5 sm:p-6"
        aria-labelledby="timeline-heading"
      >
          <div className="mb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="timeline-heading" className="text-xl font-bold text-earth-900">
                  {t.timelineTitle}
                </h2>
                <p className="mt-0.5 text-sm text-earth-600">{t.timelineSub}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-extrabold text-brand-800">
                <BadgeCheck className="h-4 w-4 text-brand-700" aria-hidden="true" />
                {t.stageProgress(stageDoneCount)}
              </span>
            </div>

            {/* Stage Progress Bar + 6 Pills */}
            <div className="mt-4">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-earth-200">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-500"
                  style={{ width: `${stagePercent}%` }}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                {PRODUCTION_STAGES.map((st) => {
                  const done = completedStages.has(st.key);
                  return (
                    <div
                      key={st.key}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                        done
                          ? 'border-brand-200 bg-brand-50 text-brand-900'
                          : 'border-earth-200 bg-earth-50 text-earth-400'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${done ? 'text-brand-600' : 'text-earth-300'}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{st[lang] || st.vi}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {rawLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-earth-300 bg-earth-50 p-8 text-center text-sm text-earth-500">
              {t.emptyLogs}
            </div>
          ) : (
            <ol className="relative space-y-6 border-l-2 border-brand-200 pl-6 sm:pl-8">
              {rawLogs.map((rawLog, index) => {
                const log = translateProductionLog(rawLog, lang);
                const stageInfo = getStageInfo(log.stage, lang);
                const isLocked = Boolean(log.is_locked);
                const editCount =
                  log.edit_count ?? log.edit_history_count ?? log.edit_history?.length ?? 0;

                return (
                  <li key={log.id || index} className="relative">
                    <span
                      className="absolute -left-[33px] top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-brand-700 text-[11px] font-bold text-white shadow-sm sm:-left-[41px]"
                      aria-hidden="true"
                    >
                      {stageInfo.order || index + 1}
                    </span>

                    <div className="rounded-2xl border border-earth-200/90 bg-earth-50/50 p-4 transition-colors hover:border-brand-200 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stageInfo.badge}`}
                          >
                            {stageInfo.label}
                          </span>
                          {isLocked && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              {t.lockedBadge}
                            </span>
                          )}
                        </div>
                        <span className="flex items-center gap-1 text-xs font-medium text-earth-500">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDateTime(log.logged_at, lang)}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-col gap-4 sm:flex-row">
                        <div className="flex-1">
                          <h3 className="text-base font-bold text-earth-900">{log.title}</h3>
                          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-earth-700">
                            {log.content}
                          </p>
                          {log.location && (
                            <p className="mt-2.5 flex items-center gap-1.5 text-xs text-earth-500">
                              <MapPin className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                              {log.location}
                            </p>
                          )}
                          {editCount > 0 && (
                            <button
                              type="button"
                              onClick={() => openHistoryModal(rawLog)}
                              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-harvest-200 bg-harvest-50 px-2.5 py-1 text-xs font-semibold text-harvest-700 transition-colors hover:bg-harvest-100"
                            >
                              <History className="h-3.5 w-3.5" />
                              {t.viewHistory} ({editCount} {t.editCountSuffix})
                            </button>
                          )}
                        </div>

                        {log.image_url && (
                          <button
                            type="button"
                            onClick={() =>
                              setLightbox({
                                image: log.image_url,
                                caption: `${stageInfo.label} — ${log.title}`,
                              })
                            }
                            aria-label={`${t.zoomStageImg} ${stageInfo.label}`}
                            className="group relative h-40 w-full shrink-0 overflow-hidden rounded-xl border border-earth-200 bg-earth-100 sm:h-32 sm:w-44"
                          >
                            <SmartImage
                              src={log.image_url}
                              alt={log.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              containerClassName="h-full w-full"
                            />
                            <span className="absolute bottom-2 right-2 rounded-md bg-black/60 p-1.5 text-white opacity-90">
                              <Maximize2 className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
      </section>

      {/* SECTION 4: Transparency Standards & Counterfeit / Discrepancy Report (YC09) */}
      <div id="sec-transparency" className="mt-6 scroll-mt-36 space-y-5">
          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-earth-900">{t.transparencyTitle}</h2>
                <p className="mt-1 text-sm text-earth-600">{t.transparencySub}</p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {t.pillars.map((p, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-earth-200 bg-earth-50/70 p-4"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-700 text-xs font-extrabold text-white">
                    0{i + 1}
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-earth-900">{p.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-earth-600">{p.desc}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-harvest-200 bg-harvest-50/80 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-harvest-100 text-harvest-700">
                <Flag className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-earth-900">{t.reportBtn}</h2>
                <p className="mt-0.5 text-sm text-earth-600">{t.reportModalSub}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="btn-accent shrink-0"
            >
              <Flag className="h-4 w-4" />
              {t.reportBtn}
            </button>
          </section>
      </div>

      {/* Mobile Fixed Bottom Action Bar (leaves clearance for floating Chatbot button) */}
      <div className="no-print fixed bottom-0 left-0 right-0 z-30 border-t border-earth-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          {farm.phone ? (
            <a
              href={`tel:${farm.phone}`}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-2.5 py-2.5 text-xs font-bold text-white"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              {t.mobileCall}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => scrollToSection('sec-farm')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-2.5 py-2.5 text-xs font-bold text-white"
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.mobileCall}
            </button>
          )}
          {googleMapsUrl ? (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-earth-200 bg-earth-50 px-2.5 py-2.5 text-xs font-bold text-earth-800"
            >
              <Navigation className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
              {t.mobileMap}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => scrollToSection('sec-farm')}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-earth-200 bg-earth-50 px-2.5 py-2.5 text-xs font-bold text-earth-800"
            >
              <MapPin className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
              {t.mobileMap}
            </button>
          )}
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-harvest-600 px-2.5 py-2.5 text-xs font-bold text-white"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            {t.mobileReport}
          </button>
        </div>
      </div>

      {/* Report Issue Modal (YC09) */}
      <Modal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        title={t.reportModalTitle}
        subtitle={`${t.traceCode}: ${batch.trace_code}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="btn-secondary"
              disabled={reportSubmitting}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              form="trace-report-form"
              className="btn-accent"
              disabled={reportSubmitting}
            >
              {reportSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {t.submitReport}
            </button>
          </>
        }
      >
        <form id="trace-report-form" onSubmit={handleSubmitReport} className="space-y-4">
          <div>
            <label htmlFor="rep-name" className="label-field">
              {t.reporterName} <span className="text-red-500">*</span>
            </label>
            <input
              id="rep-name"
              type="text"
              required
              value={reportForm.reporter_name}
              onChange={(e) => setReportForm({ ...reportForm, reporter_name: e.target.value })}
              className="input-field"
              placeholder={t.reporterNamePh}
            />
          </div>
          <div>
            <label htmlFor="rep-contact" className="label-field">
              {t.reporterContact}
            </label>
            <input
              id="rep-contact"
              type="text"
              value={reportForm.reporter_contact}
              onChange={(e) => setReportForm({ ...reportForm, reporter_contact: e.target.value })}
              className="input-field"
              placeholder={t.reporterContactPh}
            />
          </div>
          <div>
            <label htmlFor="rep-reason" className="label-field">
              {t.reason}
            </label>
            <select
              id="rep-reason"
              value={reportForm.reason}
              onChange={(e) => setReportForm({ ...reportForm, reason: e.target.value })}
              className="input-field"
            >
              {t.reportReasons.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-desc" className="label-field">
              {t.description} <span className="text-red-500">*</span>
            </label>
            <textarea
              id="rep-desc"
              rows={4}
              required
              value={reportForm.description}
              onChange={(e) => setReportForm({ ...reportForm, description: e.target.value })}
              className="input-field"
              placeholder={t.descriptionPh}
            />
          </div>
        </form>
      </Modal>

      {/* Edit History Modal */}
      <Modal
        isOpen={historyModal.open}
        onClose={() => setHistoryModal((prev) => ({ ...prev, open: false }))}
        title={t.historyModalTitle}
        subtitle={
          historyModal.rawLogTitle
            ? translateLogTitle(historyModal.rawLogTitle, lang)
            : t.historyModalSub
        }
        maxWidth="max-w-2xl"
      >
        {historyModal.loading ? (
          <div className="flex items-center justify-center py-8 text-sm text-earth-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-700" />
            {t.historyLoading}
          </div>
        ) : historyModal.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-earth-500">{t.historyEmpty}</p>
        ) : (
          <div className="space-y-4">
            {historyModal.items.map((entry, idx) => {
              const oldData = translateAuditSnapshot(
                safeParseJson(entry.old_data_json || entry.old_data),
                lang
              );
              const newData = translateAuditSnapshot(
                safeParseJson(entry.new_data_json || entry.new_data),
                lang
              );
              const reasonText = translateEditReason(entry.edit_reason, lang);
              return (
                <div
                  key={entry.id || idx}
                  className="rounded-xl border border-earth-200 bg-earth-50/70 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-earth-200 pb-2.5">
                    <span className="font-semibold text-earth-900">
                      {t.editedBy}: {entry.editor_name || entry.edited_by_name || `Admin #${entry.edited_by}`}
                    </span>
                    <span className="text-xs text-earth-500">
                      {formatDateTime(entry.edited_at, lang)}
                    </span>
                  </div>
                  <p className="mt-2.5 rounded-lg bg-harvest-50 px-3 py-2 text-xs text-harvest-900">
                    <strong>{t.editReason}:</strong> {reasonText}
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-red-200/80 bg-white p-3">
                      <p className="text-xs font-bold text-red-700">{t.before}</p>
                      <p className="mt-1 font-medium text-earth-900">{oldData?.title || '—'}</p>
                      <p className="mt-1 text-xs text-earth-600">{oldData?.content || '—'}</p>
                    </div>
                    <div className="rounded-lg border border-brand-200 bg-white p-3">
                      <p className="text-xs font-bold text-brand-700">{t.after}</p>
                      <p className="mt-1 font-medium text-earth-900">{newData?.title || '—'}</p>
                      <p className="mt-1 text-xs text-earth-600">{newData?.content || '—'}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      <Lightbox
        image={lightbox.image}
        caption={lightbox.caption}
        onClose={() => setLightbox({ image: '', caption: '' })}
      />
    </div>
  );
}
