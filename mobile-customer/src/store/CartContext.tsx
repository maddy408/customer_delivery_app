import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as cartApi from '../api/cart';
import { useAuth } from './AuthContext';
import type { Cart } from '../types/cart';

const EMPTY_CART: Cart = { items: [], subtotal: '0.00', item_count: 0 };

interface CartContextValue {
  cart: Cart;
  isLoading: boolean;
  refresh: () => Promise<void>;
  addItem: (variantId: number, productId: number, quantity?: number) => Promise<void>;
  updateQuantity: (cartItemId: number, quantity: number) => Promise<void>;
  removeItem: (cartItemId: number) => Promise<void>;
  clear: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { isLoggedIn } = useAuth();
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      setCart(await cartApi.fetchCart());
    } catch {
      // keep last known cart on transient failure
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    // Re-sync whenever login state flips (guest cart merges server-side on login — see AuthContext).
  }, [refresh, isLoggedIn]);

  const addItem = useCallback(async (variantId: number, productId: number, quantity = 1) => {
    const res = await cartApi.addCartItem(variantId, productId, quantity);
    setCart(res.cart);
  }, []);

  const updateQuantity = useCallback(async (cartItemId: number, quantity: number) => {
    setCart(await cartApi.updateCartItemQuantity(cartItemId, quantity));
  }, []);

  const removeItem = useCallback(async (cartItemId: number) => {
    setCart(await cartApi.removeCartItem(cartItemId));
  }, []);

  const clear = useCallback(async () => {
    setCart(await cartApi.clearCart());
  }, []);

  const value = useMemo(
    () => ({ cart, isLoading, refresh, addItem, updateQuantity, removeItem, clear }),
    [cart, isLoading, refresh, addItem, updateQuantity, removeItem, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
