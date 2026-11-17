import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon as Ionicons } from '../ui/Icon';
import type { MainStackParamList } from '../navigation/MainStack';
import { useAuth } from '../context/AuthContext';
import { useMyProfile } from '../context/MyProfileContext';
import { getMyProfile, uploadMyAvatar, removeMyAvatar } from '../api/users';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { colors } from '../theme';

type Target = 'Shop' | 'MyOrders' | 'MyActivity' | 'Settings' | 'PrivacyPolicy';

const ROWS: { label: string; icon: keyof typeof Ionicons.glyphMap; target: Target }[] = [
  { label: 'Shop', icon: 'bag-handle-outline', target: 'Shop' },
  { label: 'My orders', icon: 'receipt-outline', target: 'MyOrders' },
  { label: 'My activity', icon: 'stats-chart-outline', target: 'MyActivity' },
  { label: 'Settings', icon: 'settings-outline', target: 'Settings' },
  { label: 'Privacy Policy', icon: 'settings-outline', target: 'PrivacyPolicy' },
];

export default function MyManageScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { token } = useAuth();
  const { avatarUrl, setAvatarUrl } = useMyProfile();
  const [isUploading, setIsUploading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      let active = true;
      (async () => {
        try {
          const data = await getMyProfile(token);
          if (!active) return;
          setAvatarUrl(data.avatar_url ?? null);
        } catch {
          return;
        }
      })();
      return () => {
        active = false;
      };
    }, [token, setAvatarUrl])
  );

  const pickPhoto = async () => {
    if (!token || isUploading) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast('error', 'Photo library access is needed to choose a profile photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setIsUploading(true);
    try {
      const url = await uploadMyAvatar(token, {
        uri: asset.uri,
        name: asset.fileName || `avatar-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
      setAvatarUrl(url);
      showToast('success', 'Profile photo updated.');
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not update your photo. Please try again.'));
    } finally {
      setIsUploading(false);
    }
  };

  const removePhoto = async () => {
    if (!token || isUploading) return;
    const ok = await confirmAction({
      title: 'Remove your photo?',
      message: 'Your profile will go back to the default picture.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    setIsUploading(true);
    try {
      await removeMyAvatar(token);
      setAvatarUrl(null);
      showToast('success', 'Profile photo removed.');
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not remove your photo. Please try again.'));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.photoWrap}
          onPress={pickPhoto}
          disabled={isUploading}
          activeOpacity={0.8}
          accessibilityLabel="Change profile photo"
        >
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.photo} />
          ) : (
            <View style={[styles.photo, styles.photoPlaceholder]}>
              <Ionicons name="person" size={36} color={colors.white} />
            </View>
          )}
          {isUploading ? (
            <View style={styles.uploadingOverlay}>
              <ActivityIndicator color={colors.white} />
            </View>
          ) : (
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={14} color={colors.white} />
            </View>
          )}
        </TouchableOpacity>
        <View style={styles.textBlock}>
          <TouchableOpacity
            onPress={avatarUrl ? removePhoto : pickPhoto}
            disabled={isUploading}
            accessibilityLabel={avatarUrl ? 'Remove profile photo' : 'Add profile photo'}
          >
            <Text style={styles.photoLinkText}>{avatarUrl ? 'Remove photo' : 'Add a photo'}</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          {ROWS.map((row, i) => (
            <TouchableOpacity
              key={row.target}
              style={[styles.row, i > 0 && styles.rowBorder]}
              onPress={() => navigation.navigate(row.target)}
            >
              <Ionicons name={row.icon} size={24} color={colors.textPrimary} />
              <Text style={styles.label}>{row.label}</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.card,
  },
  photoWrap: { width: 86, height: 86, alignItems: 'center', justifyContent: 'center' },
  photo: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.surface },
  photoPlaceholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 5,
    left: 5,
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: { flex: 1, gap: 6 },
  photoLinkText: { fontSize: 13, color: colors.accent },
  content: { padding: 16 },
  card: { backgroundColor: colors.card, borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 16 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  label: { flex: 1, fontSize: 16, color: colors.textPrimary },
});
