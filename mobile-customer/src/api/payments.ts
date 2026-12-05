import { api } from './client';
import type { OrderDetail, RazorpayCreateOrderResponse } from '../types/order';

export async function createRazorpayOrder(orderId: number): Promise<RazorpayCreateOrderResponse> {
  const res = await api.post<RazorpayCreateOrderResponse>('/payments/razorpay/create-order', { order_id: orderId });
  return res.data;
}

export interface RazorpayVerifyInput {
  order_id: number;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export async function verifyRazorpayPayment(input: RazorpayVerifyInput): Promise<{ order: OrderDetail; verified: boolean }> {
  const res = await api.post('/payments/razorpay/verify', input);
  return res.data;
}

export async function confirmCodPayment(orderId: number): Promise<{ order: OrderDetail }> {
  // COD orders need no further confirmation call today (checkout() already
  // leaves them PENDING/awaiting fulfillment) — kept as a named export so
  // the checkout screen's call sites read the same regardless of method.
  const res = await api.get<{ order: OrderDetail }>(`/orders/${orderId}`);
  return res.data;
}
