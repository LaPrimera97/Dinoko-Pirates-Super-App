import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AdminMessagesScreen from '../screens/AdminMessagesScreen';
import AdminChatScreen from '../screens/AdminChatScreen';

export type AdminMessagesStackParamList = {
  ThreadList: undefined;
  AdminNewChat: undefined;
  AdminChat: { userId: string; username: string; avatarUrl?: string | null };
};

const Stack = createNativeStackNavigator<AdminMessagesStackParamList>();

export default function AdminMessagesStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="ThreadList" component={AdminMessagesScreen} options={{ title: 'Messages' }} />
      <Stack.Screen
        name="AdminChat"
        component={AdminChatScreen}
        options={({ route }) => ({ title: route.params.username })}
      />
    </Stack.Navigator>
  );
}
