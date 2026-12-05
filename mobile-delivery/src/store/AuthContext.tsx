import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onSessionExpired } from '../api/client';
import { login as apiLogin, logout as apiLogout } from '../api/auth';
import { tokenStorage } from '../utils/storage';
import type { StaffUser } from '../types/auth';

interface AuthContextValue {
  user: StaffUser | null;
  isLoading: boolean;
  isDriverOnly: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [token, rawUser] = await Promise.all([tokenStorage.getToken(), tokenStorage.getUserRaw()]);
      if (token && rawUser) {
        try {
          setUser(JSON.parse(rawUser) as StaffUser);
        } catch {
          // corrupt stored user — treat as logged out
        }
      }
      setIsLoading(false);
    })();
  }, []);

  useEffect(() => onSessionExpired(() => setUser(null)), []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiLogin(email, password);
    await tokenStorage.setSession(res.token, res.refresh_token);
    await tokenStorage.setUserRaw(JSON.stringify(res.user));
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    await tokenStorage.clear();
    setUser(null);
  }, []);

  // A driver-app account holds 'delivery.driver' but not the full
  // 'delivery.manage' (mirrors DeliveryController::isDriverOnly on the
  // backend) — used only to decide what the Profile screen labels this
  // account as; every screen's actual data is already server-scoped.
  const isDriverOnly = useMemo(() => {
    if (!user) return false;
    if (user.role.toUpperCase() === 'ADMIN') return false;
    return user.permissions.includes('delivery.driver') && !user.permissions.includes('delivery.manage');
  }, [user]);

  const value = useMemo(
    () => ({ user, isLoading, isDriverOnly, login, logout }),
    [user, isLoading, isDriverOnly, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
