import { createDrawerNavigator } from '@react-navigation/drawer';
import HomeStack from './HomeStack';
import AdminCreateScreen from '../screens/AdminCreateScreen';
import AdminMessagesStack from './AdminMessagesStack';
import AdminReportsScreen from '../screens/AdminReportsScreen';
import SettingsScreen from '../screens/SettingsScreen';

export type AdminDrawerParamList = {
  Feed: undefined;
  Create: undefined;
  Messages: undefined;
  Reports: undefined;
  Settings: undefined;
};

const Drawer = createDrawerNavigator<AdminDrawerParamList>();

export default function AdminDrawer() {
  return (
    <Drawer.Navigator screenOptions={{ headerShown: true }}>
      <Drawer.Screen name="Feed" component={HomeStack} options={{ headerShown: false }} />
      <Drawer.Screen name="Create" component={AdminCreateScreen} options={{ title: 'Post / Status' }} />
      <Drawer.Screen name="Messages" component={AdminMessagesStack} options={{ headerShown: false }} />
      <Drawer.Screen name="Reports" component={AdminReportsScreen} options={{ title: 'Reports' }} />
      <Drawer.Screen name="Settings" component={SettingsScreen} />
    </Drawer.Navigator>
  );
}
