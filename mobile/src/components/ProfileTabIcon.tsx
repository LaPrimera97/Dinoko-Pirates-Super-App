import { Image, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import AnimatedTabIcon, { tabIconStyles, useTabPop } from './AnimatedTabIcon';
import { colors } from '../theme';

function PhotoTab({ focused, photoUrl }: { focused: boolean; photoUrl: string }) {
  const { iconStyle, glowStyle } = useTabPop(focused);
  return (
    <View style={tabIconStyles.wrap}>
      <Animated.View style={[tabIconStyles.glow, glowStyle]} />
      <Animated.View style={[styles.ring, { borderColor: focused ? colors.accent : 'transparent' }, iconStyle]}>
        <Image source={{ uri: photoUrl }} style={styles.photo} />
      </Animated.View>
    </View>
  );
}

export default function ProfileTabIcon({
  focused,
  color,
  photoUrl,
}: {
  focused: boolean;
  color: string;
  photoUrl?: string | null;
}) {
  if (!photoUrl) {
    return <AnimatedTabIcon on="person" off="person-outline" focused={focused} color={color} />;
  }
  return <PhotoTab focused={focused} photoUrl={photoUrl} />;
}

const styles = StyleSheet.create({
  ring: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: 26, height: 26, borderRadius: 13 },
});
