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
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCachedRatio, measureRatio } from '../utils/imageRatio';
import ZoomableImage from './ZoomableImage';
import PostMenuButton from './PostMenuButton';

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
  postId,
  caption,
}: {
  urls: string[];
  startIndex: number;
  onClose: () => void;
  postId?: string;
  caption?: string | null;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);
  const [locked, setLocked] = useState(false);
  const [ratios, setRatios] = useState<Record<string, number>>({});

  useEffect(() => {
    const uri = urls[index];
    if (!uri) return;
    let alive = true;
    const cached = getCachedRatio(uri);
    if (cached) {
      setRatios((prev) => (prev[uri] === cached ? prev : { ...prev, [uri]: cached }));
      return;
    }
    measureRatio(uri).then((r) => {
      if (alive && r) setRatios((prev) => ({ ...prev, [uri]: r }));
    });
    return () => {
      alive = false;
    };
  }, [index, urls]);

  const viewRatio = ratios[urls[index]];
  const imgHeight = viewRatio ? Math.min(height, width / viewRatio) : 0;
  const imgTop = viewRatio ? (height - imgHeight) / 2 : 0;
  const minMenuTop = urls.length > 1 ? insets.top + 48 : insets.top + 10;
  const menuTop = viewRatio ? Math.max(minMenuTop, imgTop + 6) : minMenuTop;

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={styles.viewer}>
        <FlatList
          data={urls}
          horizontal
          pagingEnabled
          scrollEnabled={!locked}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={startIndex}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          keyExtractor={(u, i) => `${i}-${u}`}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <ZoomableImage uri={item} width={width} height={height} onZoomChange={setLocked} />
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
        {urls.length > 1 ? (
          <Text style={[styles.viewerCount, { top: insets.top + 18 }]}>
            {index + 1} / {urls.length}
          </Text>
        ) : null}
        {postId ? (
          <PostMenuButton postId={postId} caption={caption} top={menuTop} right={14} beforeReport={onClose} />
        ) : null}
      </GestureHandlerRootView>
    </Modal>
  );
}

function PhotoPage({
  uri,
  width,
  height,
  onTap,
  onPinch,
}: {
  uri: string;
  width: number;
  height: number;
  onTap: () => void;
  onPinch: () => void;
}) {
  const pinch = Gesture.Pinch().onStart(() => {
    runOnJS(onPinch)();
  });

  return (
    <GestureDetector gesture={pinch}>
      <View style={{ width, height }}>
        <Pressable style={{ width, height }} onPress={onTap}>
          <Image source={{ uri }} style={styles.fill} resizeMode="contain" />
        </Pressable>
      </View>
    </GestureDetector>
  );
}

export default function PhotoCarousel({
  urls,
  onPressPhoto,
  postId,
  caption,
}: {
  urls: string[];
  onPressPhoto?: (index: number) => void;
  postId?: string;
  caption?: string | null;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const [width, setWidth] = useState(windowWidth);
  const [index, setIndex] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const ratio = useCoverRatio(urls[0]);
  const pageHeight = width / ratio;

  return (
    <GestureHandlerRootView style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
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
              <PhotoPage
                uri={item}
                width={width}
                height={pageHeight}
                onTap={() => (onPressPhoto ? onPressPhoto(i) : setViewerIndex(i))}
                onPinch={() => setViewerIndex(i)}
              />
            )}
          />
          <View style={styles.badge} pointerEvents="none">
            <Text style={styles.badgeText}>
              {index + 1}/{urls.length}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.expand}
            onPress={() => setViewerIndex(index)}
            hitSlop={10}
            accessibilityLabel="Expand photo"
          >
            <Ionicons name="expand-outline" size={18} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.dots} pointerEvents="none">
            {urls.map((u, i) => (
              <View key={`${i}-${u}`} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>
        </View>
      )}
      {viewerIndex !== null && (
        <PhotoViewer
          urls={urls}
          startIndex={viewerIndex}
          postId={postId}
          caption={caption}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </GestureHandlerRootView>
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
  expand: {
    position: 'absolute',
    bottom: 8,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
