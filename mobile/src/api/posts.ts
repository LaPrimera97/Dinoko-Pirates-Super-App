import { track } from '../utils/analytics';
import { apiFetch } from './client';

export type PostReactionCount = { emoji: string; count: number };

export type Post = {
  id: string;
  admin_id: string;
  admin_username: string | null;
  admin_avatar_url: string | null;
  admin_verified: boolean;
  caption: string | null;
  media_url: string | null;
  media_type: 'image' | 'video';
  is_reel: boolean;
  thumbnail_url: string | null;
  media_urls: string[];
  like_count: number;
  comment_count: number;
  created_at: string;
  liked: boolean;
  my_reaction: string | null;
  reactions: PostReactionCount[];
};

export type Paginated<T> = {
  items: T[];
  total: number;
};

export type FeedSort = 'recent' | 'top';

export async function getPosts(
  sort: FeedSort = 'recent',
  search?: string,
  token?: string | null,
  reelsOnly = false,
  excludeReels = false
): Promise<Paginated<Post>> {
  const params = new URLSearchParams({ sort });
  if (search) params.set('search', search);
  if (reelsOnly) params.set('reels_only', 'true');
  if (excludeReels) params.set('exclude_reels', 'true');
  return apiFetch<Paginated<Post>>(`/posts?${params.toString()}`, { token });
}

export async function getPost(postId: string, token?: string | null): Promise<Post> {
  return apiFetch<Post>(`/posts/${postId}`, { token });
}

export async function toggleLike(
  postId: string,
  token: string
): Promise<{ liked: boolean; like_count: number }> {
  return apiFetch(`/posts/${postId}/like`, { method: 'POST', token });
}

export type PostReactionResult = {
  reactions: PostReactionCount[];
  my_reaction: string | null;
  like_count: number;
};

export async function reactToPost(
  postId: string,
  emoji: string,
  token: string
): Promise<PostReactionResult> {
  const result = await apiFetch<PostReactionResult>(`/posts/${postId}/reaction`, {
    method: 'POST',
    token,
    body: { emoji },
  });
  track('reaction', { target_id: postId });
  return result;
}
