import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './context/ToastContext';

import PublicLayout from './components/layout/PublicLayout';
import DashboardLayout from './components/layout/DashboardLayout';
import ProtectedRoute from './components/common/ProtectedRoute';

import HomePage from './pages/public/HomePage';
import SearchPage from './pages/public/SearchPage';
import TracePage from './pages/public/TracePage';

import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ProfilePage from './pages/auth/ProfilePage';

import DashboardOverviewPage from './pages/dashboard/DashboardOverviewPage';
import FarmsPage from './pages/dashboard/FarmsPage';
import ProductsPage from './pages/dashboard/ProductsPage';
import BatchesPage from './pages/dashboard/BatchesPage';
import BatchLogsPage from './pages/dashboard/BatchLogsPage';
import ReportsPage from './pages/dashboard/ReportsPage';
import UsersPage from './pages/dashboard/UsersPage';
import ChatbotAdminPage from './pages/dashboard/ChatbotAdminPage';

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
          <Routes>
            {/* Public & Consumer Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/trace/:traceCode" element={<TracePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
            </Route>

            {/* Producer & Admin Dashboard Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute roles={['PRODUCER', 'ADMIN']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardOverviewPage />} />
              <Route path="farms" element={<FarmsPage />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="batches" element={<BatchesPage />} />
              <Route path="batches/:batchId/logs" element={<BatchLogsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route
                path="users"
                element={
                  <ProtectedRoute roles={['ADMIN']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="chatbot"
                element={
                  <ProtectedRoute roles={['ADMIN']}>
                    <ChatbotAdminPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
