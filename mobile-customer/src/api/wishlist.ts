import { api } from './client';
import type { WishlistResponse } from '../types/cart';

export async function fetchWishlist(): Promise<WishlistResponse> {
  const res = await api.get<WishlistResponse>('/wishlist', {
    params: { _t: Date.now() },
  });
  return res.data;
}

export async function addToWishlist(productId: number): Promise<{ success: boolean; session_id: string | null }> {
  const res = await api.post('/wishlist', { product_id: productId });
  return res.data;
}

export async function removeFromWishlist(productId: number): Promise<{ success: boolean }> {
  const res = await api.delete(`/wishlist/${productId}`);
  return res.data;
}

export async function mergeGuestWishlist(sessionId: string): Promise<{ success: boolean }> {
  const res = await api.post('/wishlist/merge', { session_id: sessionId });
  return res.data;
}
