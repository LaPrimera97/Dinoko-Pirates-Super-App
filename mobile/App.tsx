import 'react-native-gesture-handler';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { BrandProvider } from './src/context/BrandContext';
import RootNavigator from './src/navigation/RootNavigator';
import WebFrame from './src/components/WebFrame';
import { FeedbackProvider } from './src/ui/FeedbackProvider';
import { colors } from './src/theme';

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.surface,
    card: colors.card,
    text: colors.textPrimary,
    border: colors.border,
  },
};

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <BrandProvider>
          <AuthProvider>
            <FeedbackProvider>
              <NavigationContainer theme={navTheme}>
                <WebFrame><RootNavigator /></WebFrame>
              </NavigationContainer>
            </FeedbackProvider>
          </AuthProvider>
        </BrandProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
