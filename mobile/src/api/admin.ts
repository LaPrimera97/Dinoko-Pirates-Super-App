import * as FileSystem from 'expo-file-system/legacy';
import { apiFetch, refreshAccessToken, API_BASE_URL, ApiError } from './client';

export type AdminMe = {
  id: string;
  username: string;
};

export type Thread = {
  user_id: string;
  username: string;
  avatar_url?: string | null;
  last_message: string | null;
  last_media_type: string | null;
  last_sender: string;
  last_at: string;
};

export async function getAdminMe(token: string): Promise<AdminMe | null> {
  try {
    return await apiFetch<AdminMe>('/admin/me', { token });
  } catch {
    return null;
  }
}

export async function getThreads(token: string): Promise<Thread[]> {
  return apiFetch<Thread[]>('/admin/threads', { token });
}

type MediaAsset = {
  uri: string;
  name: string;
  mimeType: string;
};

async function uploadMedia(
  path: string,
  token: string,
  caption: string | null,
  media: MediaAsset,
  extra: Record<string, string> = {}
) {
  const doUpload = (accessToken: string) =>
    FileSystem.uploadAsync(`${API_BASE_URL}${path}`, media.uri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: media.mimeType,
      parameters: { ...(caption ? { caption } : {}), ...extra },
      headers: { Authorization: `Bearer ${accessToken}` },
    });

  let result = await doUpload(token);
  if (result.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      result = await doUpload(newToken);
    }
  }

  const data = result.body ? JSON.parse(result.body) : null;
  if (result.status < 200 || result.status >= 300) {
    const message =
      typeof data?.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
        ? data.detail.map((d: any) => d.msg).join(', ')
        : 'Could not upload.';
    throw new ApiError(message, result.status);
  }
  return data;
}

export async function createPost(
  token: string,
  caption: string | null,
  media: MediaAsset,
  isReel = false
) {
  return uploadMedia('/posts', token, caption, media, isReel ? { is_reel: 'true' } : {});
}

export async function createStatus(token: string, caption: string | null, media: MediaAsset) {
  return uploadMedia('/statuses', token, caption, media);
}

export async function uploadPostThumbnail(token: string, postId: string, media: MediaAsset) {
  return uploadMedia(`/posts/${postId}/thumbnail`, token, null, media);
}

export async function deletePost(token: string, postId: string): Promise<void> {
  await apiFetch<void>(`/posts/${postId}`, { method: 'DELETE', token });
}

export async function deleteStatus(token: string, statusId: string): Promise<void> {
  await apiFetch<void>(`/statuses/${statusId}`, { method: 'DELETE', token });
}

export async function uploadPostImage(token: string, postId: string, media: MediaAsset) {
  return uploadMedia(`/posts/${postId}/images`, token, null, media);
}

export type UserHit = {
  user_id: string;
  username: string;
  avatar_url?: string | null;
};

export async function searchUsers(token: string, q: string): Promise<UserHit[]> {
  return apiFetch<UserHit[]>(`/admin/users/search?q=${encodeURIComponent(q)}`, { token });
}
