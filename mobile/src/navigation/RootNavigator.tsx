import { View, ActivityIndicator } from 'react-native';
import AuthStack from './AuthStack';
import MainDrawer from './MainDrawer';
import { useAuth } from '../context/AuthContext';

export default function RootNavigator() {
  const { token, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return token ? <MainDrawer /> : <AuthStack />;
}
