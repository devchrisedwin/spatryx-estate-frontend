import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiResult, AuthSession, SessionUser } from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4001';

export const tokenStore = {
  access: 'spatryx_customer_access',
  refresh: 'spatryx_customer_refresh',
  user: 'spatryx_customer_user',
};

interface ApiErrorBody {
  message?: string;
  error?: { code?: string; details?: unknown };
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: ApiResult<T>['meta'];
}

export class ApiError extends Error {
  status: number | null;
  code: string | null;
  details: unknown;

  constructor(message: string, status: number | null = null, code: string | null = null, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

function getAccessToken(): string | null {
  return localStorage.getItem(tokenStore.access);
}

function getRefreshToken(): string | null {
  return localStorage.getItem(tokenStore.refresh);
}

export function saveSession(session: AuthSession): void {
  localStorage.setItem(tokenStore.access, session.accessToken);
  localStorage.setItem(tokenStore.refresh, session.refreshToken);
  localStorage.setItem(tokenStore.user, JSON.stringify(session.user));
}

export function clearSession(): void {
  localStorage.removeItem(tokenStore.access);
  localStorage.removeItem(tokenStore.refresh);
  localStorage.removeItem(tokenStore.user);
}

export function getStoredUser(): SessionUser | null {
  const raw = localStorage.getItem(tokenStore.user);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

function isAuthRequest(url: string): boolean {
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/register') ||
    url.includes('/auth/verify-otp') ||
    url.includes('/auth/resend-otp') ||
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

function expireSession(): void {
  clearSession();
  window.dispatchEvent(new Event('spatryx:session-expired'));
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    expireSession();
    return null;
  }
  try {
    const response = await axios.post<ApiEnvelope<AuthSession>>(`${API_BASE_URL}/auth/refresh`, {
      refreshToken,
    });
    const session = response.data.data;
    saveSession(session);
    return session.accessToken;
  } catch {
    expireSession();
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
    refreshing =
      refreshing ??
      refreshAccessToken().finally(() => {
        refreshing = null;
      });
    token = await refreshing;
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
      error.response?.status === 401 && config && !config._retry && !isAuthRequest(url);

    if (canRefresh) {
      config._retry = true;
      refreshing =
        refreshing ??
        refreshAccessToken().finally(() => {
          refreshing = null;
        });
      const token = await refreshing;
      if (token) {
        config.headers = { ...(config.headers ?? {}), Authorization: `Bearer ${token}` };
        return api.request(config);
      }
    }
    return Promise.reject(error);
  },
);

export async function request<T>(config: AxiosRequestConfig): Promise<ApiResult<T>> {
  try {
    const response = await api.request<ApiEnvelope<T>>(config);
    return {
      data: response.data.data,
      message: response.data.message,
      ...(response.data.meta ? { meta: response.data.meta } : {}),
    };
  } catch (error) {
    if (axios.isAxiosError<ApiErrorBody>(error)) {
      throw new ApiError(
        error.response?.data?.message ?? error.message ?? 'Request failed',
        error.response?.status ?? null,
        error.response?.data?.error?.code ?? null,
        error.response?.data?.error?.details,
      );
    }
    throw error instanceof Error ? error : new ApiError('Something went wrong');
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export const apiBaseUrl = API_BASE_URL;
