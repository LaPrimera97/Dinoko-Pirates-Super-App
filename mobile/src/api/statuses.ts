import { apiFetch } from './client';

export type Status = {
  id: string;
  admin_id: string;
  media_url: string;
  caption: string | null;
  created_at: string;
  expires_at: string;
};

export async function getStatuses(): Promise<Status[]> {
  return apiFetch<Status[]>('/statuses');
}
