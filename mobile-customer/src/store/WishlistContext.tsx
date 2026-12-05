import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as wishlistApi from '../api/wishlist';
import { useAuth } from './AuthContext';

interface WishlistContextValue {
  productIds: number[];
  isLoading: boolean;
  refresh: () => Promise<void>;
  toggle: (productId: number) => Promise<void>;
  isWishlisted: (productId: number) => boolean;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { isLoggedIn } = useAuth();
  const [productIds, setProductIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await wishlistApi.fetchWishlist();
      setProductIds(res.product_ids);
    } catch {
      // keep last known state on transient failure
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, isLoggedIn]);

  const toggle = useCallback(
    async (productId: number) => {
      const wasWishlisted = productIds.includes(productId);
      setProductIds(prev => (wasWishlisted ? prev.filter(id => id !== productId) : [...prev, productId]));
      try {
        if (wasWishlisted) {
          await wishlistApi.removeFromWishlist(productId);
        } else {
          await wishlistApi.addToWishlist(productId);
        }
      } catch {
        // revert optimistic update on failure
        setProductIds(prev => (wasWishlisted ? [...prev, productId] : prev.filter(id => id !== productId)));
      }
    },
    [productIds],
  );

  const isWishlisted = useCallback((productId: number) => productIds.includes(productId), [productIds]);

  const value = useMemo(() => ({ productIds, isLoading, refresh, toggle, isWishlisted }), [productIds, isLoading, refresh, toggle, isWishlisted]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
