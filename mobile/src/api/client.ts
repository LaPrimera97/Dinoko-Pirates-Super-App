export const API_BASE_URL = 'https://web-production-020c85.up.railway.app';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type FetchOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
};

// Registered by AuthContext on mount so this module can silently refresh an
// expired access token without importing AuthContext directly (circular).
let refreshTokenValue: string | null = null;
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

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshTokenValue) return null;
  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshTokenValue }),
    });
    if (!response.ok) throw new Error('refresh failed');
    const data = await response.json();
    refreshTokenValue = data.refresh_token;
    onTokensRefreshed?.(data.access_token, data.refresh_token);
    return data.access_token as string;
  } catch {
    onRefreshFailed?.();
    return null;
  }
}

export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;

  const doFetch = async (accessToken?: string | null) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    return { response, data };
  };

  let { response, data } = await doFetch(token);

  // A 401 on an authenticated call most likely means the access token
  // expired -- try exactly one silent refresh-and-retry before giving up.
  if (!response.ok && response.status === 401 && token) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      ({ response, data } = await doFetch(newAccessToken));
    }
  }

  if (!response.ok) {
    const message =
      typeof data?.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
        ? data.detail.map((d: any) => d.msg).join(', ')
        : 'Something went wrong. Please try again.';
    throw new ApiError(message, response.status);
  }

  return data as T;
}
