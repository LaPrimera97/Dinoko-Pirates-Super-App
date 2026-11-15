import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { colors } from '../theme';

export default function MessageActions({
  visible,
  emojis,
  current,
  canDelete,
  onReact,
  onDelete,
  onClose,
}: {
  visible: boolean;
  emojis: readonly string[];
  current: string | null;
  canDelete: boolean;
  onReact: (emoji: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  if (!visible) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={styles.center} pointerEvents="box-none">
        <View style={styles.card}>
          <View style={styles.emojiRow}>
            {emojis.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                style={[styles.emojiItem, current === emoji && styles.emojiItemActive]}
                onPress={() => onReact(emoji)}
              >
                <Text style={styles.emoji}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {canDelete ? (
            <TouchableOpacity style={styles.row} onPress={onDelete}>
              <Ionicons name="trash-outline" size={20} color="#ef4444" />
              <Text style={styles.deleteLabel}>Delete</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 20, paddingVertical: 8, minWidth: 260, overflow: 'hidden' },
  emojiRow: { flexDirection: 'row', justifyContent: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 8 },
  emojiItem: { padding: 8, borderRadius: 22 },
  emojiItemActive: { backgroundColor: 'rgba(255,255,255,0.18)' },
  emoji: { fontSize: 28 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  deleteLabel: { fontSize: 16, fontWeight: '500', color: '#ef4444' },
});
