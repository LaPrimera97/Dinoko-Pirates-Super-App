import { AppState, Platform } from 'react-native';
import { apiFetch } from '../api/client';
import type { Role } from '../context/AuthContext';

type AnalyticsEventPayload = {
  name: string;
  screen?: string;
  target_id?: string;
  value?: number;
  session_id: string;
  platform: string;
};

type TrackExtra = { screen?: string; target_id?: string; value?: number };

const FLUSH_INTERVAL_MS = 15000;
const FLUSH_AT = 20;
const BATCH_SIZE = 50;
const MAX_QUEUE = 200;
const SESSION_GAP_MS = 30 * 60 * 1000;

function newSessionId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

let queue: AnalyticsEventPayload[] = [];
let accessToken: string | null = null;
let enabled = false;
let flushing = false;
let timer: ReturnType<typeof setInterval> | null = null;
let appStateHooked = false;
let sessionId = newSessionId();
let lastActivity = Date.now();
let currentScreen: string | null = null;

function push(name: string, extra: TrackExtra = {}) {
  queue.push({ name, ...extra, session_id: sessionId, platform: Platform.OS });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
}

export async function flushAnalytics(): Promise<void> {
  const token = accessToken;
  if (!enabled || !token || flushing || queue.length === 0) return;
  const batch = queue.splice(0, BATCH_SIZE);
  flushing = true;
  try {
    await apiFetch('/analytics/events', { method: 'POST', body: { events: batch }, token });
  } catch {
    queue = [...batch, ...queue].slice(-MAX_QUEUE);
  } finally {
    flushing = false;
  }
}

export function track(name: string, extra: TrackExtra = {}) {
  if (!enabled) return;
  const now = Date.now();
  if (now - lastActivity > SESSION_GAP_MS) {
    sessionId = newSessionId();
    push('app_open');
  }
  lastActivity = now;
  push(name, extra);
  if (queue.length >= FLUSH_AT) void flushAnalytics();
}

export function trackScreen(name?: string) {
  if (!name || name === currentScreen) return;
  currentScreen = name;
  track('screen_view', { screen: name });
}

export function setAnalyticsUser(token: string | null, role: Role) {
  accessToken = token;
  const shouldEnable = !!token && role === 'user';
  if (shouldEnable && !enabled) {
    enabled = true;
    sessionId = newSessionId();
    lastActivity = Date.now();
    if (!appStateHooked) {
      appStateHooked = true;
      AppState.addEventListener('change', (state) => {
        if (state !== 'active') void flushAnalytics();
      });
    }
    timer = setInterval(() => {
      void flushAnalytics();
    }, FLUSH_INTERVAL_MS);
    push('app_open');
    if (currentScreen) push('screen_view', { screen: currentScreen });
  } else if (!shouldEnable && enabled) {
    enabled = false;
    queue = [];
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }
}
