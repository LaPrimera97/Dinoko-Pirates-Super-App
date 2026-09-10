import { createDrawerNavigator } from '@react-navigation/drawer';
import HomeStack from './HomeStack';
import SettingsScreen from '../screens/SettingsScreen';
import EventsScreen from '../screens/EventsScreen';
import ProfileScreen from '../screens/ProfileScreen';
export type MainDrawerParamList = {
  Home: undefined;
  Profile: undefined;
  Settings: undefined;
  Events: undefined;
};
const Drawer = createDrawerNavigator<MainDrawerParamList>();
export default function MainDrawer() {
  return (
    <Drawer.Navigator screenOptions={{ headerShown: false }}>
      <Drawer.Screen name="Home" component={HomeStack} />
      <Drawer.Screen name="Profile" component={ProfileScreen} options={{ headerShown: true }} />
      <Drawer.Screen name="Settings" component={SettingsScreen} options={{ headerShown: true }} />
      <Drawer.Screen name="Events" component={EventsScreen} options={{ headerShown: true }} />
    </Drawer.Navigator>
  );
}
