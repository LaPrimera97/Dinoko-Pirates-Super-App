import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MainTabs from './MainTabs';
import PostDetailScreen from '../screens/PostDetailScreen';
import ChatScreen from '../screens/ChatScreen';
import ChatHeaderPill from '../components/ChatHeaderPill';
import { darkHeader } from './headerStyle';
import ShopScreen from '../screens/ShopScreen';
import ProductScreen from '../screens/ProductScreen';
import CheckoutScreen from '../screens/CheckoutScreen';
import MyOrdersScreen from '../screens/MyOrdersScreen';
import MyActivityScreen from '../screens/MyActivityScreen';
import SettingsScreen from '../screens/SettingsScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import { PrivacyPolicyRoute } from '../screens/PrivacyPolicyScreen';
import type { ShopProduct } from '../api/merch';

export type MainStackParamList = {
  Tabs: undefined;
  PostDetail: { postId: string };
  Chat: undefined;
  Shop: undefined;
  Product: { product: ShopProduct };
  Checkout: { product: ShopProduct; variantId: string; variantLabel: string; quantity: number };
  MyOrders: undefined;
  MyActivity: undefined;
  Settings: undefined;
  ChangePassword: undefined;
  PrivacyPolicy: undefined;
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
      <Stack.Screen
        name="Shop"
        component={ShopScreen}
        options={{ headerShown: true, title: 'Shop', ...darkHeader }}
      />
      <Stack.Screen
        name="Product"
        component={ProductScreen}
        options={{ headerShown: true, title: 'Product', ...darkHeader }}
      />
      <Stack.Screen
        name="Checkout"
        component={CheckoutScreen}
        options={{ headerShown: true, title: 'Checkout', ...darkHeader }}
      />
      <Stack.Screen
        name="MyOrders"
        component={MyOrdersScreen}
        options={{ headerShown: true, title: 'My orders', ...darkHeader }}
      />
      <Stack.Screen
        name="MyActivity"
        component={MyActivityScreen}
        options={{ headerShown: true, title: 'My activity', ...darkHeader }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ headerShown: true, title: 'Settings', ...darkHeader }}
      />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ headerShown: true, title: 'Change password', ...darkHeader }}
      />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyRoute}
        options={{ headerShown: true, title: 'Privacy Policy', ...darkHeader }}
      />
    </Stack.Navigator>
  );
}
