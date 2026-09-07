import { View, ActivityIndicator } from 'react-native';
import AuthStack from './AuthStack';
import MainDrawer from './MainDrawer';
import AdminDrawer from './AdminDrawer';
import { useAuth } from '../context/AuthContext';

export default function RootNavigator() {
  const { token, role, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!token) return <AuthStack />;
  return role === 'admin' ? <AdminDrawer /> : <MainDrawer />;
}
