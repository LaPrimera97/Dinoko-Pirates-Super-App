import { apiFetch } from './client';

export type NotificationSettings = {
  messages: boolean;
  comment_replies: boolean;
  events: boolean;
  orders: boolean;
};

export async function getNotificationSettings(token: string): Promise<NotificationSettings> {
  return apiFetch<NotificationSettings>('/users/me/notification-settings', { token });
}

export async function updateNotificationSettings(
  patch: Partial<NotificationSettings>,
  token: string
): Promise<NotificationSettings> {
  return apiFetch<NotificationSettings>('/users/me/notification-settings', {
    method: 'PATCH',
    body: patch,
    token,
  });
}


