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
