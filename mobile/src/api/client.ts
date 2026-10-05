export const API_BASE_URL = 'https://dinoko-pirates-super-app.onrender.com';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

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

export async function refreshAccessToken(): Promise<string | null> {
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

async function performRequest<T>(
  path: string,
  method: string,
  body: BodyInit | undefined,
  buildHeaders: (accessToken?: string | null) => Record<string, string>,
  token?: string | null
): Promise<T> {
  const doFetch = async (accessToken?: string | null) => {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: buildHeaders(accessToken),
      body,
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    return { response, data };
  };

  let { response, data } = await doFetch(token);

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
    token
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
    token
  );
}
