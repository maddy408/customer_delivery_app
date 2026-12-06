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

export async function collectCod(id: number, amount: number, notes?: string): Promise<DeliveryDetail> {
  const res = await api.post<{ delivery: DeliveryDetail }>(`/deliveries/${id}/cod-collect`, {
    amount,
    notes: notes || undefined,
  });
  return res.data.delivery;
}
