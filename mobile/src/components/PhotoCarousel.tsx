import { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  Pressable,
  Modal,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCachedRatio, measureRatio } from '../utils/imageRatio';

const MIN_RATIO = 0.75;
const MAX_RATIO = 1.6;

function clampRatio(r: number) {
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, r));
}

function useCoverRatio(uri: string | undefined) {
  const [ratio, setRatio] = useState(() => clampRatio(getCachedRatio(uri) ?? 1));
  useEffect(() => {
    if (!uri) return;
    let alive = true;
    measureRatio(uri).then((r) => {
      if (alive && r) setRatio(clampRatio(r));
    });
    return () => {
      alive = false;
    };
  }, [uri]);
  return ratio;
}

export function PhotoViewer({
  urls,
  startIndex,
  onClose,
}: {
  urls: string[];
  startIndex: number;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.viewer}>
        <FlatList
          data={urls}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={startIndex}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          keyExtractor={(u, i) => `${i}-${u}`}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <View style={{ width, height, justifyContent: 'center' }}>
              <Image source={{ uri: item }} style={{ width, height }} resizeMode="contain" />
            </View>
          )}
        />
        <TouchableOpacity
          style={[styles.close, { top: insets.top + 10 }]}
          onPress={onClose}
          hitSlop={12}
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={26} color="#ffffff" />
        </TouchableOpacity>
        <Text style={[styles.viewerCount, { top: insets.top + 18 }]}>
          {index + 1} / {urls.length}
        </Text>
      </View>
    </Modal>
  );
}

export default function PhotoCarousel({
  urls,
  onPressPhoto,
}: {
  urls: string[];
  onPressPhoto?: (index: number) => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const [width, setWidth] = useState(windowWidth);
  const [index, setIndex] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const ratio = useCoverRatio(urls[0]);
  const pageHeight = width / ratio;

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <View style={{ width, height: pageHeight }}>
          <FlatList
            data={urls}
            horizontal
            pagingEnabled
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            keyExtractor={(u, i) => `${i}-${u}`}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item, index: i }) => (
              <Pressable
                style={{ width, height: pageHeight }}
                onPress={() => (onPressPhoto ? onPressPhoto(i) : setViewerIndex(i))}
              >
                <Image source={{ uri: item }} style={styles.fill} resizeMode="contain" />
              </Pressable>
            )}
          />
          <View style={styles.badge} pointerEvents="none">
            <Text style={styles.badgeText}>
              {index + 1}/{urls.length}
            </Text>
          </View>
          <View style={styles.dots} pointerEvents="none">
            {urls.map((u, i) => (
              <View key={`${i}-${u}`} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>
        </View>
      )}
      {viewerIndex !== null && (
        <PhotoViewer urls={urls} startIndex={viewerIndex} onClose={() => setViewerIndex(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', backgroundColor: '#000000' },
  fill: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  badgeText: { color: '#ffffff', fontSize: 12, fontWeight: '600' },
  dots: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotActive: { backgroundColor: '#ffffff' },
  viewer: { flex: 1, backgroundColor: '#000000' },
  close: {
    position: 'absolute',
    left: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerCount: {
    position: 'absolute',
    right: 16,
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
});
