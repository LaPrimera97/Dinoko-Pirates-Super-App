export const API_BASE_URL = 'https://dinoko-pirates-super-app.onrender.com';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const MSG_OFFLINE = "Can't reach the server. Check your connection and try again.";
const MSG_SLOW = 'The server is taking too long to respond. Please try again in a moment.';
const MSG_WAKING = 'The server is waking up. Give it a few seconds and try again.';
const MSG_SERVER = 'Something went wrong on our side. Please try again.';
const MSG_GENERIC = 'Something went wrong. Please try again.';

const JSON_TIMEOUT_MS = 45000;
const UPLOAD_TIMEOUT_MS = 120000;
const REFRESH_TIMEOUT_MS = 20000;

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = JSON_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw new ApiError(MSG_SLOW, 0);
    throw new ApiError(MSG_OFFLINE, 0);
  } finally {
    clearTimeout(timer);
  }
}

function statusMessage(status: number): string {
  if (status === 502 || status === 503 || status === 504) return MSG_WAKING;
  if (status >= 500) return MSG_SERVER;
  if (status === 413) return 'That file is too large to upload.';
  if (status === 429) return 'Too many attempts. Please wait a moment and try again.';
  return MSG_GENERIC;
}

let refreshTokenValue: string | null = null;
let refreshUnreachable = false;
let onTokensRefreshed: ((accessToken: string, refreshToken: string) => void) | null = null;
let onRefreshFailed: (() => void) | null = null;

export function registerAuthHandlers(handlers: {
  onTokensRefreshed: (accessToken: string, refreshToken: string) => void;
  onRefreshFailed: () => void;
}) {
  onTokensRefreshed = handlers.onTokensRefreshed;
  onRefreshFailed = handlers.onRefreshFailed;
}

export function setRefreshToken(token: string | null) {
  refreshTokenValue = token;
}

async function doRefresh(): Promise<string | null> {
  if (!refreshTokenValue) return null;
  refreshUnreachable = false;
  let response: Response;
  try {
    response = await fetchWithTimeout(
      `${API_BASE_URL}/auth/refresh`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshTokenValue }),
      },
      REFRESH_TIMEOUT_MS
    );
  } catch {
    refreshUnreachable = true;
    return null;
  }
  if (!response.ok) {
    if (response.status >= 400 && response.status < 500 && response.status !== 429) {
      onRefreshFailed?.();
    } else {
      refreshUnreachable = true;
    }
    return null;
  }
  try {
    const data = await response.json();
    refreshTokenValue = data.refresh_token;
    onTokensRefreshed?.(data.access_token, data.refresh_token);
    return data.access_token as string;
  } catch {
    refreshUnreachable = true;
    return null;
  }
}

let refreshInFlight: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function performRequest<T>(
  path: string,
  method: string,
  body: BodyInit | undefined,
  buildHeaders: (accessToken?: string | null) => Record<string, string>,
  token: string | null | undefined,
  timeoutMs: number
): Promise<T> {
  const doFetch = async (accessToken?: string | null) => {
    const response = await fetchWithTimeout(
      `${API_BASE_URL}${path}`,
      { method, headers: buildHeaders(accessToken), body },
      timeoutMs
    );
    let text = '';
    try {
      text = await response.text();
    } catch {
      throw new ApiError(MSG_OFFLINE, 0);
    }
    let data: any = null;
    let parsed = true;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        parsed = false;
      }
    }
    if (response.ok && !parsed) {
      throw new ApiError('Unexpected response from the server. Please try again.', response.status);
    }
    return { response, data };
  };

  let { response, data } = await doFetch(token);

  if (!response.ok && response.status === 401 && token) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      ({ response, data } = await doFetch(newAccessToken));
    } else if (refreshUnreachable) {
      throw new ApiError(MSG_OFFLINE, 0);
    }
  }

  if (!response.ok) {
    const message =
      typeof data?.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
        ? data.detail.map((d: any) => d.msg).join(', ')
        : statusMessage(response.status);
    throw new ApiError(message, response.status);
  }

  return data as T;
}

type FetchOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
};

export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;
  return performRequest<T>(
    path,
    method,
    body ? JSON.stringify(body) : undefined,
    (accessToken) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      return headers;
    },
    token,
    JSON_TIMEOUT_MS
  );
}

type FormFetchOptions = {
  method?: 'POST' | 'PATCH';
  formData: FormData;
  token?: string | null;
};

export async function apiFetchForm<T>(path: string, options: FormFetchOptions): Promise<T> {
  const { method = 'POST', formData, token } = options;
  return performRequest<T>(
    path,
    method,
    formData,
    (accessToken) => {
      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      return headers;
    },
    token,
    UPLOAD_TIMEOUT_MS
  );
}
