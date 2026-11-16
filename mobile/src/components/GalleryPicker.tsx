import { useEffect, useRef, useState } from 'react';
import { requireOptionalNativeModule } from 'expo';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
  useWindowDimensions,
} from 'react-native';
import type { AssetMetadata } from 'expo-media-library';
import * as FileSystem from 'expo-file-system/legacy';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon as Ionicons } from '../ui/Icon';
import type { Attachment } from '../api/messages';
import { makeVideoThumb, MAX_CHAT_VIDEO_BYTES, MAX_CHAT_PHOTOS } from '../utils/media';
import { colors } from '../theme';

type ML = typeof import('expo-media-library');

const COLUMNS = 3;
const PAGE = 60;

function loadML(): ML {
  return require('expo-media-library');
}

export async function requestGalleryPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (!requireOptionalNativeModule('ExpoMediaLibraryNext')) return false;
  try {
    const permission = await loadML().requestPermissionsAsync(false, ['photo', 'video']);
    return !!permission.granted;
  } catch {
    return false;
  }
}

type Tile = { kind: 'document' } | { kind: 'asset'; asset: AssetMetadata };

function isVideo(m: AssetMetadata) {
  return String(m.mediaType) === 'video';
}

function mimeFor(filename: string, video: boolean) {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (video) return ext === 'mov' ? 'video/quicktime' : 'video/mp4';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

function formatDuration(totalSeconds: number) {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? totalSeconds : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = Math.floor(safe % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function GalleryPicker({
  visible,
  onClose,
  onDocument,
  onDone,
}: {
  visible: boolean;
  onClose: () => void;
  onDocument: () => void;
  onDone: (items: Attachment[]) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const size = Math.floor(width / COLUMNS);

  const [assets, setAssets] = useState<AssetMetadata[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);
  const offsetRef = useRef(0);

  const fetchPage = async (offset: number) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const ml = loadML();
      const page = await new ml.Query()
        .within(ml.AssetField.MEDIA_TYPE, [ml.MediaType.IMAGE, ml.MediaType.VIDEO])
        .orderBy({ key: ml.AssetField.CREATION_TIME, ascending: false })
        .limit(PAGE)
        .offset(offset)
        .exeForMetadata();
      setAssets((prev) => (offset === 0 ? page : [...prev, ...page]));
      offsetRef.current = offset + page.length;
      setHasMore(page.length === PAGE);
    } catch {
      setError('Could not load your gallery.');
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    setAssets([]);
    setSelected([]);
    setError(null);
    setHasMore(true);
    offsetRef.current = 0;
    fetchPage(0);
  }, [visible]);

  const toggle = (a: AssetMetadata) => {
    setError(null);
    setSelected((prev) => {
      if (prev.includes(a.id)) return prev.filter((id) => id !== a.id);
      if (isVideo(a)) return [a.id];
      const firstSelected = prev.length > 0 ? assets.find((x) => x.id === prev[0]) : undefined;
      const base = firstSelected && isVideo(firstSelected) ? [] : prev;
      if (base.length >= MAX_CHAT_PHOTOS) return base;
      return [...base, a.id];
    });
  };

  const confirm = async () => {
    if (busy || selected.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const ml = loadML();
      const picked = selected
        .map((id) => assets.find((a) => a.id === id))
        .filter((a): a is AssetMetadata => !!a);
      const out: Attachment[] = [];
      for (const m of picked) {
        const video = isVideo(m);
        let uri = m.id;
        try {
          uri = await new ml.Asset(m.id).getUri();
        } catch {
          uri = m.id;
        }
        if (video) {
          try {
            const fileInfo = await FileSystem.getInfoAsync(uri);
            if (fileInfo.exists && fileInfo.size > MAX_CHAT_VIDEO_BYTES) {
              setError(`That video is ${(fileInfo.size / 1024 / 1024).toFixed(1)} MB. Chat videos can be up to 25 MB.`);
              return;
            }
          } catch {
            uri = uri;
          }
        }
        out.push({
          uri,
          name: m.filename || (video ? `video-${Date.now()}.mp4` : `photo-${Date.now()}.jpg`),
          mimeType: mimeFor(m.filename ?? '', video),
          thumbUri: video ? await makeVideoThumb(uri) : null,
        });
      }
      onDone(out);
    } catch {
      setError('Could not open the selected media. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const data: Tile[] = [{ kind: 'document' }, ...assets.map((asset) => ({ kind: 'asset' as const, asset }))];

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityLabel="Close gallery">
            <Ionicons name="close" size={26} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Gallery</Text>
          <View style={{ width: 26 }} />
        </View>

        <FlatList
          data={data}
          extraData={selected}
          numColumns={COLUMNS}
          keyExtractor={(t) => (t.kind === 'document' ? '__document' : t.asset.id)}
          onEndReachedThreshold={0.6}
          onEndReached={() => {
            if (hasMore && !loadingRef.current) fetchPage(offsetRef.current);
          }}
          ListFooterComponent={loading ? <ActivityIndicator style={{ margin: 16 }} color={colors.accent} /> : null}
          renderItem={({ item }) => {
            if (item.kind === 'document') {
              return (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={onDocument}
                  style={{ width: size, height: size, padding: 1 }}
                  accessibilityLabel="Document"
                >
                  <View style={styles.docTile}>
                    <View style={styles.docCircle}>
                      <Ionicons name="document-text" size={28} color="#ffffff" />
                    </View>
                    <Text style={styles.docLabel}>Document</Text>
                  </View>
                </TouchableOpacity>
              );
            }
            const a = item.asset;
            const video = isVideo(a);
            const idx = selected.indexOf(a.id);
            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => toggle(a)}
                style={{ width: size, height: size, padding: 1 }}
              >
                <Image source={{ uri: a.id }} style={styles.thumb} />
                {idx >= 0 ? <View style={styles.dim} pointerEvents="none" /> : null}
                {video ? (
                  <View style={styles.duration}>
                    <Ionicons name="videocam" size={12} color="#ffffff" />
                    <Text style={styles.durationText}>{formatDuration((a.duration ?? 0) / 1000)}</Text>
                  </View>
                ) : null}
                <View style={[styles.circle, idx >= 0 && styles.circleOn]}>
                  {idx >= 0 ? <Text style={styles.circleText}>{idx + 1}</Text> : null}
                </View>
              </TouchableOpacity>
            );
          }}
        />

        {error || selected.length > 0 ? (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {selected.length > 0 ? (
              <TouchableOpacity style={styles.next} onPress={confirm} disabled={busy} accessibilityLabel="Next">
                {busy ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Text style={styles.nextText}>{`Next (${selected.length})`}</Text>
                )}
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: '700' },
  thumb: { flex: 1, backgroundColor: colors.card },
  dim: { ...StyleSheet.absoluteFill, margin: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  docTile: {
    flex: 1,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  docCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#5B5FEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docLabel: { color: colors.textPrimary, fontSize: 13 },
  duration: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  durationText: { color: '#ffffff', fontSize: 11 },
  circle: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  circleText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  error: { color: colors.danger, textAlign: 'center', marginBottom: 8 },
  next: {
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.voiceAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextText: { color: colors.white, fontSize: 15, fontWeight: '700' },
});
