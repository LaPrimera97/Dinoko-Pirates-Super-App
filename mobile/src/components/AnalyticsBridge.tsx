import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { setAnalyticsUser } from '../utils/analytics';

export default function AnalyticsBridge() {
  const { token, role } = useAuth();
  useEffect(() => {
    setAnalyticsUser(token, role);
  }, [token, role]);
  return null;
}
