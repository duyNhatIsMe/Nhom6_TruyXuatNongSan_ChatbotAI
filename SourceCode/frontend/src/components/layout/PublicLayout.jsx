import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Sprout,
  Search,
  Home,
  User,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  QrCode,
  ShieldCheck,
  Languages,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import ChatbotWidget from '../chatbot/ChatbotWidget';
import QrScannerModal from '../common/QrScannerModal';

const LAYOUT_COPY = {
  vi: {
    slogan: 'Truy xuất nguồn gốc nông sản sạch',
    mainNavAria: 'Điều hướng chính',
    home: 'Trang chủ',
    search: 'Tra cứu nông sản',
    scanQr: 'Quét mã QR',
    adminPortal: 'Quản trị hệ thống',
    producerPortal: 'Kênh nhà sản xuất',
    login: 'Đăng nhập',
    register: 'Đăng ký',
    logout: 'Đăng xuất',
    profileAndReports: 'Hồ sơ & Báo cáo của tôi',
    openMenu: 'Mở menu',
    closeMenu: 'Đóng menu',
    footerDesc:
      'Nền tảng minh bạch chuỗi cung ứng nông sản Việt Nam bằng mã QR và trợ lý AI tra cứu nhật ký sản xuất từ nông trại đến bàn ăn.',
    quickNav: 'Điều hướng nhanh',
    searchBatchLink: 'Tra cứu mã lô & nông sản',
    portalLink: 'Cổng nhà sản xuất / Quản trị',
    commitment: 'Cam kết minh bạch',
    instantTrace: 'Truy xuất tức thì không cần đăng nhập',
    lockedLogs: 'Nhật ký sản xuất được chốt & lưu vết kiểm toán',
    copyright: (year) => `© ${year} D4T AgriTrace — Nhóm 6 D4T (QL29-W, HUTECH).`,
    footerTagline: 'Hệ thống truy xuất nguồn gốc nông sản bằng mã QR tích hợp Chatbot AI',
  },
  en: {
    slogan: 'Clean Agricultural Traceability',
    mainNavAria: 'Main navigation',
    home: 'Home',
    search: 'Search Produce',
    scanQr: 'Scan QR',
    adminPortal: 'Admin Portal',
    producerPortal: 'Producer Portal',
    login: 'Sign In',
    register: 'Register',
    logout: 'Sign Out',
    profileAndReports: 'My Profile & Reports',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    footerDesc:
      'A farm-to-table transparency platform for Vietnamese agricultural produce powered by QR codes and an AI traceability assistant.',
    quickNav: 'Quick Links',
    searchBatchLink: 'Search Batches & Produce',
    portalLink: 'Producer / Admin Portal',
    commitment: 'Transparency Commitment',
    instantTrace: 'Instant traceability without sign-in',
    lockedLogs: 'Locked production logs with audit history',
    copyright: (year) => `© ${year} D4T AgriTrace — Group 6 D4T (QL29-W, HUTECH).`,
    footerTagline: 'QR-Based Agricultural Traceability System with AI Chatbot',
  },
};

export default function PublicLayout() {
  const { user, isAuthenticated, isAdmin, isProducer, logout } = useAuth();
  const { lang, setLang } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const navigate = useNavigate();

  const t = LAYOUT_COPY[lang] || LAYOUT_COPY.vi;

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-brand-50 text-brand-800'
        : 'text-earth-700 hover:bg-earth-100 hover:text-brand-800'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-earth-50">
      <header className="no-print sticky top-0 z-30 border-b border-earth-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-brand-900">
                D4T AgriTrace
              </span>
              <span className="hidden text-[11px] font-medium text-earth-500 sm:block">
                {t.slogan}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1.5 md:flex" aria-label={t.mainNavAria}>
            <NavLink to="/" end className={navLinkClass}>
              <Home className="h-4 w-4" aria-hidden="true" />
              {t.home}
            </NavLink>
            <NavLink to="/search" className={navLinkClass}>
              <Search className="h-4 w-4" aria-hidden="true" />
              {t.search}
            </NavLink>
            {(isAdmin || isProducer) && (
              <NavLink to="/dashboard" className={navLinkClass}>
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                {isAdmin ? t.adminPortal : t.producerPortal}
              </NavLink>
            )}
          </nav>

          {/* Right Auth Actions */}
          <div className="hidden items-center gap-2.5 md:flex">
            <div
              className="inline-flex items-center rounded-xl border border-earth-200 bg-earth-50 p-0.5"
              role="group"
              aria-label={lang === 'en' ? 'Switch language' : 'Chuyển đổi ngôn ngữ'}
            >
              <Languages className="ml-1.5 mr-1 h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLang('vi')}
                aria-pressed={lang === 'vi'}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                  lang === 'vi'
                    ? 'bg-brand-700 text-white'
                    : 'text-earth-600 hover:bg-white'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                  lang === 'en'
                    ? 'bg-brand-700 text-white'
                    : 'text-earth-600 hover:bg-white'
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="btn-accent py-2"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              {t.scanQr}
            </button>
            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-xl border border-earth-200 bg-earth-50 px-3 py-1.5 text-sm font-medium text-earth-800 transition-colors hover:border-brand-300 hover:bg-brand-50"
                >
                  <User className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{user?.full_name || user?.email}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={t.logout}
                  className="rounded-xl p-2 text-earth-500 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary py-2">
                  {t.login}
                </Link>
                <Link to="/register" className="btn-primary py-2">
                  {t.register}
                </Link>
              </>
            )}
          </div>

          {/* Mobile Actions */}
          <div className="flex items-center gap-1.5 md:hidden">
            <div
              className="inline-flex items-center rounded-lg border border-earth-200 bg-earth-50 p-0.5"
              role="group"
              aria-label={lang === 'en' ? 'Switch language' : 'Chuyển đổi ngôn ngữ'}
            >
              <button
                type="button"
                onClick={() => setLang('vi')}
                aria-pressed={lang === 'vi'}
                className={`rounded-md px-1.5 py-1 text-[11px] font-bold transition-colors ${
                  lang === 'vi' ? 'bg-brand-700 text-white' : 'text-earth-600'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`rounded-md px-1.5 py-1 text-[11px] font-bold transition-colors ${
                  lang === 'en' ? 'bg-brand-700 text-white' : 'text-earth-600'
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="btn-accent px-2.5 py-2 text-xs"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xs:inline">{t.scanQr}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? t.closeMenu : t.openMenu}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-earth-200 text-earth-700"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-earth-200 bg-white px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1.5">
              <NavLink
                to="/"
                end
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass}
              >
                <Home className="h-4 w-4" />
                {t.home}
              </NavLink>
              <NavLink
                to="/search"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass}
              >
                <Search className="h-4 w-4" />
                {t.search}
              </NavLink>
              {(isAdmin || isProducer) && (
                <NavLink
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  {isAdmin ? t.adminPortal : t.producerPortal}
                </NavLink>
              )}
              <div className="my-2 border-t border-earth-200" />
              {isAuthenticated ? (
                <>
                  <Link
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-earth-800 hover:bg-earth-100"
                  >
                    <User className="h-4 w-4 text-brand-700" />
                    {t.profileAndReports} ({user?.full_name})
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    {t.logout}
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-secondary"
                  >
                    {t.login}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-primary"
                  >
                    {t.register}
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="no-print mt-16 border-t border-earth-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white">
                  <Sprout className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-base font-bold text-brand-900">D4T AgriTrace</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-earth-600">{t.footerDesc}</p>
            </div>
            <div>
              <h3 className="text-sm font-bold text-earth-900">{t.quickNav}</h3>
              <ul className="mt-3 space-y-2 text-sm text-earth-600">
                <li>
                  <Link to="/" className="hover:text-brand-700">
                    {t.home}
                  </Link>
                </li>
                <li>
                  <Link to="/search" className="hover:text-brand-700">
                    {t.searchBatchLink}
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-brand-700">
                    {t.portalLink}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-bold text-earth-900">{t.commitment}</h3>
              <ul className="mt-3 space-y-2 text-sm text-earth-600">
                <li className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  {t.instantTrace}
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  {t.lockedLogs}
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-earth-200 pt-6 text-xs text-earth-500 sm:flex-row">
            <p>{t.copyright(new Date().getFullYear())}</p>
            <p>{t.footerTagline}</p>
          </div>
        </div>
      </footer>

      <ChatbotWidget />
      <QrScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
}
