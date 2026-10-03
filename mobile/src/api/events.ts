import { apiFetch } from './client';

export type EventItem = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_on: string;
  ends_on: string | null;
};

export type EventInput = {
  title: string;
  description: string | null;
  location: string | null;
  starts_on: string;
  ends_on: string | null;
};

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
