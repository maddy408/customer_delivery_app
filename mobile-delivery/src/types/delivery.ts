/** Mirrors DeliveryService::ALLOWED_TRANSITIONS / DELIVERY_TO_ORDER_STATUS exactly (backend/src/Services/DeliveryService.php). */
export type DeliveryStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURN_INITIATED'
  | 'RETURNED';

export const DELIVERY_STATUS_FILTERS: DeliveryStatus[] = [
  'PENDING',
  'ASSIGNED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'RETURN_INITIATED',
  'RETURNED',
];

/** Server-enforced transition table — kept in lockstep with the backend so the "next status" picker never offers an invalid move. */
export const ALLOWED_TRANSITIONS: Record<DeliveryStatus, DeliveryStatus[]> = {
  PENDING: ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'],
  ASSIGNED: ['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'],
  PICKED_UP: ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED', 'IN_TRANSIT'],
  FAILED: ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_INITIATED', 'RETURNED'],
  RETURN_INITIATED: ['RETURNED', 'DELIVERED'],
  DELIVERED: ['RETURN_INITIATED', 'RETURNED'],
  RETURNED: [],
};

export type CodStatus = 'NOT_APPLICABLE' | 'PENDING' | 'COLLECTED' | 'RECONCILED';

export type OrderPaymentStatus = 'PAID' | 'PENDING' | 'FAILED' | 'PARTIALLY_REFUNDED' | 'REFUNDED';

export interface DeliveryListItem {
  id: number;
  order_id: number;
  order_no: string;
  order_status: string;
  payment_status: OrderPaymentStatus;
  payment_method: string | null;
  grand_total: string;
  placed_at: string;
  customer_name: string | null;
  customer_phone: string | null;
  shipping_line1: string | null;
  shipping_line2: string | null;
  shipping_city_district: string | null;
  shipping_state: string | null;
  shipping_pincode: string | null;
  delivery_channel: 'OWN_DELIVERY' | 'COURIER';
  courier: string | null;
  courier_partner: string | null;
  courier_name: string | null;
  awb: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  driver_id: number | null;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_no: string | null;
  status: DeliveryStatus;
  expected_delivery_date: string | null;
  delivery_notes: string | null;
  failure_reason: string | null;
  package_weight_kg: string | null;
  package_items_count: number;
  cod_amount: string;
  cod_collected_amount: string;
  cod_status: CodStatus;
  cod_collected_at: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
  items_count: number;
  first_item_name: string | null;
  first_item_image: string | null;
}

export interface DeliveryItemLine {
  id: number;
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
  image_path: string | null;
}

export interface DeliveryStatusHistoryEntry {
  id: number;
  delivery_id: number;
  from_status: DeliveryStatus | null;
  to_status: DeliveryStatus;
  source: 'SYSTEM' | 'ADMIN' | 'SHIPPING_WEBHOOK';
  note: string | null;
  location: string | null;
  actor_user_id: number | null;
  actor_name: string | null;
  created_at: string;
}

/** Full GET /deliveries/{id} shape. */
export interface DeliveryDetail extends DeliveryListItem {
  subtotal: string;
  product_discount_total: string;
  coupon_discount_total: string;
  coupon_code: string | null;
  referral_discount_total: string;
  tax_total: string;
  shipping_total: string;
  customer_email: string | null;
  package_dimensions: string | null;
  cod_collected_by: number | null;
  return_initiated_at: string | null;
  returned_at: string | null;
  items: DeliveryItemLine[];
  history: DeliveryStatusHistoryEntry[];
}

export interface DeliverySummaryMetrics {
  ready_to_dispatch: { count: number; amount: number };
  in_transit: { count: number; amount: number };
  delivered_today: { count: number; amount: number };
  cod_pending: { count: number; amount: number };
}

export interface DeliveryListResponse {
  deliveries: DeliveryListItem[];
  total: number;
  page: number;
  limit: number;
  tab_counts: { all: number; own_delivery: number; courier: number; failed_returns: number };
}

export type DeliveryTab = 'all' | 'courier' | 'failed_returns';
