import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

function formatTime(totalSeconds: number) {
  const safeSeconds = Number.isFinite(totalSeconds) && totalSeconds > 0 ? totalSeconds : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = Math.floor(safeSeconds % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

type Props = {
  durationMillis: number;
  paused: boolean;
  onCancel: () => void;
  onTogglePause: () => void;
  onStop: () => void;
};

export default function RecorderBar({ durationMillis, paused, onCancel, onTogglePause, onStop }: Props) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (paused) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [paused, pulse]);

  return (
    <View style={styles.row}>
      <TouchableOpacity onPress={onCancel} style={styles.roundButton} hitSlop={8}>
        <Ionicons name="trash-outline" size={22} color={colors.danger} />
      </TouchableOpacity>
      <View style={styles.pill}>
        <Animated.View style={[styles.dot, { opacity: pulse }]} />
        <Text style={styles.timer}>{formatTime(durationMillis / 1000)}</Text>
        <Text style={styles.status}>{paused ? 'Paused' : 'Recording'}</Text>
        <TouchableOpacity onPress={onTogglePause} hitSlop={8} style={styles.pauseButton}>
          <Ionicons name={paused ? 'mic' : 'pause'} size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
      <TouchableOpacity onPress={onStop} style={styles.stopButton} hitSlop={8}>
        <Ionicons name="stop" size={20} color={colors.white} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  roundButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  timer: { fontSize: 16, color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  status: { flex: 1, fontSize: 13, color: colors.textSecondary },
  pauseButton: { padding: 2 },
  stopButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.voiceAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
