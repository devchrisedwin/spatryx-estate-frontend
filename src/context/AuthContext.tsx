import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearSession, getStoredUser, request, saveSession, tokenStore } from '../lib/api';
import type { AuthSession, RegistrationStart, SessionUser } from '../lib/types';

interface RegisterValues {
  role: 'buyer' | 'agent';
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

interface AuthContextValue {
  user: SessionUser | null;
  ready: boolean;
  login: (identifier: string, password: string) => Promise<SessionUser>;
  registerStart: (values: RegisterValues) => Promise<RegistrationStart>;
  verifyOtp: (email: string, code: string) => Promise<SessionUser>;
  resendOtp: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setUser(getStoredUser());
    setReady(true);

    const handleExpired = () => setUser(null);
    window.addEventListener('spatryx:session-expired', handleExpired);
    return () => window.removeEventListener('spatryx:session-expired', handleExpired);
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const result = await request<AuthSession>({
      url: '/auth/login',
      method: 'POST',
      data: { identifier, password },
    });
    saveSession(result.data);
    setUser(result.data.user);
    return result.data.user;
  }, []);

  const registerStart = useCallback(async (values: RegisterValues) => {
    const result = await request<RegistrationStart>({
      url: '/auth/register',
      method: 'POST',
      data: values,
    });
    return result.data;
  }, []);

  const verifyOtp = useCallback(async (email: string, code: string) => {
    const result = await request<AuthSession>({
      url: '/auth/verify-otp',
      method: 'POST',
      data: { email, code },
    });
    saveSession(result.data);
    setUser(result.data.user);
    return result.data.user;
  }, []);

  const resendOtp = useCallback(async (email: string) => {
    await request<RegistrationStart>({
      url: '/auth/resend-otp',
      method: 'POST',
      data: { email },
    });
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem(tokenStore.refresh);
    try {
      await request({
        url: '/auth/logout',
        method: 'POST',
        data: refreshToken ? { refreshToken } : {},
      });
    } catch {
      // Local state is cleared even when the server session is already gone.
    } finally {
      clearSession();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, ready, login, registerStart, verifyOtp, resendOtp, logout }),
    [user, ready, login, registerStart, verifyOtp, resendOtp, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
