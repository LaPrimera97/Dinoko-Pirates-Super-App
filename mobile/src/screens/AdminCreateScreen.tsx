import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { createPost, createStatus } from '../api/admin';
import { colors } from '../theme';

type Target = 'post' | 'status';

type Picked = {
  uri: string;
  name: string;
  mimeType: string;
  isVideo: boolean;
  size?: number;
};

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export default function AdminCreateScreen() {
  const { token } = useAuth();
  const [target, setTarget] = useState<Target>('post');
  const [caption, setCaption] = useState('');
  const [image, setImage] = useState<Picked | null>(null);
  const [isReel, setIsReel] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectTarget = (next: Target) => {
    setTarget(next);
    if (next === 'status' && image?.isVideo) {
      setImage(null);
      setIsReel(false);
      setError('Statuses support images only for now. Choose an image.');
    }
  };

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library access is needed to attach media.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: target === 'post' ? ['images', 'videos'] : ['images'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const isVideo = asset.type === 'video' || (asset.mimeType ?? '').startsWith('video/');
      if (isVideo && asset.fileSize && asset.fileSize > MAX_VIDEO_BYTES) {
        setError(
          `That video is ${(asset.fileSize / 1024 / 1024).toFixed(1)} MB. Videos can be up to 50 MB.`
        );
        return;
      }
      setError(null);
      if (!isVideo) setIsReel(false);
      setImage({
        uri: asset.uri,
        name: asset.fileName || (isVideo ? `video-${Date.now()}.mp4` : `photo-${Date.now()}.jpg`),
        mimeType: asset.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg'),
        isVideo,
        size: asset.fileSize,
      });
    }
  };

  const submit = async () => {
    if (!token) return;
    if (!image) {
      setError('An image or video is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const trimmedCaption = caption.trim() || null;
      const media = { uri: image.uri, name: image.name, mimeType: image.mimeType };
      if (target === 'post') {
        await createPost(token, trimmedCaption, media, isReel);
      } else {
        await createStatus(token, trimmedCaption, media);
      }
      const message =
        target === 'status' ? 'Status published.' : isReel ? 'Reel published.' : 'Post published.';
      setCaption('');
      setImage(null);
      setIsReel(false);
      Alert.alert('Success', message);
    } catch (e: any) {
      setError(e.message ?? 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  const publishLabel =
    target === 'status' ? 'Publish Status' : isReel ? 'Publish Reel' : 'Publish Post';

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleButton, target === 'post' && styles.toggleButtonActive]}
            onPress={() => selectTarget('post')}
          >
            <Text style={[styles.toggleText, target === 'post' && styles.toggleTextActive]}>Post</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleButton, target === 'status' && styles.toggleButtonActive]}
            onPress={() => selectTarget('status')}
          >
            <Text style={[styles.toggleText, target === 'status' && styles.toggleTextActive]}>
              Status (24h)
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
          {image ? (
            image.isVideo ? (
              <View style={styles.videoPreview}>
                <Ionicons name="videocam" size={44} color={colors.accent} />
                <Text style={styles.videoName} numberOfLines={1}>
                  {image.name}
                </Text>
                {image.size ? (
                  <Text style={styles.videoMeta}>{(image.size / 1024 / 1024).toFixed(1)} MB</Text>
                ) : null}
              </View>
            ) : (
              <Image source={{ uri: image.uri }} style={styles.imagePreview} />
            )
          ) : (
            <Text style={styles.imagePickerText}>
              {target === 'post' ? 'Tap to choose an image or video' : 'Tap to choose an image'}
            </Text>
          )}
        </TouchableOpacity>

        {target === 'post' && image?.isVideo ? (
          <View style={styles.reelRow}>
            <Text style={styles.reelLabel}>Post as a Reel</Text>
            <Switch
              value={isReel}
              onValueChange={setIsReel}
              trackColor={{ true: colors.accent }}
            />
          </View>
        ) : null}

        <TextInput
          style={styles.captionInput}
          placeholder="Write a caption (optional)"
          placeholderTextColor={colors.placeholder}
          value={caption}
          onChangeText={setCaption}
          multiline
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity style={styles.submitButton} onPress={submit} disabled={submitting}>
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.submitText}>{publishLabel}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.surface },
  container: { padding: 24, backgroundColor: colors.surface, flexGrow: 1 },
  toggleRow: { flexDirection: 'row', marginBottom: 20, gap: 8 },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  toggleButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  toggleText: { fontWeight: '600', color: colors.textPrimary },
  toggleTextActive: { color: colors.white },
  imagePicker: {
    height: 220,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    overflow: 'hidden',
  },
  imagePickerText: { color: colors.textSecondary },
  imagePreview: { width: '100%', height: '100%' },
  videoPreview: { alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16 },
  videoName: { color: colors.textPrimary, fontWeight: '600' },
  videoMeta: { color: colors.textSecondary, fontSize: 13 },
  reelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  reelLabel: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  captionInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    minHeight: 60,
    marginBottom: 16,
    textAlignVertical: 'top',
    backgroundColor: colors.card,
    color: colors.textPrimary,
  },
  error: { color: colors.danger, marginBottom: 12 },
  submitButton: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitText: { color: colors.white, fontWeight: '700', fontSize: 15 },
});
