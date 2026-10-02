import { apiFetch } from './client';
import { Paginated } from './posts';

export type Comment = {
  id: string;
  post_id: string;
  parent_comment_id: string | null;
  author_type: 'user' | 'admin';
  author_username: string;
  author_verified: boolean;
  content: string;
  is_deleted: boolean;
  created_at: string;
  replies: Comment[];
};

export async function getComments(
  postId: string,
  limit = 50,
  offset = 0
): Promise<Paginated<Comment>> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return apiFetch<Paginated<Comment>>(`/posts/${postId}/comments?${params.toString()}`);
}

export async function createComment(
  postId: string,
  content: string,
  token: string,
  parentCommentId?: string
): Promise<Comment> {
  return apiFetch<Comment>(`/posts/${postId}/comments`, {
    method: 'POST',
    token,
    body: parentCommentId ? { content, parent_comment_id: parentCommentId } : { content },
  });
}

export async function deleteComment(commentId: string, token: string): Promise<void> {
  await apiFetch<void>(`/comments/${commentId}`, { method: 'DELETE', token });
}
