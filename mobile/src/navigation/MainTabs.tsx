import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Icon as Ionicons } from '../ui/Icon';
import AnimatedTabIcon from '../components/AnimatedTabIcon';
import * as Haptics from 'expo-haptics';
import HomeScreen from '../screens/HomeScreen';
import EventsScreen from '../screens/EventsScreen';
import MyManageScreen from '../screens/MyManageScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import { MyProfileProvider } from '../context/MyProfileContext';
import { NotificationsProvider, useNotifications } from '../context/NotificationsContext';
import { darkHeader } from './headerStyle';
import { colors } from '../theme';
import { tabSidebarOptions, useWebLayout, webSidebarStyle } from '../utils/webLayout';

export type MainTabsParamList = {
  Feed: { filter: string };
  Reels: { filter: string };
  Top: { filter: string };
  Events: undefined;
  ChatLink: undefined;
  Notifications: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabsParamList>();

const ICONS: Record<string, { on: keyof typeof Ionicons.glyphMap; off: keyof typeof Ionicons.glyphMap }> = {
  Feed: { on: 'home', off: 'home-outline' },
  Reels: { on: 'film', off: 'film-outline' },
  Top: { on: 'flame', off: 'flame-outline' },
  Events: { on: 'calendar', off: 'calendar-outline' },
  ChatLink: { on: 'chatbubble-ellipses-outline', off: 'chatbubble-ellipses-outline' },
  Notifications: { on: 'notifications', off: 'notifications-outline' },
  Profile: { on: 'grid', off: 'grid-outline' },
};

function ChatLinkPlaceholder() {
  return null;
}

function MainTabsInner() {
  const { wide } = useWebLayout();
  const { unread } = useNotifications();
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
        ...tabSidebarOptions(wide),
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: wide ? webSidebarStyle : { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarIcon: ({ focused, color }) => {
          const icon = ICONS[route.name];
          return <AnimatedTabIcon on={icon.on} off={icon.off} focused={focused} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Feed" component={HomeScreen} initialParams={{ filter: 'Feed' }} />
      <Tab.Screen name="Reels" component={HomeScreen} initialParams={{ filter: 'Reels' }} />
      <Tab.Screen name="Top" component={HomeScreen} initialParams={{ filter: 'Top' }} />
      <Tab.Screen name="Events" component={EventsScreen} options={{ headerShown: true, title: 'Events', ...darkHeader }} />
      <Tab.Screen
        name="ChatLink"
        component={ChatLinkPlaceholder}
        options={{ tabBarItemStyle: wide ? undefined : { display: 'none' } }}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            (navigation as any).navigate('Chat');
          },
        })}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{
          headerShown: true,
          title: 'Notifications',
          ...darkHeader,
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.white },
        }}
      />
      <Tab.Screen name="Profile" component={MyManageScreen} options={{ headerShown: true, title: 'Manage', ...darkHeader }} />
    </Tab.Navigator>
  );
}

export default function MainTabs() {
  return (
    <MyProfileProvider>
      <NotificationsProvider>
        <MainTabsInner />
      </NotificationsProvider>
    </MyProfileProvider>
  );
}
