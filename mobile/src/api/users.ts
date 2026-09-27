import { apiFetch } from './client';

export type UserProfile = {
  id: string;
  username: string;
  email: string;
  created_at: string;
};

export async function getMyProfile(token: string): Promise<UserProfile> {
  return apiFetch<UserProfile>('/users/me', { token });
}

export async function registerPushToken(pushToken: string, token: string): Promise<void> {
  await apiFetch<void>('/users/me/push-token', {
    method: 'POST',
    body: { token: pushToken },
    token,
  });
}

export async function deleteMyAccount(token: string): Promise<void> {
  await apiFetch<void>('/users/me', { method: 'DELETE', token });
}
