import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  api,
  unwrap,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
  clearStoredAuth,
} from '../api/client';

const AuthContext = createContext(null);

function normalizeUser(raw) {
  if (!raw) return null;
  const roleCode =
    raw.role_code ||
    raw.roleCode ||
    (typeof raw.role === 'string' ? raw.role : raw.role?.code) ||
    'CONSUMER';
  return {
    ...raw,
    role: String(roleCode).toUpperCase(),
    role_code: String(roleCode).toUpperCase(),
    full_name: raw.full_name || raw.fullName || raw.name || '',
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => normalizeUser(getStoredUser()));
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me');
      const data = unwrap(res);
      const u = normalizeUser(data?.user || data);
      setUser(u);
      setStoredAuth(token, u);
      return u;
    } catch {
      clearStoredAuth();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const data = unwrap(res);
    const token = data?.token || data?.accessToken || res.data?.token;
    const rawUser = data?.user || data;
    const u = normalizeUser(rawUser);
    setStoredAuth(token, u);
    setUser(u);
    return u;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const data = unwrap(res);
    const token = data?.token || data?.accessToken || res.data?.token;
    const rawUser = data?.user || data;
    if (token && rawUser) {
      const u = normalizeUser(rawUser);
      setStoredAuth(token, u);
      setUser(u);
      return u;
    }
    return data;
  };

  const updateProfile = async (payload) => {
    const res = await api.put('/auth/me', payload);
    const data = unwrap(res);
    const u = normalizeUser(data?.user || data);
    setUser(u);
    const token = getStoredToken();
    if (token) setStoredAuth(token, u);
    return u;
  };

  const logout = () => {
    clearStoredAuth();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'ADMIN',
        isProducer: user?.role === 'PRODUCER',
        isConsumer: user?.role === 'CONSUMER',
        login,
        register,
        logout,
        refreshMe,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
