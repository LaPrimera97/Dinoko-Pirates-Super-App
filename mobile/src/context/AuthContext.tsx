import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import * as SecureStore from '../utils/secureStorage';
import { ApiError, apiFetch, registerAuthHandlers, setRefreshToken } from '../api/client';
import { getAdminMe } from '../api/admin';
import { registerPushToken } from '../api/users';
import { registerForPushNotificationsAsync } from '../utils/notifications';
import { friendlyError } from '../utils/friendlyError';

const TOKEN_KEY = 'dinoko_access_token';
const REFRESH_TOKEN_KEY = 'dinoko_refresh_token';

export type Role = 'admin' | 'user' | null;

type AuthContextType = {
  token: string | null;
  role: Role;
  isLoading: boolean;
  startupError: string | null;
  retryStartup: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<Role>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [startupError, setStartupError] = useState<string | null>(null);

  const resolveRole = async (accessToken: string) => {
    const admin = await getAdminMe(accessToken);
    const resolvedRole: Role = admin ? 'admin' : 'user';
    setRole(resolvedRole);

    if (resolvedRole === 'user') {
      try {
        const pushToken = await registerForPushNotificationsAsync();
        if (pushToken) {
          registerPushToken(pushToken, accessToken).catch(() => {
            // Non-critical -- the app still works without push notifications.
          });
        }
      } catch {
        return;
      }
    }
  };

  const persistTokens = async (accessToken: string, refreshToken: string) => {
    await SecureStore.setItemAsync(TOKEN_KEY, accessToken);
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
    setRefreshToken(refreshToken);
    setToken(accessToken);
    try {
      await resolveRole(accessToken);
    } catch (e) {
      setStartupError(friendlyError(e, "Couldn't finish signing you in."));
    }
  };

  const clearTokens = async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    setRefreshToken(null);
    setToken(null);
    setRole(null);
    setStartupError(null);
  };

  const restoreSession = async () => {
    setStartupError(null);
    setIsLoading(true);
    try {
      const storedAccess = await SecureStore.getItemAsync(TOKEN_KEY);
      const storedRefresh = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      if (storedRefresh) setRefreshToken(storedRefresh);
      if (storedAccess) {
        setToken(storedAccess);
        await resolveRole(storedAccess);
      }
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        await clearTokens();
      } else {
        setStartupError(friendlyError(e, "Couldn't reach the server."));
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Wire client.ts's silent-refresh mechanism to this context: a 401
    // caught mid-request either updates our stored tokens, or signs the
    // user out if the refresh token itself is no longer valid.
    registerAuthHandlers({
      onTokensRefreshed: (accessToken, refreshToken) => {
        SecureStore.setItemAsync(TOKEN_KEY, accessToken);
        SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
        setToken(accessToken);
      },
      onRefreshFailed: () => {
        clearTokens();
      },
    });

    restoreSession();
  }, []);

  const signIn = async (email: string, password: string) => {
    const data = await apiFetch<{ access_token: string; refresh_token: string }>(
      '/auth/login',
      { method: 'POST', body: { email, password } }
    );
    await persistTokens(data.access_token, data.refresh_token);
  };

  const signUp = async (email: string, password: string, username: string) => {
    await apiFetch('/auth/signup', {
      method: 'POST',
      body: { email, password, username },
    });
    // No auto-login here: Supabase email confirmation is required before
    // a fresh account can log in, so the caller sends the user back to
    // Login with a "check your email" message instead.
  };

  const signOut = async () => {
    await clearTokens();
  };

  return (
    <AuthContext.Provider
      value={{ token, role, isLoading, startupError, retryStartup: restoreSession, signIn, signUp, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
