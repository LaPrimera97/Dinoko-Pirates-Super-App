import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

export default function ProfileTabIcon({
  focused,
  color,
  hasStatus,
  photoUrl,
}: {
  focused: boolean;
  color: string;
  hasStatus: boolean;
  photoUrl?: string | null;
}) {
  if (!photoUrl && !hasStatus) {
    return <Ionicons name={focused ? 'person' : 'person-outline'} size={26} color={color} />;
  }
  const ringColor = hasStatus ? colors.accent : focused ? color : 'transparent';
  return (
    <View style={[styles.ring, { borderColor: ringColor }]}>
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={styles.photo} />
      ) : (
        <Ionicons name="person" size={18} color={color} />
      )}
    </View>
  );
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
