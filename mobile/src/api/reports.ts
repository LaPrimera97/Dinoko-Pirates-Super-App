import { apiFetch } from './client';

export type ReportTargetType = 'post' | 'comment';
export type ReportStatus = 'pending' | 'dismissed' | 'resolved';

export type Report = {
  id: string;
  target_type: ReportTargetType;
  target_id: string;
  reporter_username: string;
  reason: string | null;
  status: ReportStatus;
  created_at: string;
  preview: string | null;
};

export type Paginated<T> = {
  items: T[];
  total: number;
};

export async function reportPost(postId: string, reason: string | undefined, token: string): Promise<void> {
  await apiFetch(`/posts/${postId}/report`, { method: 'POST', body: { reason }, token });
}

export async function reportComment(commentId: string, reason: string | undefined, token: string): Promise<void> {
  await apiFetch(`/comments/${commentId}/report`, { method: 'POST', body: { reason }, token });
}

export async function getReports(status: ReportStatus, token: string): Promise<Paginated<Report>> {
  return apiFetch<Paginated<Report>>(`/admin/reports?status=${status}`, { token });
}

export async function updateReportStatus(reportId: string, status: 'dismissed' | 'resolved', token: string): Promise<Report> {
  return apiFetch<Report>(`/admin/reports/${reportId}`, { method: 'PATCH', body: { status }, token });
}
