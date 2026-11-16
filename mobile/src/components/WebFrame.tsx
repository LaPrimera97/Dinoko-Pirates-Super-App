import { ReactNode } from 'react';
import { Image, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';
import { useWebLayout } from '../utils/webLayout';
import { colors } from '../theme';

function BrandAside() {
  const { brand } = useBrand();

  const openPrivacy = () => {
    window.open('/privacy', '_blank');
  };

  const hasBrand = !!brand && !!(brand.display_name || brand.photo_url);

  return (
    <View style={styles.aside}>
      {hasBrand ? (
        <View style={styles.brandRow}>
          {brand?.photo_url ? (
            <Image source={{ uri: brand.photo_url }} style={styles.brandPhoto} />
          ) : (
            <View style={[styles.brandPhoto, styles.brandPlaceholder]}>
              <Ionicons name="person" size={24} color={colors.white} />
            </View>
          )}
          <View style={styles.brandText}>
            <View style={styles.nameRow}>
              <Text style={styles.brandName} numberOfLines={1}>
                {brand?.display_name}
              </Text>
              {brand?.verified ? (
                <Ionicons name="checkmark-circle" size={16} color={colors.accent} style={styles.badge} />
              ) : null}
            </View>
            {brand?.bio ? (
              <Text style={styles.brandBio} numberOfLines={4}>
                {brand.bio}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <View style={styles.footer}>
        <TouchableOpacity onPress={openPrivacy}>
          <Text style={styles.footerLink}>Privacy Policy</Text>
        </TouchableOpacity>
        <Text style={styles.footerText}>{'SuperApp ' + new Date().getFullYear()}</Text>
      </View>
    </View>
  );
}

export default function WebFrame({ children }: { children: ReactNode }) {
  const { wide, showAside } = useWebLayout();
  const { token } = useAuth();

  if (Platform.OS !== 'web') return <>{children}</>;

  return (
    <View style={[styles.outer, wide && token ? styles.outerWithSidebar : null]}>
      <View style={[styles.main, wide && styles.mainWide]}>{children}</View>
      {showAside && token ? <BrandAside /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, flexDirection: 'row', justifyContent: 'center', backgroundColor: colors.background },
  outerWithSidebar: { paddingLeft: 80 },
  main: { flex: 1 },
  mainWide: {
    maxWidth: 680,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
  },
  aside: { width: 320, paddingTop: 32, paddingHorizontal: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  brandPhoto: { width: 56, height: 56, borderRadius: 28 },
  brandPlaceholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  brandText: { flex: 1, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  brandName: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  badge: { marginLeft: 6 },
  brandBio: { fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  footer: { marginTop: 32, gap: 8 },
  footerLink: { fontSize: 13, color: colors.textSecondary },
  footerText: { fontSize: 12, color: colors.placeholder },
});
