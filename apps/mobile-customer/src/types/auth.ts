export type CustomerType = 'RETAIL' | 'WHOLESALE';

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  profile_photo_path: string | null;
  profile_photo_source?: 'UPLOAD' | 'GOOGLE' | null;
  is_google_linked?: boolean;
  customer_type: CustomerType;
  profile_completed?: number;
  created_at?: string;
}

export interface LoginResponse {
  token: string;
  customer: Customer;
}

export interface GoogleLoginResponse extends LoginResponse {
  is_new_customer: boolean;
  linked_existing: boolean;
}

export interface SignupResponse extends LoginResponse {
  referral_applied: boolean;
  referral: { referred_discount_percent?: number; referrer_discount_percent?: number; referrer_name?: string } | null;
}

export interface ReferralSummary {
  referral_code: string;
  reward_percent?: number;
  total_referrals?: number;
  rewards?: Array<{ id: number; discount_percent: number; reward_side: string; status: string }>;
}

export interface ApiErrorBody {
  error?: string;
}

export interface Address {
  id: number;
  customer_id: number;
  name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city_district: string;
  state: string;
  pincode: string;
  landmark: string | null;
  address_type: string;
  is_default: number | boolean;
  created_at?: string;
}

export interface AddressInput {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city_district: string;
  state: string;
  pincode: string;
  landmark?: string;
  address_type?: string;
  is_default?: boolean;
}
