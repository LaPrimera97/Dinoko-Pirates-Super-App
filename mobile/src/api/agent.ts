import { apiFetch } from './client';
import type { EventInput, EventItem } from './events';

export type EventDraft = {
  event: EventInput;
  announcement: string;
};

export async function draftEvent(token: string, request: string): Promise<EventDraft> {
  return apiFetch<EventDraft>('/admin/agent/event-draft', { method: 'POST', token, body: { request } });
}

export async function confirmEventDraft(token: string, draft: EventDraft): Promise<EventItem> {
  return apiFetch<EventItem>('/admin/agent/event-confirm', { method: 'POST', token, body: draft });
}
