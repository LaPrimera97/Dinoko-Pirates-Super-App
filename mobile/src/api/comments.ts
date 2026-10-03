import { apiFetch } from './client';
import { Paginated } from './posts';

export type ReactionCount = { emoji: string; count: number };

export type ReactionResult = { reactions: ReactionCount[]; my_reaction: string | null };

export const REACTION_EMOJIS = [
  '\u2764\uFE0F',
  '\u{1F44D}',
  '\u{1F602}',
  '\u{1F62E}',
  '\u{1F622}',
  '\u{1F525}',
  '\u{1F44F}',
  '\u{1F64F}',
];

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
  reactions: ReactionCount[];
  my_reaction: string | null;
  replies: Comment[];
};

export async function getComments(
  postId: string,
  limit = 50,
  offset = 0,
  token?: string | null
): Promise<Paginated<Comment>> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return apiFetch<Paginated<Comment>>(`/posts/${postId}/comments?${params.toString()}`, { token });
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

export async function reactToComment(
  commentId: string,
  emoji: string,
  token: string
): Promise<ReactionResult> {
  return apiFetch<ReactionResult>(`/comments/${commentId}/reaction`, {
    method: 'POST',
    token,
    body: { emoji },
  });
}
