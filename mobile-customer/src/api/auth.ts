import { api } from './client';
import type { Address, AddressInput, Customer, GoogleLoginResponse, LoginResponse, ReferralSummary, SignupResponse } from '../types/auth';

export type OtpPurpose = 'SIGNUP' | 'LOGIN' | 'RESET_PASSWORD';

export async function sendOtp(phone: string, purpose: OtpPurpose): Promise<{ message: string; cooldown_seconds?: number; debug_otp?: string }> {
  const res = await api.post('/customers/otp/send', { phone, purpose });
  return res.data;
}

export async function verifyOtp(phone: string, otp: string, purpose: OtpPurpose): Promise<{ verified: true }> {
  const res = await api.post('/customers/otp/verify', { phone, otp, purpose });
  return res.data;
}

export async function loginWithOtp(phone: string, otp: string): Promise<LoginResponse> {
  const res = await api.post<LoginResponse>('/customers/otp/login', { phone, otp });
  return res.data;
}

export async function loginWithPassword(phone: string, password: string): Promise<LoginResponse> {
  const res = await api.post<LoginResponse>('/customers/login', { phone, password });
  return res.data;
}

export interface SignupInput {
  name: string;
  phone: string;
  password: string;
  confirm_password: string;
  email?: string;
  referral_code?: string;
}

export async function signup(input: SignupInput): Promise<SignupResponse> {
  const res = await api.post<SignupResponse>('/customers/signup', input);
  return res.data;
}

export async function loginWithGoogle(idToken: string): Promise<GoogleLoginResponse> {
  const res = await api.post<GoogleLoginResponse>('/customers/google-login', { credential: idToken });
  return res.data;
}

export async function fetchMe(): Promise<{ customer: Customer; referral: ReferralSummary | null }> {
  const res = await api.get('/customers/me');
  return res.data;
}

export async function updateProfile(input: { name: string; email?: string }): Promise<{ customer: Customer }> {
  const res = await api.put('/customers/me', input);
  return res.data;
}

export async function uploadProfilePhoto(fileUri: string, fileName: string, mimeType: string): Promise<{ profile_photo_path: string }> {
  const form = new FormData();
  form.append('file', { uri: fileUri, name: fileName, type: mimeType } as unknown as Blob);
  const res = await api.post('/customers/me/photo', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return res.data;
}

export async function fetchAddresses(): Promise<Address[]> {
  const res = await api.get<{ addresses: Address[] }>('/customer/addresses');
  return res.data.addresses;
}

export async function createAddress(input: AddressInput): Promise<{ id: number }> {
  const res = await api.post('/customer/addresses', input);
  return res.data;
}

export async function updateAddress(id: number, input: AddressInput): Promise<{ message: string }> {
  const res = await api.put(`/customer/addresses/${id}`, input);
  return res.data;
}

export async function deleteAddress(id: number): Promise<{ message: string }> {
  const res = await api.delete(`/customer/addresses/${id}`);
  return res.data;
}

export async function applyReferralCode(referralCode: string): Promise<{
  success: boolean;
  referred_discount_percent?: number;
  referrer_discount_percent?: number;
  referrer_name?: string;
}> {
  const res = await api.post('/customers/referral/apply', { referral_code: referralCode });
  return res.data;
}

export async function fetchReferralSettings(): Promise<{ referrer_discount_percent?: number; is_enabled?: boolean }> {
  const res = await api.get<{ settings: { referrer_discount_percent?: number; is_enabled?: boolean } }>('/referral-settings');
  return res.data.settings;
}
