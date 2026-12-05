import { api } from './client';
import type { Cart } from '../types/cart';

export async function fetchCart(): Promise<Cart> {
  const res = await api.get<Cart>('/cart');
  return res.data;
}

export async function addCartItem(variantId: number, productId: number, quantity = 1): Promise<{ cart: Cart; session_id: string | null }> {
  const res = await api.post('/cart/items', { variant_id: variantId, product_id: productId, quantity });
  return res.data;
}

export async function updateCartItemQuantity(cartItemId: number, quantity: number): Promise<Cart> {
  const res = await api.put<Cart>(`/cart/items/${cartItemId}`, { quantity });
  return res.data;
}

export async function removeCartItem(cartItemId: number): Promise<Cart> {
  const res = await api.delete<Cart>(`/cart/items/${cartItemId}`);
  return res.data;
}

export async function clearCart(): Promise<Cart> {
  const res = await api.delete<Cart>('/cart');
  return res.data;
}

export async function mergeGuestCart(sessionId: string): Promise<Cart> {
  const res = await api.post<Cart>('/cart/merge', { session_id: sessionId });
  return res.data;
}
