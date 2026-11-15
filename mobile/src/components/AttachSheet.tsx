import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { colors } from '../theme';

export type AttachItem = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
};

export default function AttachSheet({
  visible,
  items,
  onClose,
  bottomOffset,
}: {
  visible: boolean;
  items: AttachItem[];
  onClose: () => void;
  bottomOffset: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      anim.setValue(0);
      Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    }
  }, [visible, anim]);

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFill}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      <Animated.View
        style={[
          styles.sheet,
          {
            bottom: bottomOffset,
            opacity: anim,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
          },
        ]}
      >
        {items.map((item) => (
          <TouchableOpacity key={item.key} style={styles.item} onPress={item.onPress}>
            <View style={[styles.circle, { backgroundColor: item.color }]}>
              <Ionicons name={item.icon} size={26} color="#ffffff" />
            </View>
            <Text style={styles.label}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 36,
    paddingVertical: 20,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  item: { alignItems: 'center', gap: 8, minWidth: 72 },
  circle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, color: colors.textPrimary },
});
