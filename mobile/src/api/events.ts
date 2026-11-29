import { apiFetch, refreshAccessToken, API_BASE_URL, ApiError } from './client';
import { uploadFile } from './upload';

export type EventItem = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_on: string;
  ends_on: string | null;
  poster_url: string | null;
};

export type EventInput = {
  title: string;
  description: string | null;
  location: string | null;
  starts_on: string;
  ends_on: string | null;
};

export type EventPosterFile = { uri: string; name: string; mimeType: string };

export async function getEvents(includePast = false): Promise<EventItem[]> {
  return apiFetch<EventItem[]>(includePast ? '/events?include_past=true' : '/events');
}

export async function createEvent(token: string, input: EventInput): Promise<EventItem> {
  return apiFetch<EventItem>('/admin/events', { method: 'POST', token, body: input });
}

export async function updateEvent(token: string, id: string, input: EventInput): Promise<EventItem> {
  return apiFetch<EventItem>(`/admin/events/${id}`, { method: 'PATCH', token, body: input });
}

export async function deleteEvent(token: string, id: string): Promise<void> {
  await apiFetch<void>(`/admin/events/${id}`, { method: 'DELETE', token });
}

export async function uploadEventPoster(
  token: string,
  id: string,
  poster: EventPosterFile
): Promise<EventItem> {
  const doUpload = (accessToken: string) =>
    uploadFile(`${API_BASE_URL}/admin/events/${id}/poster`, poster.uri, {
      httpMethod: 'PUT',
      fieldName: 'file',
      mimeType: poster.mimeType,
      fileName: poster.name,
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
        ? 'That poster is too large to upload.'
        : result.status === 429
        ? 'Too many attempts. Please wait a moment and try again.'
        : 'Could not upload the poster. Please try again.';
    throw new ApiError(message, result.status);
  }

  if (!data?.id) {
    throw new ApiError('Unexpected response from the server. Please try again.', result.status);
  }
  return data as EventItem;
}

export async function removeEventPoster(token: string, id: string): Promise<EventItem> {
  return apiFetch<EventItem>(`/admin/events/${id}/poster`, { method: 'DELETE', token });
}
