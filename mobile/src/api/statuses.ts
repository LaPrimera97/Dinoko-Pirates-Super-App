import { apiFetch } from './client';

export type StatusReactionCount = { emoji: string; count: number };

export type Status = {
  id: string;
  admin_id: string;
  media_url: string;
  caption: string | null;
  created_at: string;
  expires_at: string;
  reactions: StatusReactionCount[];
  my_reaction: string | null;
};

export type StatusReactionResult = {
  reactions: StatusReactionCount[];
  my_reaction: string | null;
};

export async function getStatuses(token?: string | null): Promise<Status[]> {
  return apiFetch<Status[]>('/statuses', { token });
}

export async function reactToStatus(
  statusId: string,
  emoji: string,
  token: string
): Promise<StatusReactionResult> {
  return apiFetch<StatusReactionResult>(`/statuses/${statusId}/reaction`, {
    method: 'POST',
    token,
    body: { emoji },
  });
}
