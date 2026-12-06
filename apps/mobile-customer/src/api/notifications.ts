import { api } from './client';

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string;
  data: string | Record<string, unknown> | null;
  reference_type: string | null;
  reference_id: number | null;
  is_read: number | boolean;
  created_at: string;
}

export async function fetchUnreadCount(): Promise<number> {
  const res = await api.get<{ unread_count: number }>('/notifications/unread-count');
  return res.data.unread_count;
}

export async function fetchNotifications(page = 1, limit = 20): Promise<{ items: NotificationItem[]; unread_count?: number }> {
  const res = await api.get('/notifications', { params: { page, limit } });
  const data = res.data as { notifications?: NotificationItem[]; items?: NotificationItem[]; unread_count?: number };
  return { items: data.notifications ?? data.items ?? [], unread_count: data.unread_count };
}

export async function markNotificationRead(id: number): Promise<void> {
  await api.post(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await api.post('/notifications/read-all');
}

export async function deleteNotification(id: number): Promise<void> {
  await api.delete(`/notifications/${id}`);
}
