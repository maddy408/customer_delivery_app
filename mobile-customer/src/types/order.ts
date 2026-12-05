export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'PACKED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'OUT_OF_STOCK'
  | 'RETURN_REQUESTED'
  | 'RETURNED'
  | 'REFUNDED';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type PaymentMethod = 'COD' | 'ONLINE' | 'RAZORPAY' | 'CARD' | 'UPI' | 'BANK_TRANSFER';

export interface OrderListItem {
  id: number;
  order_no: string;
  customer_id: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  grand_total: string;
  created_at: string;
}

export interface OrderItemLine {
  id: number;
  order_id: number;
  product_id: number;
  variant_id: number | null;
  product_name_snapshot: string;
  variant_label_snapshot: string | null;
  sku_snapshot: string | null;
  quantity: number;
  mrp: string;
  unit_price: string;
  product_discount_amount: string;
  tax_amount: string;
  line_total: string;
}

export interface OrderStatusHistoryEntry {
  order_id: number;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  changed_by: number | null;
  source: string;
  note: string | null;
  created_at: string;
}

export interface OrderRefund {
  id: number;
  refund_no: string;
  amount: string;
  reason: string | null;
  method: 'RAZORPAY' | 'MANUAL';
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  gateway_refund_id: string | null;
  requested_at: string;
  processed_at: string | null;
}

export interface OrderDetail {
  id: number;
  order_no: string;
  customer_id: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  subtotal: string;
  product_discount_total: string;
  coupon_id: number | null;
  coupon_code: string | null;
  coupon_discount_total: string;
  referral_discount_total: string;
  tax_total: string;
  shipping_total: string;
  grand_total: string;
  shipping_name: string;
  shipping_phone: string;
  shipping_line1: string;
  shipping_line2: string | null;
  shipping_city_district: string;
  shipping_state: string;
  shipping_pincode: string;
  delivery_type: string | null;
  delivery_tracking_id: string | null;
  delivery_tracking_courier: string | null;
  delivery_tracking_status: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  placed_at: string;
  created_at: string;
  items: OrderItemLine[];
  status_history: OrderStatusHistoryEntry[];
  refund: OrderRefund | null;
}

export interface OrderPreviewLine {
  variant_id: number;
  product_id: number;
  product_name: string;
  variant_label: string | null;
  sku: string | null;
  quantity: number;
  mrp: string;
  unit_price: string;
  line_subtotal: string;
  product_discount_amount: string;
  tax_amount: string;
  line_total: string;
  available: number;
}

export interface OrderPreview {
  lines: OrderPreviewLine[];
  subtotal: string;
  product_discount_total: string;
  coupon_id: number | null;
  coupon_discount: string;
  coupon_error: string | null;
  referral_discount: string;
  referral_discount_percent: string | null;
  tax_total: string;
  shipping_total: string;
  grand_total: string;
  delivery_type: string | null;
  delivery_days: number | null;
  is_first_order_delivery: boolean;
  minimum_order_amount: string;
  minimum_order_error: string | null;
}

export interface CheckoutAddressInput {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city_district: string;
  state: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
}

export interface RazorpayCreateOrderResponse {
  razorpay_order_id: string;
  amount: number;
  currency: string;
  key_id: string;
  order_id: number;
  order_no: string;
}
