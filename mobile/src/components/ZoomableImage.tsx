import { useState } from 'react';
import { Image, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(max, Math.max(min, value));
}

type Props = {
  uri: string;
  width: number;
  height: number;
  onZoomChange?: (zoomed: boolean) => void;
  onSingleTap?: () => void;
};

export default function ZoomableImage({ uri, width, height, onZoomChange, onSingleTap }: Props) {
  const [zoomed, setZoomed] = useState(false);
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const reportZoom = (value: boolean) => {
    setZoomed(value);
    if (onZoomChange) onZoomChange(value);
  };

  const pinch = Gesture.Pinch()
    .onStart(() => {
      startScale.value = scale.value;
      startX.value = tx.value;
      startY.value = ty.value;
      runOnJS(reportZoom)(true);
    })
    .onUpdate((e) => {
      const next = clamp(startScale.value * e.scale, 1, MAX_SCALE);
      const ratio = next / startScale.value;
      const fx = e.focalX - width / 2;
      const fy = e.focalY - height / 2;
      const maxX = (width * next - width) / 2;
      const maxY = (height * next - height) / 2;
      scale.value = next;
      tx.value = clamp(fx * (1 - ratio) + startX.value * ratio, -maxX, maxX);
      ty.value = clamp(fy * (1 - ratio) + startY.value * ratio, -maxY, maxY);
    })
    .onEnd(() => {
      if (scale.value <= 1.02) {
        scale.value = withTiming(1);
        tx.value = withTiming(0);
        ty.value = withTiming(0);
        runOnJS(reportZoom)(false);
      }
    });

  const pan = Gesture.Pan()
    .enabled(zoomed)
    .maxPointers(1)
    .onStart(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((e) => {
      const maxX = (width * scale.value - width) / 2;
      const maxY = (height * scale.value - height) / 2;
      tx.value = clamp(startX.value + e.translationX, -maxX, maxX);
      ty.value = clamp(startY.value + e.translationY, -maxY, maxY);
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((e, success) => {
      if (!success) return;
      if (scale.value > 1.02) {
        scale.value = withTiming(1);
        tx.value = withTiming(0);
        ty.value = withTiming(0);
        runOnJS(reportZoom)(false);
      } else {
        const fx = e.x - width / 2;
        const fy = e.y - height / 2;
        const maxX = (width * DOUBLE_TAP_SCALE - width) / 2;
        const maxY = (height * DOUBLE_TAP_SCALE - height) / 2;
        scale.value = withTiming(DOUBLE_TAP_SCALE);
        tx.value = withTiming(clamp(-fx * (DOUBLE_TAP_SCALE - 1), -maxX, maxX));
        ty.value = withTiming(clamp(-fy * (DOUBLE_TAP_SCALE - 1), -maxY, maxY));
        runOnJS(reportZoom)(true);
      }
    });

  const singleTap = Gesture.Tap().onEnd((_e, success) => {
    if (success && onSingleTap) runOnJS(onSingleTap)();
  });

  const composed = Gesture.Race(
    Gesture.Exclusive(doubleTap, singleTap),
    Gesture.Simultaneous(pinch, pan)
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={composed}>
      <View style={{ width, height, overflow: 'hidden' }}>
        <Animated.View style={[{ width, height }, animatedStyle]}>
          <Image source={{ uri }} style={{ width, height }} resizeMode="contain" />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
