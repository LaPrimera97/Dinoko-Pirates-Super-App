import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { ApiError, fetchWithTimeout } from './client';

export type UploadOptions = {
  httpMethod?: 'POST' | 'PUT' | 'PATCH';
  uploadType?: unknown;
  fieldName?: string;
  mimeType?: string;
  parameters?: Record<string, string>;
  headers?: Record<string, string>;
  fileName?: string;
};

export type UploadResult = { status: number; body: string };

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'audio/webm': 'webm',
  'application/pdf': 'pdf',
};

export async function uploadFile(
  url: string,
  fileUri: string,
  options: UploadOptions = {}
): Promise<UploadResult> {
  if (Platform.OS !== 'web') {
    const result = await FileSystem.uploadAsync(url, fileUri, {
      ...options,
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    } as any);
    return { status: result.status, body: result.body };
  }

  let blob: Blob;
  try {
    const source = await fetch(fileUri);
    blob = await source.blob();
  } catch {
    throw new ApiError('Could not read the selected file.', 0);
  }

  const mime = options.mimeType || blob.type || 'application/octet-stream';
  const extension = EXTENSIONS[mime] ?? (mime.split('/')[1] || 'bin');
  const name = options.fileName || `upload-${Date.now()}.${extension}`;
  const typed: any = blob.type === mime ? blob : new (Blob as any)([blob], { type: mime });

  const form = new FormData();
  Object.entries(options.parameters ?? {}).forEach(([key, value]) => form.append(key, value));
  (form as any).append(options.fieldName ?? 'file', typed, name);

  const response = await fetchWithTimeout(
    url,
    {
      method: options.httpMethod ?? 'POST',
      headers: options.headers,
      body: form as any,
    },
    120000
  );
  return { status: response.status, body: await response.text() };
}
