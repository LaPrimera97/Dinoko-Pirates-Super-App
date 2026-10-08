import { useCallback, useEffect, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '../screens/HomeScreen';
import EventsScreen from '../screens/EventsScreen';
import ProfileTabScreen from '../screens/ProfileTabScreen';
import ProfileTabIcon from '../components/ProfileTabIcon';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';
import { getStatuses } from '../api/statuses';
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

export default function MainTabs() {
  const { token } = useAuth();
  const { brand } = useBrand();
  const [hasStatus, setHasStatus] = useState(false);

  const refreshRing = useCallback(async () => {
    try {
      const data = await getStatuses(token);
      setHasStatus(data.length > 0);
    } catch {
      return;
    }
  }, [token]);

  useEffect(() => {
    refreshRing();
  }, [refreshRing]);

  return (
    <Tab.Navigator
      screenListeners={{ state: () => { refreshRing(); } }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarIcon: ({ focused, color }) => {
          if (route.name === 'Profile') {
            return (
              <ProfileTabIcon
                focused={focused}
                color={color}
                hasStatus={hasStatus}
                photoUrl={brand?.photo_url}
              />
            );
          }
          const icon = ICONS[route.name];
          return <Ionicons name={focused ? icon.on : icon.off} size={26} color={color} />;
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
