import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export default function FanAvatar({
  url,
  name,
  size = 28,
}: {
  url?: string | null;
  name?: string | null;
  size?: number;
}) {
  const dims = { width: size, height: size, borderRadius: size / 2 };
  if (url) {
    return <Image source={{ uri: url }} style={[styles.base, dims]} />;
  }
  return (
    <View style={[styles.base, styles.fallback, dims]}>
      <Text style={[styles.initial, { fontSize: Math.round(size * 0.43) }]}>
        {(name || '?').charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { marginRight: 8, alignSelf: 'flex-end', backgroundColor: colors.card },
  fallback: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.white, fontWeight: '700' },
});
