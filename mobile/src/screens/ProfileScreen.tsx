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
import { getMyProfile, uploadMyAvatar, removeMyAvatar, UserProfile } from '../api/users';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { colors } from '../theme';

export default function ProfileScreen() {
  const { token } = useAuth();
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
    } catch (e: any) {
      setError(e.message ?? 'Failed to load profile');
    }
  }, [token]);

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
      showToast('success', 'Profile photo removed.');
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not remove your photo. Please try again.'));
    } finally {
      setIsUploading(false);
    }
  };

  if (loading) return <LoadingView />;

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
        {profile?.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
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
            <Ionicons name="camera" size={14} color={colors.white} />
          </View>
        )}
      </TouchableOpacity>
      {profile?.avatar_url ? (
        <TouchableOpacity
          onPress={removePhoto}
          disabled={isUploading}
          style={styles.removeLink}
          accessibilityLabel="Remove profile photo"
        >
          <Text style={styles.removeText}>Remove photo</Text>
        </TouchableOpacity>
      ) : null}
      {error ? (
        <InlineError message={error} style={{ marginHorizontal: 24 }} />
      ) : (
        <>
          <Text style={styles.username}>{profile?.username}</Text>
          <Text style={styles.email}>{profile?.email}</Text>
          {profile?.created_at ? (
            <Text style={styles.joined}>
              Member since {new Date(profile.created_at).toLocaleDateString()}
            </Text>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', paddingTop: 48, paddingHorizontal: 24, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  avatarWrap: {
    width: 88,
    height: 88,
    marginBottom: 16,
  },
  avatarCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.card,
  },
  avatarInitial: { color: colors.white, fontSize: 32, fontWeight: '700' },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 44,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeLink: { marginTop: -4, marginBottom: 12, paddingVertical: 4, paddingHorizontal: 8 },
  removeText: { color: colors.textSecondary, fontSize: 13 },
  username: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  email: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
  joined: { fontSize: 12, color: colors.textSecondary, marginTop: 12 },
  error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
});
