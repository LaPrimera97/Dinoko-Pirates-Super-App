import { ActivityIndicator, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { colors } from '../theme';

export default function ComposerRow({
  value,
  onChangeText,
  placeholder,
  onAttach,
  onAttachLongPress,
  onSend,
  onRecord,
  sending,
  canSend,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  onAttach: () => void;
  onAttachLongPress?: () => void;
  onSend: () => void;
  onRecord: () => void;
  sending: boolean;
  canSend: boolean;
}) {
  const showSend = sending || canSend;
  return (
    <View style={styles.row}>
      <View style={styles.field}>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          value={value}
          onChangeText={onChangeText}
          multiline
        />
        <TouchableOpacity style={styles.attach} onPress={onAttach} onLongPress={onAttachLongPress} delayLongPress={300} hitSlop={8} accessibilityLabel="Attach">
          <Ionicons name="attach" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        style={styles.action}
        onPress={showSend ? onSend : onRecord}
        disabled={sending}
        accessibilityLabel={showSend ? 'Send message' : 'Record voice note'}
      >
        {sending ? (
          <ActivityIndicator size="small" color={colors.white} />
        ) : (
          <Ionicons name={showSend ? 'send' : 'mic'} size={showSend ? 18 : 22} color={colors.white} />
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
    borderRadius: 24,
    paddingLeft: 16,
    paddingRight: 6,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    maxHeight: 100,
    paddingVertical: 10,
  },
  attach: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  action: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.voiceAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
