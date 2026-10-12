import InlineError from '../components/InlineError';
import LoadingView from '../components/LoadingView';
import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useMyProfile } from '../context/MyProfileContext';
import { getMyProfile, uploadMyAvatar, removeMyAvatar, UserProfile } from '../api/users';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { colors } from '../theme';

export default function ProfileScreen() {
  const { token } = useAuth();
  const { setAvatarUrl } = useMyProfile();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setError(null);
      const data = await getMyProfile(token);
      setProfile(data);
      setAvatarUrl(data.avatar_url ?? null);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load profile');
    }
  }, [token, setAvatarUrl]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await load();
      setLoading(false);
    })();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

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
      setProfile((prev) => (prev ? { ...prev, avatar_url: url } : prev));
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
      message: 'Your profile will go back to showing your initial.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    setIsUploading(true);
    try {
      await removeMyAvatar(token);
      setProfile((prev) => (prev ? { ...prev, avatar_url: null } : prev));
      setAvatarUrl(null);
      showToast('success', 'Profile photo removed.');
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not remove your photo. Please try again.'));
    } finally {
      setIsUploading(false);
    }
  };

  if (loading) return <LoadingView />;

  const hasPhoto = !!profile?.avatar_url;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <TouchableOpacity
        style={styles.avatarWrap}
        onPress={pickPhoto}
        disabled={isUploading}
        accessibilityLabel="Change profile photo"
      >
        {hasPhoto ? (
          <Image source={{ uri: profile!.avatar_url! }} style={styles.avatarImage} />
        ) : (
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitial}>
              {profile?.username?.charAt(0).toUpperCase() ?? '?'}
            </Text>
          </View>
        )}
        {isUploading ? (
          <View style={styles.uploadingOverlay}>
            <ActivityIndicator color={colors.white} />
          </View>
        ) : (
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={16} color={colors.white} />
          </View>
        )}
      </TouchableOpacity>
      <TouchableOpacity
        onPress={hasPhoto ? removePhoto : pickPhoto}
        disabled={isUploading}
        style={styles.photoLink}
        accessibilityLabel={hasPhoto ? 'Remove profile photo' : 'Add profile photo'}
      >
        <Text style={styles.photoLinkText}>{hasPhoto ? 'Remove photo' : 'Add a photo'}</Text>
      </TouchableOpacity>
      {error ? (
        <InlineError message={error} style={{ marginHorizontal: 24 }} />
      ) : (
        <>
          <Text style={styles.username} numberOfLines={1}>
            {profile?.username}
          </Text>
          <Text style={styles.email} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {profile?.email}
          </Text>
          {profile?.created_at ? (
            <View style={styles.joinedChip}>
              <Text style={styles.joined}>
                Member since {new Date(profile.created_at).toLocaleDateString()}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', paddingTop: 32, paddingHorizontal: 24, backgroundColor: colors.surface },
  avatarWrap: {
    width: 104,
    height: 104,
    marginBottom: 8,
  },
  avatarCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.card,
  },
  avatarInitial: { color: colors.white, fontSize: 40, fontWeight: '700' },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 52,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoLink: { marginBottom: 20, paddingVertical: 6, paddingHorizontal: 12 },
  photoLinkText: { color: colors.textSecondary, fontSize: 13 },
  username: {
    width: '100%',
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  email: {
    width: '100%',
    textAlign: 'center',
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  joinedChip: {
    marginTop: 18,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.card,
  },
  joined: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
});
