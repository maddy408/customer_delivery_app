import { api } from './client';

export interface CouponValidationItem {
  variant_id: number;
  product_id: number;
  quantity: number;
  price: number;
  line_total: number;
}

export interface CouponValidationResult {
  valid: boolean;
  is_referral?: boolean;
  coupon_id: number | null;
  code: string;
  discount_amount: string;
  message: string;
  coupon?: { code: string; name: string; discount_type: string; discount_value: string; can_combine_with_referral?: number };
}

export async function validateCoupon(code: string, items: CouponValidationItem[]): Promise<CouponValidationResult> {
  const res = await api.post<CouponValidationResult>('/coupons/validate', { code, items });
  return res.data;
}
