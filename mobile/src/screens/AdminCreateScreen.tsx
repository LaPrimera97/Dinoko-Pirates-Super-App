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
import * as VideoThumbnails from 'expo-video-thumbnails';
import * as FileSystem from 'expo-file-system/legacy';
import { useAuth } from '../context/AuthContext';
import { createPost, createStatus, uploadPostThumbnail, uploadPostImage } from '../api/admin';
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
const MAX_PHOTOS = 10;

async function attachThumbnail(token: string, postId: string, videoUri: string) {
  try {
    let thumb: VideoThumbnails.VideoThumbnailsResult;
    try {
      thumb = await VideoThumbnails.getThumbnailAsync(videoUri, { time: 1000, quality: 0.7 });
    } catch {
      thumb = await VideoThumbnails.getThumbnailAsync(videoUri, { time: 0, quality: 0.7 });
    }
    const localUri = `${FileSystem.cacheDirectory}thumb-${Date.now()}.jpg`;
    const blob = await (await fetch(thumb.uri)).blob();
    const dataUrl: string = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    await FileSystem.writeAsStringAsync(localUri, dataUrl.split(',')[1], {
      encoding: FileSystem.EncodingType.Base64,
    });
    await uploadPostThumbnail(token, postId, {
      uri: localUri,
      name: `thumb-${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
    });
  } catch (e: any) {
    Alert.alert(
      'Preview not saved',
      `The video was published, but its preview image could not be created or uploaded: ${e?.message ?? 'unknown error'}`
    );
  }
}

export default function AdminCreateScreen() {
  const { token } = useAuth();
  const [target, setTarget] = useState<Target>('post');
  const [caption, setCaption] = useState('');
  const [items, setItems] = useState<Picked[]>([]);
  const [videoThumb, setVideoThumb] = useState<string | null>(null);
  const [isReel, setIsReel] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const first = items[0] ?? null;
  const hasVideo = first?.isVideo ?? false;
  const photos = hasVideo ? [] : items;

  const selectTarget = (next: Target) => {
    setTarget(next);
    if (next === 'status') {
      if (hasVideo) {
        setItems([]);
        setVideoThumb(null);
        setIsReel(false);
        setError('Statuses support images only for now. Choose an image.');
      } else if (items.length > 1) {
        setItems(items.slice(0, 1));
        setError('A status holds one image, so only the first photo was kept.');
      }
    }
  };

  const pickMedia = async (append: boolean) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library access is needed to attach media.');
      return;
    }
    const existing = append && !hasVideo ? items : [];
    const remaining = target === 'post' ? MAX_PHOTOS - existing.length : 1;
    if (remaining <= 0) {
      setError(`A post can hold up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: target === 'post' ? ['images', 'videos'] : ['images'],
      allowsMultipleSelection: remaining > 1,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (result.canceled || result.assets.length === 0) return;

    const picked: Picked[] = result.assets.map((asset, index) => {
      const isVideo = asset.type === 'video' || (asset.mimeType ?? '').startsWith('video/');
      return {
        uri: asset.uri,
        name:
          asset.fileName ||
          (isVideo ? `video-${Date.now()}.mp4` : `photo-${Date.now()}-${index}.jpg`),
        mimeType: asset.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg'),
        isVideo,
        size: asset.fileSize,
      };
    });

    const anyVideo = picked.some((p) => p.isVideo);
    if (anyVideo && (picked.length > 1 || existing.length > 0)) {
      setError('A video has to be posted on its own. Choose up to 10 photos, or a single video.');
      return;
    }
    const bigVideo = picked.find((p) => p.isVideo && p.size && p.size > MAX_VIDEO_BYTES);
    if (bigVideo && bigVideo.size) {
      setError(`That video is ${(bigVideo.size / 1024 / 1024).toFixed(1)} MB. Videos can be up to 50 MB.`);
      return;
    }

    setError(null);
    setItems([...existing, ...picked].slice(0, MAX_PHOTOS));
    setVideoThumb(null);
    if (anyVideo) {
      VideoThumbnails.getThumbnailAsync(picked[0].uri, { time: 1000, quality: 0.5 })
        .then((t) => setVideoThumb(t.uri))
        .catch(() => {});
    } else {
      setIsReel(false);
    }
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const submit = async () => {
    if (!token) return;
    if (!first) {
      setError('An image or video is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setProgress(null);
    try {
      const trimmedCaption = caption.trim() || null;
      const toMedia = (p: Picked) => ({ uri: p.uri, name: p.name, mimeType: p.mimeType });
      let message: string;
      if (target === 'post') {
        const created = await createPost(token, trimmedCaption, toMedia(first), isReel);
        const postId: string | undefined = created?.id;
        if (first.isVideo && postId) {
          await attachThumbnail(token, postId, first.uri);
        }
        const extras = first.isVideo ? [] : items.slice(1);
        let failed = 0;
        for (let i = 0; i < extras.length; i++) {
          setProgress(`Uploading photo ${i + 2} of ${items.length}`);
          try {
            if (!postId) throw new Error('missing post id');
            await uploadPostImage(token, postId, toMedia(extras[i]));
          } catch {
            failed += 1;
          }
        }
        if (failed > 0) {
          Alert.alert(
            'Published with missing photos',
            `The post is live with ${items.length - failed} of ${items.length} photos. ${failed} could not be uploaded.`
          );
        }
        message = isReel
          ? 'Reel published.'
          : items.length > 1
          ? `Post published with ${items.length - failed} photos.`
          : 'Post published.';
      } else {
        await createStatus(token, trimmedCaption, toMedia(first));
        message = 'Status published.';
      }
      setCaption('');
      setItems([]);
      setVideoThumb(null);
      setIsReel(false);
      Alert.alert('Success', message);
    } catch (e: any) {
      setError(e.message ?? 'Something went wrong.');
    } finally {
      setSubmitting(false);
      setProgress(null);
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

        {photos.length > 0 ? (
          <View style={styles.stripWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.strip}
              keyboardShouldPersistTaps="handled"
            >
              {photos.map((p, index) => (
                <View key={`${p.uri}-${index}`} style={styles.thumbWrap}>
                  <Image source={{ uri: p.uri }} style={styles.thumb} />
                  {index === 0 && target === 'post' && photos.length > 1 ? (
                    <View style={styles.coverBadge}>
                      <Text style={styles.coverText}>Cover</Text>
                    </View>
                  ) : null}
                  <TouchableOpacity
                    style={styles.thumbRemove}
                    onPress={() => removeItem(index)}
                    hitSlop={8}
                    accessibilityLabel="Remove photo"
                  >
                    <Ionicons name="close" size={14} color="#ffffff" />
                  </TouchableOpacity>
                </View>
              ))}
              {target === 'post' && photos.length < MAX_PHOTOS ? (
                <TouchableOpacity
                  style={styles.addTile}
                  onPress={() => pickMedia(true)}
                  accessibilityLabel="Add more photos"
                >
                  <Ionicons name="add" size={30} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </ScrollView>
            {target === 'post' ? (
              <Text style={styles.stripCount}>
                {photos.length} of {MAX_PHOTOS} photos. The first photo is the cover.
              </Text>
            ) : null}
          </View>
        ) : (
          <TouchableOpacity style={styles.imagePicker} onPress={() => pickMedia(false)}>
            {first && first.isVideo ? (
              <View style={[styles.videoPreview, videoThumb ? styles.videoPreviewThumb : null]}>
                {videoThumb ? (
                  <>
                    <Image source={{ uri: videoThumb }} style={StyleSheet.absoluteFill} resizeMode="contain" />
                    <View style={styles.thumbShade} />
                    <View style={styles.thumbPlay}>
                      <Ionicons name="play" size={30} color="#ffffff" />
                    </View>
                  </>
                ) : (
                  <Ionicons name="videocam" size={44} color={colors.accent} />
                )}
                <Text style={styles.videoName} numberOfLines={1}>
                  {first.name}
                </Text>
                {first.size ? (
                  <Text style={styles.videoMeta}>{(first.size / 1024 / 1024).toFixed(1)} MB</Text>
                ) : null}
              </View>
            ) : (
              <Text style={styles.imagePickerText}>
                {target === 'post' ? 'Tap to choose photos or a video' : 'Tap to choose an image'}
              </Text>
            )}
          </TouchableOpacity>
        )}

        {target === 'post' && hasVideo ? (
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
            <View style={styles.submitRow}>
              <ActivityIndicator color={colors.white} />
              {progress ? <Text style={styles.submitProgress}>{progress}</Text> : null}
            </View>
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
  stripWrap: { marginBottom: 16 },
  strip: { gap: 10, paddingVertical: 4 },
  thumbWrap: { width: 110, height: 110, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.card },
  thumb: { width: '100%', height: '100%' },
  thumbRemove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  coverText: { color: '#ffffff', fontSize: 11, fontWeight: '600' },
  addTile: {
    width: 110,
    height: 110,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripCount: { marginTop: 8, fontSize: 13, color: colors.textSecondary },
  videoPreview: { alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16 },
  videoPreviewThumb: { width: '100%', height: '100%', justifyContent: 'flex-end', paddingBottom: 6 },
  thumbShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 52, backgroundColor: 'rgba(0,0,0,0.55)' },
  thumbPlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 52, alignItems: 'center', justifyContent: 'center' },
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
  submitRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  submitProgress: { color: colors.white, fontSize: 13 },
  submitText: { color: colors.white, fontWeight: '700', fontSize: 15 },
});
