import axios from 'axios';

const TOKEN_KEY = 'd4t_auth_token';
const USER_KEY = 'd4t_auth_user';

export const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const url = error.config?.url || '';
      if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
        // Keep behavior graceful; AuthContext handles clearing on /auth/me failure
      }
    }
    return Promise.reject(error);
  }
);

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredAuth(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Helper to unwrap standard API response envelopes ({ data: ... } or flat)
export function unwrap(res) {
  const payload = res?.data;
  if (payload && typeof payload === 'object' && 'data' in payload && payload.data !== undefined) {
    return payload.data;
  }
  return payload;
}

export function extractArray(res, fallbackKeys = ['items', 'rows', 'list', 'results']) {
  const data = unwrap(res);
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    for (const key of fallbackKeys) {
      if (Array.isArray(data[key])) return data[key];
    }
  }
  return [];
}

export async function uploadImageFile(file) {
  const formData = new FormData();
  formData.append('image', file);
  const res = await api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const data = unwrap(res);
  return data?.url || data?.image_url || res.data?.url || '';
}

export async function downloadProtectedFile(path, filename) {
  const res = await api.get(path, { responseType: 'blob' });
  const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
