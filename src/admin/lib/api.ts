import axios, { AxiosError, type AxiosRequestConfig } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4001';

export const tokenStore = {
  access: 'spatryx_admin_access',
  refresh: 'spatryx_admin_refresh',
  admin: 'spatryx_admin_profile',
};

export interface AdminProfile {
  id: string;
  email: string;
  role: string;
  firstName?: string | null;
  lastName?: string | null;
  twoFactorEnabled?: boolean;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiResult<T> {
  data: T;
  meta?: PaginationMeta;
  message: string;
}

export interface ApiErrorBody {
  message?: string;
  error?: { code?: string; details?: unknown };
}

export const api = axios.create({
  baseURL: `${API_BASE_URL}/admin`,
  headers: { 'Content-Type': 'application/json' },
});

function getAccessToken(): string | null {
  return localStorage.getItem(tokenStore.access);
}

export function setSession(accessToken: string, refreshToken: string, admin: AdminProfile) {
  localStorage.setItem(tokenStore.access, accessToken);
  localStorage.setItem(tokenStore.refresh, refreshToken);
  localStorage.setItem(tokenStore.admin, JSON.stringify(admin));
}

export function clearSession() {
  localStorage.removeItem(tokenStore.access);
  localStorage.removeItem(tokenStore.refresh);
  localStorage.removeItem(tokenStore.admin);
}

export function getStoredAdmin(): AdminProfile | null {
  const raw = localStorage.getItem(tokenStore.admin);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminProfile;
  } catch {
    return null;
  }
}

function isAuthRequest(url: string): boolean {
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/verify-2fa') ||
    url.includes('/auth/refresh')
  );
}

function tokenExpiresSoon(token: string, skewMs = 30_000): boolean {
  try {
    const payload = token.split('.')[1];
    if (!payload) return true;
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const claims = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof claims.exp !== 'number' || claims.exp * 1000 <= Date.now() + skewMs;
  } catch {
    return true;
  }
}

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem(tokenStore.refresh);
  if (!refreshToken) return null;
  try {
    const response = await axios.post(`${API_BASE_URL}/admin/auth/refresh`, { refreshToken });
    const data = response.data.data as { accessToken: string; refreshToken: string };
    localStorage.setItem(tokenStore.access, data.accessToken);
    localStorage.setItem(tokenStore.refresh, data.refreshToken);
    return data.accessToken;
  } catch {
    clearSession();
    return null;
  }
}

api.interceptors.request.use(async (config) => {
  const url = config.url ?? '';
  if (isAuthRequest(url)) {
    return config;
  }

  let token = getAccessToken();
  if (token && tokenExpiresSoon(token)) {
    refreshing = refreshing ?? refreshAccessToken().finally(() => {
      refreshing = null;
    });
    token = await refreshing;
    if (!token) {
      window.location.assign('/admin/login');
      return Promise.reject(new AxiosError('Admin session expired', 'ERR_CANCELED'));
    }
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const config = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = config?.url ?? '';
    const canRefresh =
      error.response?.status === 401 &&
      config &&
      !config._retry &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/verify-2fa') &&
      !url.includes('/auth/refresh');

    if (canRefresh) {
      config._retry = true;
      refreshing = refreshing ?? refreshAccessToken().finally(() => {
        refreshing = null;
      });
      const token = await refreshing;
      if (token) {
        config.headers = { ...(config.headers ?? {}), Authorization: `Bearer ${token}` };
        return api.request(config);
      }
      window.location.assign('/admin/login');
    }
    return Promise.reject(error);
  },
);

export async function request<T>(
  config: AxiosRequestConfig,
): Promise<ApiResult<T>> {
  const response = await api.request<{
    success: boolean;
    message: string;
    data: T;
    meta?: PaginationMeta;
  }>(config);
  return {
    data: response.data.data,
    message: response.data.message,
    meta: response.data.meta,
  };
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    return error.response?.data?.message ?? error.message ?? 'Request failed';
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}

export const apiBaseUrl = API_BASE_URL;

