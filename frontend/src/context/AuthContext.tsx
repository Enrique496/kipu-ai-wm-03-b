'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  AllowedTenant,
  AuthUser,
  clearSessionTokens,
  fetchMeRequest,
  getStoredTenantOverride,
  getStoredToken,
  loginRequest,
  persistSessionTokens,
} from '@/lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  allowedTenants: AllowedTenant[];
  loading: boolean;
  isSuperAdmin: boolean;
  activeTenantId: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  selectTenant: (tenantId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [allowedTenants, setAllowedTenants] = useState<AllowedTenant[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const hydrateSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setAllowedTenants([]);
      setLoading(false);
      return;
    }

    try {
      const storedTenant = getStoredTenantOverride();
      const me = await fetchMeRequest(storedTenant);
      setUser(me.user);
      setAllowedTenants(me.allowedTenants || []);
      persistSessionTokens(token, me.user.effectiveTenantId);
    } catch {
      clearSessionTokens();
      setUser(null);
      setAllowedTenants([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginRequest(email, password);
      persistSessionTokens(res.accessToken, res.user.effectiveTenantId);
      const me = await fetchMeRequest(res.user.effectiveTenantId);
      setUser(me.user);
      setAllowedTenants(me.allowedTenants || []);
      router.replace('/');
    },
    [router]
  );

  const logout = useCallback(() => {
    clearSessionTokens();
    setUser(null);
    setAllowedTenants([]);
    router.replace('/login');
  }, [router]);

  const selectTenant = useCallback(
    async (tenantId: string) => {
      if (!user || user.role !== 'SUPER_ADMIN') return;
      const token = getStoredToken();
      if (!token) return;

      persistSessionTokens(token, tenantId);
      const me = await fetchMeRequest(tenantId);
      setUser(me.user);
      setAllowedTenants(me.allowedTenants || []);
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      allowedTenants,
      loading,
      isSuperAdmin: user?.role === 'SUPER_ADMIN',
      activeTenantId: user?.effectiveTenantId ?? null,
      login,
      logout,
      selectTenant,
    }),
    [user, allowedTenants, loading, login, logout, selectTenant]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de <AuthProvider>.');
  }
  return ctx;
}