import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as wishlistApi from '../api/wishlist';
import { wishlistStorage } from '../utils/storage';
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
      const localIds = await wishlistStorage.getIds().catch(() => [] as number[]);
      const res = await wishlistApi.fetchWishlist();
      const apiIds = Array.isArray(res.product_ids) ? res.product_ids.map(Number) : [];
      // Merge API IDs with locally persisted IDs so items never vanish if guest session is cached
      const merged = Array.from(new Set([...apiIds, ...localIds]));
      setProductIds(merged);
      await wishlistStorage.setIds(merged).catch(() => {});
    } catch {
      const localIds = await wishlistStorage.getIds().catch(() => [] as number[]);
      if (localIds.length > 0) {
        setProductIds(localIds);
      }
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
      const nextIds = wasWishlisted ? productIds.filter(id => id !== productId) : [...productIds, productId];
      setProductIds(nextIds);
      await wishlistStorage.setIds(nextIds).catch(() => {});
      try {
        if (wasWishlisted) {
          await wishlistApi.removeFromWishlist(productId);
        } else {
          await wishlistApi.addToWishlist(productId);
        }
      } catch {
        // Keep local wishlist state working even if guest API returns transient error
      }
    },
    [productIds],
  );

  const isWishlisted = useCallback((productId: number) => productIds.includes(productId), [productIds]);

  const value = useMemo(
    () => ({ productIds, isLoading, refresh, toggle, isWishlisted }),
    [productIds, isLoading, refresh, toggle, isWishlisted],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
