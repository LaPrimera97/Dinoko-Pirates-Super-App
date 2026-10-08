import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

export default function ChatHeaderPill() {
  return (
    <View style={styles.pill}>
      <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.white} />
      <Text style={styles.text} numberOfLines={1}>{"What's Happening?"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
  },
  text: { color: colors.white, fontWeight: '600', fontSize: 14 },
});
