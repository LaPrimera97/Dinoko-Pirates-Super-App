import { Platform, useWindowDimensions } from 'react-native';
import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { colors } from '../theme';

export function useWebLayout() {
  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  return {
    isWeb,
    wide: isWeb && width >= 900,
    showAside: isWeb && width >= 1100,
  };
}

export const webSidebarStyle: any = {
  position: 'fixed',
  left: 0,
  top: 0,
  bottom: 0,
  width: 80,
  paddingTop: 16,
  backgroundColor: colors.background,
  borderRightWidth: 1,
  borderRightColor: colors.border,
};

export function tabSidebarOptions(wide: boolean): Partial<BottomTabNavigationOptions> {
  if (!wide) return {};
  return { tabBarPosition: 'left', tabBarVariant: 'material' };
}
