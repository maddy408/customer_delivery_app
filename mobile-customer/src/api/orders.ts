import { api } from './client';
import type { CheckoutAddressInput, OrderDetail, OrderListItem, OrderPreview, PaymentMethod } from '../types/order';

export async function previewOrder(
  items: Array<{ variant_id: number; quantity: number }>,
  pincode?: string,
  couponCode?: string,
  latitude?: number,
  longitude?: number,
): Promise<OrderPreview> {
  const res = await api.post<OrderPreview>('/orders/preview', {
    items,
    pincode,
    coupon_code: couponCode || undefined,
    latitude,
    longitude,
  });
  return res.data;
}

export async function checkout(
  items: Array<{ variant_id: number; quantity: number }>,
  address: CheckoutAddressInput,
  paymentMethod: PaymentMethod,
  couponCode?: string,
): Promise<OrderDetail> {
  const res = await api.post<{ order: OrderDetail }>('/orders/checkout', {
    items,
    address,
    payment_method: paymentMethod,
    coupon_code: couponCode || undefined,
  });
  return res.data.order;
}

export async function fetchMyOrders(): Promise<OrderListItem[]> {
  const res = await api.get<{ orders: OrderListItem[] }>('/customers/orders');
  return res.data.orders;
}

export async function fetchOrderDetail(id: number): Promise<OrderDetail> {
  const res = await api.get<{ order: OrderDetail }>(`/orders/${id}`);
  return res.data.order;
}

export async function cancelOrder(id: number, reason: string): Promise<OrderDetail> {
  const res = await api.post<{ order: OrderDetail }>(`/orders/${id}/cancel`, { reason });
  return res.data.order;
}

export async function fetchOrderDelivery(id: number): Promise<{
  tracking_url: string | null;
  courier_name: string | null;
  tracking_number: string | null;
  expected_delivery_date: string | null;
  delivered_at: string | null;
  status: string;
} | null> {
  try {
    const res = await api.get(`/orders/${id}/delivery`);
    return res.data.delivery;
  } catch {
    return null;
  }
}

export interface OrderReturnRecord {
  id: number;
  return_no?: string;
  status: string;
  reason?: string;
  description?: string;
  resolution?: string;
  refund_status?: string;
  refund_amount?: number | string | null;
  admin_notes?: string | null;
  created_at?: string;
}

export interface ReturnEligibilityItem {
  order_item_id: number;
  eligible: boolean;
  remaining_qty?: number;
  reason?: string | null;
}

export interface ReturnEligibilityResponse {
  eligible?: boolean;
  window_expired?: boolean;
  days_remaining?: number;
  items?: ReturnEligibilityItem[];
}

export async function fetchOrderReturn(id: number): Promise<OrderReturnRecord | null> {
  try {
    const res = await api.get<{ return: OrderReturnRecord }>(`/orders/${id}/return`);
    return res.data.return ?? null;
  } catch {
    return null;
  }
}

export async function fetchReturnEligibility(id: number): Promise<ReturnEligibilityResponse | null> {
  try {
    const res = await api.get<ReturnEligibilityResponse>(`/orders/${id}/return-eligibility`);
    return res.data;
  } catch {
    return null;
  }
}

export async function submitOrderReturn(id: number, formData: FormData): Promise<OrderReturnRecord | null> {
  const res = await api.post<{ return?: OrderReturnRecord }>(`/orders/${id}/return`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.return ?? null;
}

export interface CustomerInvoiceResponse {
  invoice: {
    id: number;
    invoice_no: string;
    subtotal: number | string;
    discount_total: number | string;
    tax_total: number | string;
    shipping_total: number | string;
    grand_total: number | string;
    payment_method?: string | null;
    payment_status?: string | null;
    created_at: string;
    items: Array<{
      id: number;
      product_name_snapshot: string;
      variant_label_snapshot?: string | null;
      quantity: number;
      unit_price: number | string;
      tax_amount: number | string;
      line_total: number | string;
    }>;
  };
  order: {
    id: number;
    order_no: string;
    shipping_name?: string;
    shipping_phone?: string;
    shipping_line1?: string;
    shipping_line2?: string;
    shipping_city_district?: string;
    shipping_state?: string;
    shipping_pincode?: string;
  };
  store?: {
    store_name?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
  } | null;
}

export async function fetchOrderInvoice(orderId: number): Promise<CustomerInvoiceResponse> {
  const res = await api.get<CustomerInvoiceResponse>(`/customers/orders/${orderId}/invoice`);
  return res.data;
}
