import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme';

export default function ChatHeaderMenu({
  visible,
  onClose,
  onClearChat,
}: {
  visible: boolean;
  onClose: () => void;
  onClearChat: () => void;
}) {
  if (!visible) return null;
  return (
    <>
      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
      <View style={styles.menu}>
        <TouchableOpacity style={styles.item} onPress={onClearChat} accessibilityLabel="Clear chat">
          <Text style={styles.itemText}>Clear chat</Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    top: 8,
    right: 8,
    minWidth: 130,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    elevation: 8,
  },
  item: { paddingHorizontal: 16, paddingVertical: 12 },
  itemText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
});
