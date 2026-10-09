import { fetchWithTimeout } from './client';
import * as FileSystem from 'expo-file-system/legacy';
import { apiFetch, refreshAccessToken, API_BASE_URL, ApiError } from './client';

export type Brand = {
  display_name: string | null;
  bio: string | null;
  photo_url: string | null;
  ground_name: string | null;
  ground_address: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  verified: boolean;
};

export type BrandImage = { uri: string; name: string; mimeType: string };

type RawResult = { status: number; body: string };

export type BrandFields = {
  displayName: string;
  bio: string;
  groundName: string;
  groundAddress: string;
  contactPhone: string;
  contactEmail: string;
  image?: BrandImage | null;
};

export async function getBrand(): Promise<Brand> {
  return apiFetch<Brand>('/brand');
}

function errorMessage(data: any) {
  return typeof data?.detail === 'string'
    ? data.detail
    : Array.isArray(data?.detail)
    ? data.detail.map((d: any) => d.msg).join(', ')
    : 'Could not save the brand profile.';
}

function textFields(fields: BrandFields): Record<string, string> {
  return {
    display_name: fields.displayName,
    bio: fields.bio,
    ground_name: fields.groundName,
    ground_address: fields.groundAddress,
    contact_phone: fields.contactPhone,
    contact_email: fields.contactEmail,
  };
}

function encodeForm(values: Record<string, string>) {
  return Object.entries(values)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
}

async function sendText(accessToken: string, fields: BrandFields): Promise<RawResult> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/admin/brand`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: encodeForm(textFields(fields)),
  });
  return { status: response.status, body: await response.text() };
}

export async function updateBrand(token: string, fields: BrandFields): Promise<Brand> {
  const doRequest = (accessToken: string): Promise<RawResult> => {
    if (fields.image) {
      return FileSystem.uploadAsync(`${API_BASE_URL}/admin/brand`, fields.image.uri, {
        httpMethod: 'PATCH',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: 'file',
        mimeType: fields.image.mimeType,
        parameters: textFields(fields),
        headers: { Authorization: `Bearer ${accessToken}` },
      });
    }
    return sendText(accessToken, fields);
  };

  let result = await doRequest(token);
  if (result.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      result = await doRequest(newToken);
    }
  }

  let data: any = null;
  try {
    data = result.body ? JSON.parse(result.body) : null;
  } catch {
    data = null;
  }
  if (result.status < 200 || result.status >= 300) {
    throw new ApiError(errorMessage(data), result.status);
  }
  return data as Brand;
}
