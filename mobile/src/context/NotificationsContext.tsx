import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { usePolling } from '../utils/usePolling';
import { getUnreadNotificationCount } from '../api/notifications';

type NotificationsValue = {
  unread: number;
  setUnread: (count: number) => void;
  refreshUnread: () => Promise<void>;
};

const NotificationsContext = createContext<NotificationsValue>({
  unread: 0,
  setUnread: () => {},
  refreshUnread: async () => {},
});

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [unread, setUnread] = useState(0);

  const refreshUnread = useCallback(async () => {
    if (!token) return;
    try {
      setUnread(await getUnreadNotificationCount(token));
    } catch {
      return;
    }
  }, [token]);

  useEffect(() => {
    refreshUnread();
  }, [refreshUnread]);

  usePolling(refreshUnread, 30000, !!token);

  const value = useMemo(() => ({ unread, setUnread, refreshUnread }), [unread, refreshUnread]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  return useContext(NotificationsContext);
}
