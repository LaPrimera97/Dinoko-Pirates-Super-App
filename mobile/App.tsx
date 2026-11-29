import 'react-native-gesture-handler';
import { DarkTheme, DefaultTheme, NavigationContainer, ParamListBase, useNavigationContainerRef } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from './src/context/AuthContext';
import { BrandProvider } from './src/context/BrandContext';
import RootNavigator from './src/navigation/RootNavigator';
import WebFrame from './src/components/WebFrame';
import { FeedbackProvider } from './src/ui/FeedbackProvider';
import { colors, isLight } from './src/theme';
import AnalyticsBridge from './src/components/AnalyticsBridge';
import { trackScreen } from './src/utils/analytics';

const baseTheme = isLight ? DefaultTheme : DarkTheme;

const navTheme = {
  ...baseTheme,
  colors: {
    ...baseTheme.colors,
    primary: colors.accent,
    background: colors.surface,
    card: colors.card,
    text: colors.textPrimary,
    border: colors.border,
  },
};

export default function App() {
  const navRef = useNavigationContainerRef<ParamListBase>();
  const handleRouteChange = () => trackScreen(navRef.getCurrentRoute()?.name);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <BrandProvider>
          <AuthProvider>
            <FeedbackProvider>
              <NavigationContainer theme={navTheme} ref={navRef} onReady={handleRouteChange} onStateChange={handleRouteChange}>
                <AnalyticsBridge />
                <WebFrame><RootNavigator /></WebFrame>
              </NavigationContainer>
            </FeedbackProvider>
          </AuthProvider>
        </BrandProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
