import AuthStack from './AuthStack';
import MainDrawer from './MainDrawer';
import AdminDrawer from './AdminDrawer';
import LoadingView from '../components/LoadingView';
import { useAuth } from '../context/AuthContext';

export default function RootNavigator() {
  const { token, role, isLoading } = useAuth();

  if (isLoading) return <LoadingView />;

  if (!token) return <AuthStack />;
  return role === 'admin' ? <AdminDrawer /> : <MainDrawer />;
}
