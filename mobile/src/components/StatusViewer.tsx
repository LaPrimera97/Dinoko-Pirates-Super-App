import { useEffect, useRef, useState } from 'react';
import { Modal, View, Image, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Status } from '../api/statuses';

const DURATION_MS = 5000;

export default function StatusViewer({
  statuses,
  visible,
  onClose,
}: {
  statuses: Status[];
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setIndex(0);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: DURATION_MS,
      useNativeDriver: false,
    });
    anim.start(({ finished }) => {
      if (finished) goNext();
    });
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, index]);

  const goNext = () => {
    if (index < statuses.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  const goPrev = () => {
    if (index > 0) setIndex((i) => i - 1);
  };

  if (!visible || statuses.length === 0) return null;
  const current = statuses[index];

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.container}>
        <Image source={{ uri: current.media_url }} style={styles.image} resizeMode="contain" />

        <View style={[styles.progressRow, { top: insets.top + 8 }]}>
          {statuses.map((_, i) => (
            <View key={i} style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width:
                      i < index
                        ? '100%'
                        : i === index
                        ? progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0%', '100%'],
                          })
                        : '0%',
                  },
                ]}
              />
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.closeButton, { top: insets.top + 20 }]}
          onPress={onClose}
        >
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>

        {current.caption ? (
          <View style={[styles.captionBox, { bottom: insets.bottom + 24 }]}>
            <Text style={styles.captionText}>{current.caption}</Text>
          </View>
        ) : null}

        <View style={styles.tapZones}>
          <TouchableOpacity style={styles.tapZone} onPress={goPrev} />
          <TouchableOpacity style={styles.tapZone} onPress={goNext} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  image: { flex: 1, width: '100%' },
  progressRow: {
    position: 'absolute',
    left: 8,
    right: 8,
    flexDirection: 'row',
    gap: 4,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#fff' },
  closeButton: { position: 'absolute', right: 16, zIndex: 2 },
  closeText: { color: '#fff', fontSize: 22, fontWeight: '700' },
  captionBox: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 8,
    padding: 12,
  },
  captionText: { color: '#fff', fontSize: 15 },
  tapZones: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  tapZone: { flex: 1 },
});
