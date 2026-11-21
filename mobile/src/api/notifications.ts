import { apiFetch } from './client';

export type AppNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  ref_id: string | null;
  is_read: boolean;
  created_at: string | null;
};

export async function getNotifications(token: string): Promise<AppNotification[]> {
  return apiFetch<AppNotification[]>('/users/me/notifications', { token });
}

export async function getUnreadNotificationCount(token: string): Promise<number> {
  const data = await apiFetch<{ unread: number }>('/users/me/notifications/unread-count', { token });
  return data.unread;
}

export async function markNotificationRead(id: string, token: string): Promise<void> {
  await apiFetch<void>(`/users/me/notifications/${id}/read`, { method: 'POST', token });
}

export async function markAllNotificationsRead(token: string): Promise<void> {
  await apiFetch<void>('/users/me/notifications/read', { method: 'POST', token });
}
