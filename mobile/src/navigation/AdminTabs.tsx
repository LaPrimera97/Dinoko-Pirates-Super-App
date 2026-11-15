import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Icon as Ionicons } from '../ui/Icon';
import AnimatedTabIcon from '../components/AnimatedTabIcon';
import * as Haptics from 'expo-haptics';
import HomeScreen from '../screens/HomeScreen';
import AdminCreateScreen from '../screens/AdminCreateScreen';
import AdminManageScreen from '../screens/AdminManageScreen';
import AdminMessagesScreen from '../screens/AdminMessagesScreen';
import { darkHeader } from './headerStyle';
import { colors } from '../theme';

export type AdminTabsParamList = {
  Feed: { filter: string };
  Reels: { filter: string };
  Top: { filter: string };
  Create: undefined;
  Manage: undefined;
  Messages: undefined;
};

const Tab = createBottomTabNavigator<AdminTabsParamList>();

const ICONS: Record<string, { on: keyof typeof Ionicons.glyphMap; off: keyof typeof Ionicons.glyphMap }> = {
  Feed: { on: 'home', off: 'home-outline' },
  Reels: { on: 'film', off: 'film-outline' },
  Top: { on: 'flame', off: 'flame-outline' },
  Manage: { on: 'grid', off: 'grid-outline' },
};

export default function AdminTabs() {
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
          if (route.name === 'Messages') return null;
          if (route.name === 'Create') {
            return (
              <View style={[styles.plus, focused && styles.plusActive]}>
                <Ionicons name="add" size={26} color={colors.white} />
              </View>
            );
          }
          const icon = ICONS[route.name];
          return <AnimatedTabIcon on={icon.on} off={icon.off} focused={focused} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Feed" component={HomeScreen} initialParams={{ filter: 'Feed' }} />
      <Tab.Screen name="Reels" component={HomeScreen} initialParams={{ filter: 'Reels' }} />
      <Tab.Screen name="Top" component={HomeScreen} initialParams={{ filter: 'Top' }} />
      <Tab.Screen
        name="Create"
        component={AdminCreateScreen}
        options={{ headerShown: true, title: 'Post / Status', ...darkHeader }}
      />
      <Tab.Screen
        name="Manage"
        component={AdminManageScreen}
        options={{ headerShown: true, title: 'Manage', ...darkHeader }}
      />
      <Tab.Screen
        name="Messages"
        component={AdminMessagesScreen}
        options={({ navigation }) => ({
          headerShown: true,
          title: 'Messages',
          ...darkHeader,
          tabBarItemStyle: { display: 'none' },
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => navigation.navigate('Feed', { filter: 'Feed' })}
              hitSlop={12}
              style={{ marginLeft: 12 }}
              accessibilityLabel="Back"
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          ),
        })}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  plus: {
    width: 46,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.8,
  },
  plusActive: { opacity: 1 },
});
