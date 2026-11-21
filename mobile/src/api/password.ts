import { apiFetch } from './client';

export async function changeMyPassword(
  currentPassword: string,
  newPassword: string,
  token: string
): Promise<void> {
  await apiFetch<void>('/users/me/password', {
    method: 'POST',
    body: { current_password: currentPassword, new_password: newPassword },
    token,
  });
}
