import { API_BASE_URL } from '../api/client';

export function buildShareMessage(postId: string, caption: string | null | undefined, brandName: string): string {
  const link = `${API_BASE_URL.replace(/\/+$/, '')}/p/${postId}`;
  const text = caption && caption.trim() ? caption.trim() : `Check out this post from ${brandName}`;
  return `${text}\n\n${link}`;
}
