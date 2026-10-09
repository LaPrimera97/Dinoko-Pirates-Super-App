import AuthStack from './AuthStack';
import MainDrawer from './MainDrawer';
import AdminDrawer from './AdminDrawer';
import LoadingView from '../components/LoadingView';
import ErrorState from '../components/ErrorState';
import { useAuth } from '../context/AuthContext';

export default function RootNavigator() {
  const { token, role, isLoading, startupError, retryStartup } = useAuth();

  if (isLoading) return <LoadingView />;

  if (token && startupError) {
    return <ErrorState title="Can't open the app yet" message={startupError} onRetry={retryStartup} />;
  }

  if (!token) return <AuthStack />;
  return role === 'admin' ? <AdminDrawer /> : <MainDrawer />;
}
