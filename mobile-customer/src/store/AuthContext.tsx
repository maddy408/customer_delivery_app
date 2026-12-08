import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onSessionExpired } from '../api/client';
import * as authApi from '../api/auth';
import { authStorage, getOrCreateSessionId } from '../utils/storage';
import { mergeGuestCart } from '../api/cart';
import { mergeGuestWishlist } from '../api/wishlist';
import type { Customer } from '../types/auth';

interface AuthContextValue {
  customer: Customer | null;
  isLoading: boolean;
  isLoggedIn: boolean;
  loginWithOtp: (phone: string, otp: string) => Promise<void>;
  loginWithPassword: (phone: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<{ isNew: boolean }>;
  signup: (input: authApi.SignupInput) => Promise<{ referralApplied: boolean }>;
  logout: () => Promise<void>;
  refreshCustomer: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function mergeGuestDataIntoAccount() {
  const sessionId = await getOrCreateSessionId();
  await Promise.allSettled([mergeGuestCart(sessionId), mergeGuestWishlist(sessionId)]);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await authStorage.getToken();
        if (token) {
          try {
            const { customer: me } = await authApi.fetchMe();
            setCustomer(me);
          } catch {
            await authStorage.clear().catch(() => {});
          }
        }
      } catch {
        // Ignore storage read errors and fall back to guest mode.
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  useEffect(() => onSessionExpired(() => setCustomer(null)), []);

  const persistSession = useCallback(async (token: string, cust: Customer) => {
    await authStorage.setToken(token);
    await authStorage.setUserRaw(JSON.stringify(cust));
    setCustomer(cust);
  }, []);

  const loginWithOtp = useCallback(
    async (phone: string, otp: string) => {
      const res = await authApi.loginWithOtp(phone, otp);
      await persistSession(res.token, res.customer);
      await mergeGuestDataIntoAccount();
    },
    [persistSession],
  );

  const loginWithPassword = useCallback(
    async (phone: string, password: string) => {
      const res = await authApi.loginWithPassword(phone, password);
      await persistSession(res.token, res.customer);
      await mergeGuestDataIntoAccount();
    },
    [persistSession],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      const res = await authApi.loginWithGoogle(idToken);
      await persistSession(res.token, res.customer);
      await mergeGuestDataIntoAccount();
      return { isNew: res.is_new_customer };
    },
    [persistSession],
  );

  const signup = useCallback(
    async (input: authApi.SignupInput) => {
      const res = await authApi.signup(input);
      await persistSession(res.token, res.customer);
      await mergeGuestDataIntoAccount();
      return { referralApplied: res.referral_applied };
    },
    [persistSession],
  );

  const logout = useCallback(async () => {
    await authStorage.clear();
    setCustomer(null);
  }, []);

  const refreshCustomer = useCallback(async () => {
    const { customer: me } = await authApi.fetchMe();
    setCustomer(me);
    await authStorage.setUserRaw(JSON.stringify(me));
  }, []);

  const value = useMemo(
    () => ({
      customer,
      isLoading,
      isLoggedIn: customer !== null,
      loginWithOtp,
      loginWithPassword,
      loginWithGoogle,
      signup,
      logout,
      refreshCustomer,
    }),
    [customer, isLoading, loginWithOtp, loginWithPassword, loginWithGoogle, signup, logout, refreshCustomer],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
