import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

export type PreviewMedia = { uri: string; name: string; mimeType: string; thumbUri?: string | null };

export default function MediaPreview({
  visible,
  media,
  photos,
  sending,
  onSend,
  onCancel,
  onRemovePhoto,
}: {
  visible: boolean;
  media: PreviewMedia | null;
  photos?: PreviewMedia[];
  sending: boolean;
  onSend: (caption: string) => void;
  onCancel: () => void;
  onRemovePhoto?: (index: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [caption, setCaption] = useState('');
  const [bodyHeight, setBodyHeight] = useState(0);
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<PreviewMedia>>(null);

  useEffect(() => {
    if (visible) {
      setCaption('');
      setIndex(0);
    }
  }, [visible]);

  useEffect(() => {
    if (photos && index >= photos.length) {
      const next = Math.max(0, photos.length - 1);
      setIndex(next);
      if (photos.length > 1) listRef.current?.scrollToIndex({ index: next, animated: false });
    }
  }, [photos?.length]);

  if (!media) return null;
  const isImage = media.mimeType.startsWith('image/');
  const isVideo = media.mimeType.startsWith('video/');
  const multi = !!photos && photos.length > 1 && isImage;

  const title = multi && photos
    ? `${Math.min(index + 1, photos.length)} / ${photos.length}`
    : isImage
    ? 'Photo'
    : isVideo
    ? 'Video'
    : 'Document';

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={styles.root}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={onCancel} hitSlop={12} disabled={sending}>
            <Ionicons name="close" size={28} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.title}>{title}</Text>
        </View>

        <View style={styles.body} onLayout={(e) => setBodyHeight(e.nativeEvent.layout.height)}>
          {multi && photos ? (
            bodyHeight > 0 ? (
              <FlatList
                ref={listRef}
                data={photos}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(p, i) => `${i}-${p.uri}`}
                getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
                onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
                renderItem={({ item }) => (
                  <View style={{ width, height: bodyHeight }}>
                    <Image source={{ uri: item.uri }} style={{ width, height: bodyHeight }} resizeMode="contain" />
                  </View>
                )}
              />
            ) : null
          ) : isImage ? (
            <Image source={{ uri: media.uri }} style={styles.image} resizeMode="contain" />
          ) : isVideo ? (
            <View style={styles.videoWrap}>
              {media.thumbUri ? (
                <Image source={{ uri: media.thumbUri }} style={styles.image} resizeMode="contain" />
              ) : (
                <View style={styles.docIcon}>
                  <Ionicons name="videocam" size={64} color="#ffffff" />
                </View>
              )}
              <View style={styles.playBadge}>
                <Ionicons name="play" size={40} color="#ffffff" />
              </View>
            </View>
          ) : (
            <View style={styles.doc}>
              <View style={styles.docIcon}>
                <Ionicons name="document-text" size={64} color="#ffffff" />
              </View>
              <Text style={styles.docName} numberOfLines={3}>
                {media.name}
              </Text>
              <Text style={styles.docHint}>PDF document</Text>
            </View>
          )}
        </View>

        <KeyboardAvoidingView behavior="padding">
          {multi && photos ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.stripWrap}
              contentContainerStyle={styles.strip}
              keyboardShouldPersistTaps="handled"
            >
              {photos.map((p, i) => (
                <TouchableOpacity
                  key={`${i}-${p.uri}`}
                  style={[styles.stripThumb, i === index && styles.stripThumbActive]}
                  onPress={() => {
                    setIndex(i);
                    listRef.current?.scrollToIndex({ index: i, animated: true });
                  }}
                >
                  <Image source={{ uri: p.uri }} style={styles.stripImage} />
                  {onRemovePhoto ? (
                    <TouchableOpacity
                      style={styles.stripRemove}
                      onPress={() => onRemovePhoto(i)}
                      hitSlop={6}
                      disabled={sending}
                      accessibilityLabel="Remove photo"
                    >
                      <Ionicons name="close" size={12} color="#ffffff" />
                    </TouchableOpacity>
                  ) : null}
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}
          <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <TextInput
              style={styles.input}
              placeholder="Add a caption..."
              placeholderTextColor={colors.textSecondary}
              value={caption}
              onChangeText={setCaption}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity
              style={[styles.send, sending && styles.sendDisabled]}
              onPress={() => onSend(caption)}
              disabled={sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="send" size={20} color="#ffffff" />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingBottom: 12 },
  title: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  videoWrap: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  playBadge: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 5,
  },
  doc: { alignItems: 'center', gap: 14, paddingHorizontal: 32 },
  docIcon: {
    width: 120,
    height: 120,
    borderRadius: 24,
    backgroundColor: '#1f2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: { color: '#ffffff', fontSize: 16, textAlign: 'center' },
  docHint: { color: '#9ca3af', fontSize: 13 },
  stripWrap: { flexGrow: 0, paddingTop: 8 },
  strip: { gap: 8, paddingHorizontal: 12 },
  stripThumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  stripThumbActive: { borderColor: colors.accent },
  stripImage: { width: '100%', height: '100%' },
  stripRemove: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 12, paddingTop: 10 },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 46,
    borderRadius: 24,
    backgroundColor: '#1a1a1a',
    color: '#ffffff',
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 16,
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.6 },
});
