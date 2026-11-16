import AuthStack from './AuthStack';
import MainDrawer from './MainDrawer';
import AdminDrawer from './AdminDrawer';
import LoadingView from '../components/LoadingView';
import ErrorState from '../components/ErrorState';
import { useAuth } from '../context/AuthContext';
import { Platform } from 'react-native';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';

export default function RootNavigator() {
  const { token, role, isLoading, startupError, retryStartup } = useAuth();

  const isPrivacyPage =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.location.pathname.replace(/\/+$/, '') === '/privacy';
  if (isPrivacyPage) return <PrivacyPolicyScreen standalone />;

  if (isLoading) return <LoadingView />;

  if (token && startupError) {
    return <ErrorState title="Can't open the app yet" message={startupError} onRetry={retryStartup} />;
  }

  if (!token) return <AuthStack />;
  return role === 'admin' ? <AdminDrawer /> : <MainDrawer />;
}
