import { useState } from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { getCachedRatio } from '../utils/imageRatio';
import { PhotoViewer } from './PhotoCarousel';

export default function SinglePhoto({
  uri,
  style,
  postId,
  caption,
}: {
  uri: string;
  style?: StyleProp<ImageStyle>;
  postId?: string;
  caption?: string | null;
}) {
  const [aspectRatio, setAspectRatio] = useState(() => getCachedRatio(uri) ?? 1);
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Image
        source={{ uri }}
        style={[style, { aspectRatio }]}
        resizeMode="cover"
        onLoad={(e) => {
          const ne: any = e.nativeEvent;
          const src = ne.source ?? ne.target ?? {};
          const width = src.width ?? src.naturalWidth;
          const height = src.height ?? src.naturalHeight;
          if (width && height) setAspectRatio(width / height);
        }}
      />
      <TouchableOpacity
        style={styles.expand}
        onPress={() => setOpen(true)}
        hitSlop={10}
        accessibilityLabel="Expand photo"
      >
        <Ionicons name="expand-outline" size={18} color="#ffffff" />
      </TouchableOpacity>
      {open && <PhotoViewer urls={[uri]} startIndex={0} postId={postId} caption={caption} onClose={() => setOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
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
});
