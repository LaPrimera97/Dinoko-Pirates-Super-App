import * as FileSystem from 'expo-file-system/legacy';
import { apiFetch, refreshAccessToken, API_BASE_URL, ApiError } from './client';

export type UserProfile = {
  id: string;
  username: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
};

export type AvatarImage = {
  uri: string;
  name: string;
  mimeType: string;
};

export async function getMyProfile(token: string): Promise<UserProfile> {
  return apiFetch<UserProfile>('/users/me', { token });
}

export async function registerPushToken(pushToken: string, token: string): Promise<void> {
  await apiFetch<void>('/users/me/push-token', {
    method: 'POST',
    body: { token: pushToken },
    token,
  });
}

export async function deleteMyAccount(token: string): Promise<void> {
  await apiFetch<void>('/users/me', { method: 'DELETE', token });
}

export async function uploadMyAvatar(token: string, image: AvatarImage): Promise<string> {
  const doUpload = (accessToken: string) =>
    FileSystem.uploadAsync(`${API_BASE_URL}/users/me/avatar`, image.uri, {
      httpMethod: 'PUT',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: image.mimeType,
      headers: { Authorization: `Bearer ${accessToken}` },
    });

  let result = await doUpload(token);
  if (result.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      result = await doUpload(newToken);
    }
  }

  let data: any = null;
  try {
    data = result.body ? JSON.parse(result.body) : null;
  } catch {
    data = null;
  }

  if (result.status < 200 || result.status >= 300) {
    const message =
      typeof data?.detail === 'string'
        ? data.detail
        : result.status === 413
        ? 'That photo is too large to upload.'
        : result.status === 429
        ? 'Too many attempts. Please wait a moment and try again.'
        : 'Could not update your photo. Please try again.';
    throw new ApiError(message, result.status);
  }

  if (!data?.avatar_url) {
    throw new ApiError('Unexpected response from the server. Please try again.', result.status);
  }
  return data.avatar_url as string;
}

export async function removeMyAvatar(token: string): Promise<void> {
  await apiFetch<void>('/users/me/avatar', { method: 'DELETE', token });
}
