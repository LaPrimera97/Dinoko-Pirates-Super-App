import { useState } from 'react';
import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { PhotoViewer } from './PhotoCarousel';

const GRID_WIDTH = 220;
const GAP = 3;

export default function ChatPhotoGrid({ urls }: { urls: string[] }) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const shown = urls.slice(0, 4);
  const extra = urls.length - shown.length;
  const half = (GRID_WIDTH - GAP) / 2;

  const sizeFor = (i: number) => {
    if (urls.length === 3 && i === 0) return { width: GRID_WIDTH, height: 130 };
    return { width: half, height: half };
  };

  return (
    <View style={styles.grid}>
      {shown.map((u, i) => (
        <Pressable key={`${i}-${u}`} onPress={() => setViewerIndex(i)} style={[styles.tile, sizeFor(i)]}>
          <Image source={{ uri: u }} style={styles.fill} resizeMode="cover" />
          {i === 3 && extra > 0 ? (
            <View style={styles.more}>
              <Text style={styles.moreText}>+{extra}</Text>
            </View>
          ) : null}
        </Pressable>
      ))}
      {viewerIndex !== null && (
        <PhotoViewer urls={urls} startIndex={viewerIndex} onClose={() => setViewerIndex(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { width: GRID_WIDTH, flexDirection: 'row', flexWrap: 'wrap', gap: GAP, marginBottom: 4 },
  tile: { borderRadius: 8, overflow: 'hidden', backgroundColor: '#000000' },
  fill: { width: '100%', height: '100%' },
  more: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { color: '#ffffff', fontSize: 24, fontWeight: '700' },
});
