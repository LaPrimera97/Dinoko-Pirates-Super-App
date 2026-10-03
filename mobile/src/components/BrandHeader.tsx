import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Brand } from '../api/brand';
import { colors } from '../theme';

export default function BrandHeader({ brand }: { brand: Brand | null }) {
  if (!brand || (!brand.display_name && !brand.bio && !brand.photo_url)) return null;

  return (
    <View style={styles.container}>
      {brand.photo_url ? (
        <Image source={{ uri: brand.photo_url }} style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.photoPlaceholder]}>
          <Ionicons name="person" size={36} color={colors.white} />
        </View>
      )}
      <View style={styles.textBlock}>
        {brand.display_name ? (
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {brand.display_name}
            </Text>
            {brand.verified && (
              <Ionicons name="checkmark-circle" size={16} color={colors.accent} style={styles.badge} />
            )}
          </View>
        ) : null}
        {brand.bio ? <Text style={styles.bio}>{brand.bio}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.card,
  },
  photo: { width: 76, height: 76, borderRadius: 38 },
  photoPlaceholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  textBlock: { flex: 1, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  name: { flexShrink: 1, fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  badge: { marginLeft: 6 },
  bio: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
});
