import { useState } from 'react';
import { Image, ImageStyle, Modal, Pressable, StyleProp, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ChatImage({ uri, style }: { uri: string; style?: StyleProp<ImageStyle> }) {
  const [aspectRatio, setAspectRatio] = useState(1);
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();

  return (
    <>
      <Pressable onPress={() => setOpen(true)}>
        <Image
          source={{ uri }}
          style={[style, { aspectRatio }]}
          resizeMode="cover"
          onLoad={(e) => {
            const { width, height } = e.nativeEvent.source;
            if (width && height) setAspectRatio(width / height);
          }}
        />
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={styles.container}>
          <Pressable style={styles.fill} onPress={() => setOpen(false)}>
            <Image source={{ uri }} style={styles.fill} resizeMode="contain" />
          </Pressable>
          <Pressable
            onPress={() => setOpen(false)}
            hitSlop={12}
            style={[styles.closeButton, { top: insets.top + 12 }]}
          >
            <Ionicons name="close" size={30} color="#fff" />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  fill: { flex: 1 },
  closeButton: { position: 'absolute', right: 16 },
});
