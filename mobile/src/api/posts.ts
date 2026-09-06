import { apiFetch } from './client';

export type Post = {
  id: string;
  admin_id: string;
  caption: string | null;
  media_url: string | null;
  like_count: number;
  comment_count: number;
};

export type Paginated<T> = {
  items: T[];
  total: number;
};

export type FeedSort = 'recent' | 'top';

export async function getPosts(
  sort: FeedSort = 'recent',
  search?: string
): Promise<Paginated<Post>> {
  const params = new URLSearchParams({ sort });
  if (search) params.set('search', search);
  return apiFetch<Paginated<Post>>(`/posts?${params.toString()}`);
}

export async function getPost(postId: string): Promise<Post> {
  return apiFetch<Post>(`/posts/${postId}`);
}

export async function toggleLike(
  postId: string,
  token: string
): Promise<{ liked: boolean; like_count: number }> {
  return apiFetch(`/posts/${postId}/like`, { method: 'POST', token });
}
