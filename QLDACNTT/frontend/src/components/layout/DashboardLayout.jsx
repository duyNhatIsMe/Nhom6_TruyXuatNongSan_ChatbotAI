import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Sprout,
  LayoutDashboard,
  Tractor,
  Package,
  QrCode,
  Flag,
  Users,
  Bot,
  ExternalLink,
  LogOut,
  Menu,
  X,
  User,
  Globe,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/format';
import ChatbotWidget from '../chatbot/ChatbotWidget';

export default function DashboardLayout() {
  const { user, isAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = isAdmin
    ? [
        { to: '/dashboard', label: 'Tổng quan hệ thống', icon: LayoutDashboard, end: true },
        { to: '/dashboard/users', label: 'Người dùng & Phân quyền', icon: Users },
        { to: '/dashboard/farms', label: 'Quản lý Nông trại', icon: Tractor },
        { to: '/dashboard/products', label: 'Quản lý Sản phẩm', icon: Package },
        { to: '/dashboard/batches', label: 'Lô hàng & Nhật ký', icon: QrCode },
        { to: '/dashboard/chatbot', label: 'Quản trị Chatbot AI', icon: Bot },
        { to: '/dashboard/reports', label: 'Báo cáo nghi vấn', icon: Flag },
      ]
    : [
        { to: '/dashboard', label: 'Bảng điều khiển', icon: LayoutDashboard, end: true },
        { to: '/dashboard/farms', label: 'Nông trại của tôi', icon: Tractor },
        { to: '/dashboard/products', label: 'Sản phẩm', icon: Package },
        { to: '/dashboard/batches', label: 'Lô hàng & Nhật ký', icon: QrCode },
        { to: '/dashboard/reports', label: 'Báo cáo nghi vấn', icon: Flag },
      ];

  const roleMeta = ROLE_LABELS[user?.role] || ROLE_LABELS.PRODUCER;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-earth-200 px-5">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="block text-sm font-extrabold text-brand-900">D4T AgriTrace</span>
            <span className="block text-[11px] font-medium text-earth-500">
              {isAdmin ? 'Cổng Quản trị viên' : 'Cổng Nhà sản xuất'}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Đóng thanh điều hướng"
          className="rounded-lg p-1.5 text-earth-500 hover:bg-earth-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <nav className="space-y-1" aria-label="Điều hướng quản trị">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-earth-700 hover:bg-brand-50 hover:text-brand-800'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-6 border-t border-earth-200 pt-4 space-y-1">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-earth-700 transition-colors hover:bg-earth-100"
          >
            <Globe className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Xem trang công khai
          </Link>
          <Link
            to="/profile"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-earth-700 transition-colors hover:bg-earth-100"
          >
            <User className="h-4 w-4 text-earth-500" aria-hidden="true" />
            Hồ sơ cá nhân
          </Link>
          {isAdmin && (
            <a
              href="/api-docs"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-earth-700 transition-colors hover:bg-earth-100"
            >
              <ExternalLink className="h-4 w-4 text-harvest-600" aria-hidden="true" />
              Swagger API Docs
            </a>
          )}
        </div>
      </div>

      {/* User profile footer */}
      <div className="border-t border-earth-200 p-4">
        <div className="mb-3 rounded-xl bg-earth-50 p-3">
          <p className="truncate text-sm font-semibold text-earth-900">
            {user?.full_name || user?.email}
          </p>
          <p className="truncate text-xs text-earth-500">{user?.email}</p>
          <span
            className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${roleMeta.color}`}
          >
            {roleMeta.vi}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100"
        >
          <LogOut className="h-4 w-4" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-earth-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-earth-200 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-earth-900/50 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-earth-200 bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở menu quản trị"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-earth-200 text-earth-700 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-earth-900">
                Xin chào, {user?.full_name || 'Quản trị viên'}
              </p>
              <p className="text-xs text-earth-500">
                {user?.organization || 'Hệ thống truy xuất nguồn gốc nông sản D4T'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/search" className="btn-secondary py-2 text-xs sm:text-sm">
              <QrCode className="h-4 w-4 text-brand-700" />
              Tra cứu lô
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      <ChatbotWidget />
    </div>
  );
}
