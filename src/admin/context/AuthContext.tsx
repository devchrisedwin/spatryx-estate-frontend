import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  clearSession,
  getStoredAdmin,
  request,
  setSession,
  tokenStore,
  type AdminProfile,
} from '../lib/api';

interface AuthContextValue {
  admin: AdminProfile | null;
  loading: boolean;
  login: (accessToken: string, refreshToken: string, admin: AdminProfile) => void;
  logout: () => Promise<void>;
  hasRole: (...roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminProfile | null>(getStoredAdmin);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const token = localStorage.getItem(tokenStore.access);
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const result = await request<AdminProfile>({ method: 'GET', url: '/me' });
        if (!active) return;
        setAdmin(result.data);
        localStorage.setItem(tokenStore.admin, JSON.stringify(result.data));
      } catch {
        if (!active) return;
        clearSession();
        setAdmin(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback((accessToken: string, refreshToken: string, profile: AdminProfile) => {
    setSession(accessToken, refreshToken, profile);
    setAdmin(profile);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem(tokenStore.refresh);
    try {
      await request({ method: 'POST', url: '/auth/logout', data: { refreshToken } });
    } catch {
      // Local cleanup is enough if the session already expired.
    }
    clearSession();
    setAdmin(null);
  }, []);

  const hasRole = useCallback(
    (...roles: string[]) => (admin ? roles.includes(admin.role) : false),
    [admin],
  );

  const value = useMemo(
    () => ({ admin, loading, login, logout, hasRole }),
    [admin, loading, login, logout, hasRole],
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
