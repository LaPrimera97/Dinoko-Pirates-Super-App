import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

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
    return <Ionicons name={focused ? 'person' : 'person-outline'} size={26} color={color} />;
  }
  return (
    <View style={[styles.ring, { borderColor: focused ? color : 'transparent' }]}>
      <Image source={{ uri: photoUrl }} style={styles.photo} />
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
