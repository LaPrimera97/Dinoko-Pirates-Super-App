import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { colors } from '../theme';

export default function StatusRingButton({
  photoUrl,
  onPress,
}: {
  photoUrl?: string | null;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.ring}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityLabel="View status"
    >
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.placeholder]}>
          <Ionicons name="person" size={22} color={colors.white} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  ring: {
    marginTop: 12,
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: colors.accent,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  photo: { width: 40, height: 40, borderRadius: 20 },
  placeholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
