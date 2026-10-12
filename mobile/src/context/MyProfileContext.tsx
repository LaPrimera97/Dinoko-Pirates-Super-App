import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { getMyProfile } from '../api/users';

type MyProfileContextType = {
  avatarUrl: string | null;
  setAvatarUrl: (url: string | null) => void;
};

const noop = () => {};

const MyProfileContext = createContext<MyProfileContextType>({
  avatarUrl: null,
  setAvatarUrl: noop,
});

export function MyProfileProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const profile = await getMyProfile(token);
        if (active) setAvatarUrl(profile.avatar_url ?? null);
      } catch {
        return;
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const value = useMemo(() => ({ avatarUrl, setAvatarUrl }), [avatarUrl]);

  return <MyProfileContext.Provider value={value}>{children}</MyProfileContext.Provider>;
}

export function useMyProfile() {
  return useContext(MyProfileContext);
}
