import * as FileSystem from 'expo-file-system/legacy';
import { apiFetch, apiFetchForm, refreshAccessToken, API_BASE_URL, ApiError } from './client';

export type MessageSender = 'user' | 'admin';
export type MediaType = 'image' | 'voice' | 'pdf';

export type Message = {
  id: string;
  user_id: string;
  admin_id: string | null;
  sender: MessageSender;
  content: string | null;
  media_url: string | null;
  media_type: MediaType | null;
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

export type Attachment = {
  uri: string;
  name: string;
  mimeType: string;
};

async function sendTextOnly(token: string, content: string): Promise<Message> {
  const formData = new FormData();
  formData.append('content', content);
  return apiFetchForm<Message>('/messages', { formData, token });
}

async function sendWithAttachment(
  token: string,
  content: string | null,
  attachment: Attachment
): Promise<Message> {
  const doUpload = (accessToken: string) =>
    FileSystem.uploadAsync(`${API_BASE_URL}/messages`, attachment.uri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: attachment.mimeType,
      parameters: content ? { content } : {},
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

  return data as Message;
}

export async function sendMessage(
  token: string,
  content: string | null,
  attachment?: Attachment
): Promise<Message> {
  if (!attachment) {
    return sendTextOnly(token, content ?? '');
  }
  return sendWithAttachment(token, content, attachment);
}
