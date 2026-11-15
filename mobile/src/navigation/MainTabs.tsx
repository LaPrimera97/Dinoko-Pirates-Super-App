import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Icon as Ionicons } from '../ui/Icon';
import AnimatedTabIcon from '../components/AnimatedTabIcon';
import * as Haptics from 'expo-haptics';
import HomeScreen from '../screens/HomeScreen';
import EventsScreen from '../screens/EventsScreen';
import ProfileTabScreen from '../screens/ProfileTabScreen';
import ProfileTabIcon from '../components/ProfileTabIcon';
import { MyProfileProvider, useMyProfile } from '../context/MyProfileContext';
import { darkHeader } from './headerStyle';
import { colors } from '../theme';

export type MainTabsParamList = {
  Feed: { filter: string };
  Reels: { filter: string };
  Top: { filter: string };
  Events: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabsParamList>();

const ICONS: Record<string, { on: keyof typeof Ionicons.glyphMap; off: keyof typeof Ionicons.glyphMap }> = {
  Feed: { on: 'home', off: 'home-outline' },
  Reels: { on: 'film', off: 'film-outline' },
  Top: { on: 'flame', off: 'flame-outline' },
  Events: { on: 'calendar', off: 'calendar-outline' },
  Profile: { on: 'person', off: 'person-outline' },
};

function MainTabsInner() {
  const { avatarUrl } = useMyProfile();

  return (
    <Tab.Navigator
      screenListeners={{
        tabPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
      }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarIcon: ({ focused, color }) => {
          if (route.name === 'Profile') {
            return <ProfileTabIcon focused={focused} color={color} photoUrl={avatarUrl} />;
          }
          const icon = ICONS[route.name];
          return <AnimatedTabIcon on={icon.on} off={icon.off} focused={focused} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Feed" component={HomeScreen} initialParams={{ filter: 'Feed' }} />
      <Tab.Screen name="Reels" component={HomeScreen} initialParams={{ filter: 'Reels' }} />
      <Tab.Screen name="Top" component={HomeScreen} initialParams={{ filter: 'Top' }} />
      <Tab.Screen name="Events" component={EventsScreen} options={{ headerShown: true, title: 'Events', ...darkHeader }} />
      <Tab.Screen name="Profile" component={ProfileTabScreen} options={{ headerShown: true, title: 'Profile', ...darkHeader }} />
    </Tab.Navigator>
  );
}

export default function MainTabs() {
  return (
    <MyProfileProvider>
      <MainTabsInner />
    </MyProfileProvider>
  );
}
