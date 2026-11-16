import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { uploadFile } from './upload';
import { apiFetch, apiFetchForm, refreshAccessToken, API_BASE_URL, ApiError } from './client';

export type MessageSender = 'user' | 'admin';
export type MediaType = 'image' | 'voice' | 'pdf' | 'video';

export type Message = {
  id: string;
  user_id: string;
  admin_id: string | null;
  sender: MessageSender;
  content: string | null;
  media_url: string | null;
  media_type: MediaType | null;
  thumbnail_url?: string | null;
  media_urls?: string[];
  user_reaction?: string | null;
  admin_reaction?: string | null;
  created_at: string;
  read_at: string | null;
};

export type Paginated<T> = {
  items: T[];
  total: number;
};

export async function getMyThread(token: string, limit = 50, offset = 0): Promise<Paginated<Message>> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return apiFetch<Paginated<Message>>(`/messages?${params.toString()}`, { token });
}

// Admin use: view a specific fan's thread by their user_id.
export async function getThread(
  token: string,
  userId: string,
  limit = 50,
  offset = 0
): Promise<Paginated<Message>> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return apiFetch<Paginated<Message>>(`/messages/${userId}?${params.toString()}`, { token });
}

export type Attachment = {
  uri: string;
  name: string;
  mimeType: string;
  thumbUri?: string | null;
};

async function sendTextOnly(token: string, content: string, userId?: string): Promise<Message> {
  const formData = new FormData();
  formData.append('content', content);
  if (userId) formData.append('user_id', userId);
  return apiFetchForm<Message>('/messages', { formData, token });
}

async function uploadVideoThumbnail(token: string, messageId: string, thumbUri: string): Promise<Message> {
  let localUri = thumbUri;
  if (Platform.OS !== 'web') {
    const blob = await (await fetch(thumbUri)).blob();
    const dataUrl: string = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    localUri = `${FileSystem.cacheDirectory}msg-thumb-${Date.now()}.jpg`;
    await FileSystem.writeAsStringAsync(localUri, dataUrl.split(',')[1], {
      encoding: FileSystem.EncodingType.Base64,
    });
  }
  const doUpload = (accessToken: string) =>
    uploadFile(`${API_BASE_URL}/messages/${messageId}/thumbnail`, localUri, {
      httpMethod: 'POST',
      fieldName: 'file',
      mimeType: 'image/jpeg',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  let result = await doUpload(token);
  if (result.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      result = await doUpload(newToken);
    }
  }
  if (result.status < 200 || result.status >= 300) {
    throw new ApiError('Could not upload preview.', result.status);
  }
  return JSON.parse(result.body) as Message;
}

async function sendWithAttachment(
  token: string,
  content: string | null,
  attachment: Attachment,
  userId?: string
): Promise<Message> {
  const parameters: Record<string, string> = {};
  if (content) parameters.content = content;
  if (userId) parameters.user_id = userId;

  const doUpload = (accessToken: string) =>
    uploadFile(`${API_BASE_URL}/messages`, attachment.uri, {
      httpMethod: 'POST',
      fieldName: 'file',
      mimeType: attachment.mimeType,
      fileName: attachment.name,
      parameters,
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
        : 'Could not upload attachment.';
    throw new ApiError(message, result.status);
  }
  const sent = data as Message;
  if (attachment.thumbUri && sent.media_type === 'video') {
    try {
      return await uploadVideoThumbnail(token, sent.id, attachment.thumbUri);
    } catch {
      return sent;
    }
  }
  return sent;
}

// userId is only needed when sending as admin (targets a specific fan's thread).
export async function sendMessage(
  token: string,
  content: string | null,
  attachment?: Attachment,
  userId?: string
): Promise<Message> {
  if (!attachment) {
    return sendTextOnly(token, content ?? '', userId);
  }
  return sendWithAttachment(token, content, attachment, userId);
}

export async function deleteMessage(token: string, messageId: string): Promise<void> {
  await apiFetch<void>(`/messages/${messageId}`, { method: 'DELETE', token });
}

export async function clearChat(token: string, userId?: string): Promise<void> {
  const formData = new FormData();
  formData.append('client', 'app');
  if (userId) formData.append('user_id', userId);
  await apiFetchForm<{ cleared: boolean }>('/messages/clear', { formData, token });
}

export async function reactToMessage(token: string, messageId: string, emoji: string): Promise<Message> {
  const formData = new FormData();
  formData.append('emoji', emoji);
  return apiFetchForm<Message>(`/messages/${messageId}/reaction`, { formData, token });
}


async function uploadMessageImage(token: string, messageId: string, photo: Attachment): Promise<void> {
  const doUpload = (accessToken: string) =>
    uploadFile(`${API_BASE_URL}/messages/${messageId}/images`, photo.uri, {
      httpMethod: 'POST',
      fieldName: 'file',
      mimeType: photo.mimeType,
      fileName: photo.name,
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  let result = await doUpload(token);
  if (result.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      result = await doUpload(newToken);
    }
  }
  if (result.status < 200 || result.status >= 300) {
    throw new ApiError('Could not upload photo.', result.status);
  }
}

export async function sendMessageWithPhotos(
  token: string,
  content: string | null,
  photos: Attachment[],
  userId?: string
): Promise<{ message: Message; total: number; sent: number; failed: number }> {
  const message = await sendMessage(token, content, photos[0], userId);
  let failed = 0;
  for (let i = 1; i < photos.length; i++) {
    try {
      await uploadMessageImage(token, message.id, photos[i]);
    } catch {
      failed += 1;
    }
  }
  return { message, total: photos.length, sent: photos.length - failed, failed };
}


export function sameThread(a: Message[], b: Message[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.content !== y.content ||
      x.user_reaction !== y.user_reaction ||
      x.admin_reaction !== y.admin_reaction ||
      x.read_at !== y.read_at ||
      (x.media_urls?.length ?? 0) !== (y.media_urls?.length ?? 0)
    ) {
      return false;
    }
  }
  return true;
}
