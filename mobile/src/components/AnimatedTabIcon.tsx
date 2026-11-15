import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Icon } from '../ui/Icon';
import { colors } from '../theme';

type GlyphName = keyof typeof Icon.glyphMap;

export function useTabPop(focused: boolean) {
  const progress = useSharedValue(focused ? 1 : 0);
  const pop = useSharedValue(1);
  const first = useRef(true);

  useEffect(() => {
    progress.value = withSpring(focused ? 1 : 0, { damping: 16, stiffness: 220 });
    if (focused && !first.current) {
      pop.value = withSequence(
        withTiming(0.72, { duration: 90 }),
        withSpring(1, { damping: 6, stiffness: 260 }),
      );
    }
    first.current = false;
  }, [focused, progress, pop]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value * (1 + 0.08 * progress.value) }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.2 * progress.value,
    transform: [{ scale: 0.6 + 0.4 * progress.value }],
  }));

  return { iconStyle, glowStyle };
}

export default function AnimatedTabIcon({
  on,
  off,
  focused,
  color,
  size = 28,
}: {
  on: GlyphName;
  off: GlyphName;
  focused: boolean;
  color: string;
  size?: number;
}) {
  const { iconStyle, glowStyle } = useTabPop(focused);
  return (
    <View style={tabIconStyles.wrap}>
      <Animated.View style={[tabIconStyles.glow, glowStyle]} />
      <Animated.View style={iconStyle}>
        <Icon name={focused ? on : off} size={size} color={focused ? colors.accent : color} />
      </Animated.View>
    </View>
  );
}

export const tabIconStyles = StyleSheet.create({
  wrap: { width: 56, height: 36, alignItems: 'center', justifyContent: 'center' },
  glow: {
    ...StyleSheet.absoluteFill,
    borderRadius: 18,
    backgroundColor: colors.accent,
  },
});
