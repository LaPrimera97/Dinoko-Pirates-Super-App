import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MainTabs from './MainTabs';
import PostDetailScreen from '../screens/PostDetailScreen';
import ChatScreen from '../screens/ChatScreen';
import ChatHeaderPill from '../components/ChatHeaderPill';
import { darkHeader } from './headerStyle';

export type MainStackParamList = {
  Tabs: undefined;
  PostDetail: { postId: string };
  Chat: undefined;
};

const Stack = createNativeStackNavigator<MainStackParamList>();

export default function MainStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen
        name="PostDetail"
        component={PostDetailScreen}
        options={{ headerShown: true, title: 'Post', ...darkHeader }}
      />
      <Stack.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          headerShown: true,
          title: 'Chat',
          headerTitle: () => <ChatHeaderPill />,
          headerTitleAlign: 'center',
          ...darkHeader,
        }}
      />
    </Stack.Navigator>
  );
}
