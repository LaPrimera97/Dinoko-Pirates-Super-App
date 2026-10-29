import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AdminTabs from './AdminTabs';
import PostDetailScreen from '../screens/PostDetailScreen';
import AdminMessagesScreen from '../screens/AdminMessagesScreen';
import AdminChatScreen from '../screens/AdminChatScreen';
import AdminBrandScreen from '../screens/AdminBrandScreen';
import AdminEventsScreen from '../screens/AdminEventsScreen';
import AdminAssistantScreen from '../screens/AdminAssistantScreen';
import AdminReportsScreen from '../screens/AdminReportsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import { darkHeader } from './headerStyle';

export type AdminStackParamList = {
  Tabs: undefined;
  PostDetail: { postId: string };
  Messages: undefined;
  AdminChat: { userId: string; username: string; avatarUrl?: string | null };
  AdminBrand: undefined;
  AdminEvents: undefined;
  AdminAssistant: undefined;
  AdminReports: undefined;
  AdminSettings: undefined;
};

const Stack = createNativeStackNavigator<AdminStackParamList>();

export default function AdminStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: true, ...darkHeader }}>
      <Stack.Screen name="Tabs" component={AdminTabs} options={{ headerShown: false }} />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} options={{ title: 'Post' }} />
      <Stack.Screen name="Messages" component={AdminMessagesScreen} options={{ title: 'Messages' }} />
      <Stack.Screen
        name="AdminChat"
        component={AdminChatScreen}
        options={({ route }) => ({ title: route.params.username })}
      />
      <Stack.Screen name="AdminBrand" component={AdminBrandScreen} options={{ title: 'Brand Profile' }} />
      <Stack.Screen name="AdminEvents" component={AdminEventsScreen} options={{ title: 'Events' }} />
      <Stack.Screen name="AdminAssistant" component={AdminAssistantScreen} options={{ title: 'Event Assistant' }} />
      <Stack.Screen name="AdminReports" component={AdminReportsScreen} options={{ title: 'Reports' }} />
      <Stack.Screen name="AdminSettings" component={SettingsScreen} options={{ title: 'Settings' }} />
    </Stack.Navigator>
  );
}
