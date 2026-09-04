import { createDrawerNavigator } from '@react-navigation/drawer';
import HomeStack from './HomeStack';
import SettingsScreen from '../screens/SettingsScreen';
import ServicesScreen from '../screens/ServicesScreen';
import ProfileScreen from '../screens/ProfileScreen';

export type MainDrawerParamList = {
  Home: undefined;
  Profile: undefined;
  Settings: undefined;
  Services: undefined;
};

const Drawer = createDrawerNavigator<MainDrawerParamList>();

export default function MainDrawer() {
  return (
    <Drawer.Navigator screenOptions={{ headerShown: false }}>
      <Drawer.Screen name="Home" component={HomeStack} />
      <Drawer.Screen name="Profile" component={ProfileScreen} options={{ headerShown: true }} />
      <Drawer.Screen name="Settings" component={SettingsScreen} options={{ headerShown: true }} />
      <Drawer.Screen name="Services" component={ServicesScreen} options={{ headerShown: true }} />
    </Drawer.Navigator>
  );
}
