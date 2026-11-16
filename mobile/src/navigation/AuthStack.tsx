import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import { PrivacyPolicyRoute } from '../screens/PrivacyPolicyScreen';

export type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
  PrivacyPolicy: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyRoute}
        options={{ title: 'Privacy Policy' }}
      />
    </Stack.Navigator>
  );
}
