'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  clearStoredTokens,
  getStoredBranchId,
  getStoredTokens,
  setStoredBranchId,
  setStoredTokens,
} from '@/lib/api';
import { PlanFeatures, SessionData } from '@/types';

interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AuthContextValue {
  session: SessionData | null;
  loading: boolean;
  activeBranchId: string;
  setActiveBranchId: (id: string) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  refreshSession: () => Promise<SessionData | null>;
  login: (email: string, password: string) => Promise<SessionData>;
  register: (payload: Record<string, unknown>) => Promise<SessionData>;
  logout: () => Promise<void>;
  can: (permission: string) => boolean;
  hasFeature: (feature: keyof PlanFeatures) => boolean;
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeBranchId, setActiveBranchState] = useState<string>('');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  useEffect(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem('pc-theme') : null;
    const initial = stored === 'light' ? 'light' : 'dark';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('pc-theme', next);
      document.documentElement.setAttribute('data-theme', next);
      return next;
    });
  }, []);

  const hydrateBranch = useCallback((data: SessionData) => {
    if (data.user.isSuperAdmin || !data.branches?.length) {
      setActiveBranchState('');
      return;
    }
    const stored = getStoredBranchId();
    const valid =
      stored === 'ALL' || data.branches.some((b) => b._id === stored);
    const chosen = valid && stored ? stored : data.user.defaultBranchId || data.branches[0]._id;
    setActiveBranchState(chosen);
    setStoredBranchId(chosen);
  }, []);

  const refreshSession = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setSession(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get<SessionData>('/auth/me');
      setSession(res.data);
      hydrateBranch(res.data);
      return res.data;
    } catch {
      clearStoredTokens();
      setSession(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [hydrateBranch]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const setActiveBranchId = useCallback((id: string) => {
    setActiveBranchState(id);
    setStoredBranchId(id);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<SessionData & { accessToken: string; refreshToken: string }>(
        '/auth/login',
        { email, password }
      );
      setStoredTokens(res.data.accessToken, res.data.refreshToken);
      setSession(res.data);
      hydrateBranch(res.data);
      return res.data;
    },
    [hydrateBranch]
  );

  const register = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await api.post<SessionData & { accessToken: string; refreshToken: string }>(
        '/auth/register',
        payload
      );
      setStoredTokens(res.data.accessToken, res.data.refreshToken);
      setSession(res.data);
      hydrateBranch(res.data);
      return res.data;
    },
    [hydrateBranch]
  );

  const logout = useCallback(async () => {
    const { refreshToken } = getStoredTokens();
    try {
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // Ignore network errors during logout
    } finally {
      clearStoredTokens();
      setSession(null);
      setActiveBranchState('');
    }
  }, []);

  const can = useCallback(
    (permission: string) => {
      if (!session?.user) return false;
      if (session.user.isSuperAdmin || session.user.roleKey === 'PHARMACY_OWNER') return true;
      return session.user.permissions.includes(permission);
    },
    [session]
  );

  const hasFeature = useCallback(
    (feature: keyof PlanFeatures) => {
      if (!session?.effectivePlan) return true;
      return Boolean(session.effectivePlan.features[feature]);
    },
    [session]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        activeBranchId,
        setActiveBranchId,
        theme,
        toggleTheme,
        refreshSession,
        login,
        register,
        logout,
        can,
        hasFeature,
        toast,
      }}
    >
      {children}
      {/* ToolCookies Styled Floating Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl border text-sm font-medium shadow-lg backdrop-blur-md transition-all ${
              t.type === 'error'
                ? 'bg-[var(--danger-soft)] border-[var(--danger)] text-[var(--danger)]'
                : t.type === 'info'
                  ? 'bg-surface border-line-2 text-ink'
                  : 'bg-tint border-brand text-brand-2'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
