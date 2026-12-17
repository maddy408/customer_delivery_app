import { api } from './client';
import type {
  DeliveryDetail,
  DeliveryListResponse,
  DeliveryStatus,
  DeliverySummaryMetrics,
  DeliveryTab,
} from '../types/delivery';

export interface DeliveryListParams {
  tab?: DeliveryTab;
  status?: DeliveryStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export async function fetchDeliveries(params: DeliveryListParams): Promise<DeliveryListResponse> {
  const res = await api.get<DeliveryListResponse>('/deliveries', { params });
  return res.data;
}

export async function fetchDeliverySummary(): Promise<DeliverySummaryMetrics> {
  const res = await api.get<{ summary: DeliverySummaryMetrics }>('/deliveries/summary');
  return res.data.summary;
}

export async function fetchDeliveryDetail(id: number): Promise<DeliveryDetail> {
  const res = await api.get<{ delivery: DeliveryDetail }>(`/deliveries/${id}`);
  return res.data.delivery;
}

export async function updateDeliveryStatus(
  id: number,
  status: DeliveryStatus,
  note?: string,
  failureReason?: string,
): Promise<DeliveryDetail> {
  const res = await api.patch<{ delivery: DeliveryDetail }>(`/deliveries/${id}/status`, {
    status,
    note: note || undefined,
    failure_reason: failureReason || undefined,
  });
  return res.data.delivery;
}

export async function collectCod(
  id: number,
  amount: number,
  notes?: string,
  paymentMethod: 'CASH' | 'GPAY' | 'UPI' = 'CASH',
  markDelivered = true,
): Promise<DeliveryDetail> {
  const res = await api.post<{ delivery: DeliveryDetail }>(`/deliveries/${id}/cod-collect`, {
    amount,
    notes: notes || undefined,
    payment_method: paymentMethod,
    mark_delivered: markDelivered,
  });
  return res.data.delivery;
}

export async function sendDeliveryOtp(
  id: number,
): Promise<{ sent: boolean; sms_sent: boolean; masked_phone: string; expires_in_minutes: number }> {
  const res = await api.post<{ sent: boolean; sms_sent: boolean; masked_phone: string; expires_in_minutes: number }>(
    `/deliveries/${id}/send-otp`,
  );
  return res.data;
}

export async function verifyDeliveryOtpAndComplete(
  id: number,
  otp: string,
  note?: string,
): Promise<DeliveryDetail> {
  const res = await api.post<{ delivery: DeliveryDetail }>(`/deliveries/${id}/verify-otp-complete`, {
    otp,
    note: note || undefined,
  });
  return res.data.delivery;
}
