import { useState } from 'react';
import { Image, ImageStyle, Modal, Pressable, StyleProp, StyleSheet, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ZoomableImage from './ZoomableImage';

export default function ChatImage({ uri, style }: { uri: string; style?: StyleProp<ImageStyle> }) {
  const [aspectRatio, setAspectRatio] = useState(1);
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  return (
    <>
      <Pressable onPress={() => setOpen(true)}>
        <Image
          source={{ uri }}
          style={[style, { aspectRatio }]}
          resizeMode="cover"
          onLoad={(e) => {
            const { width: w, height: h } = e.nativeEvent.source;
            if (w && h) setAspectRatio(w / h);
          }}
        />
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <GestureHandlerRootView style={styles.container}>
          <ZoomableImage uri={uri} width={width} height={height} onSingleTap={() => setOpen(false)} />
          <Pressable
            onPress={() => setOpen(false)}
            hitSlop={12}
            style={[styles.closeButton, { top: insets.top + 12 }]}
          >
            <Ionicons name="close" size={30} color="#fff" />
          </Pressable>
        </GestureHandlerRootView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  closeButton: { position: 'absolute', right: 16 },
});
