import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

const BAR_COUNT = 40;
const MIN_DB = -50;

function formatTime(totalSeconds: number) {
  const safeSeconds = Number.isFinite(totalSeconds) && totalSeconds > 0 ? totalSeconds : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = Math.floor(safeSeconds % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function toLevel(db: number) {
  const level = (db - MIN_DB) / -MIN_DB;
  return Math.max(0, Math.min(1, level));
}

type Props = {
  durationMillis: number;
  metering?: number;
  paused: boolean;
  onCancel: () => void;
  onTogglePause: () => void;
  onSend: () => void;
};

export default function RecorderBar({ durationMillis, metering, paused, onCancel, onTogglePause, onSend }: Props) {
  const [levels, setLevels] = useState<number[]>([]);

  useEffect(() => {
    if (paused || metering === undefined) return;
    setLevels((prev) => [...prev, toLevel(metering)].slice(-BAR_COUNT));
  }, [metering, durationMillis, paused]);

  const padding = new Array<number>(Math.max(0, BAR_COUNT - levels.length)).fill(0);
  const bars = [...padding, ...levels];

  return (
    <View style={styles.panel}>
      <View style={styles.topRow}>
        <Text style={styles.timer}>{formatTime(durationMillis / 1000)}</Text>
        <View style={[styles.wave, paused && styles.wavePaused]}>
          {bars.map((level, index) => (
            <View
              key={index}
              style={[styles.bar, { height: 3 + level * 34, opacity: level === 0 ? 0.35 : 1 }]}
            />
          ))}
        </View>
      </View>
      <View style={styles.bottomRow}>
        <TouchableOpacity onPress={onCancel} style={styles.trashButton} hitSlop={8}>
          <Ionicons name="trash-outline" size={22} color={colors.danger} />
        </TouchableOpacity>
        <TouchableOpacity onPress={onTogglePause} style={styles.pausePill}>
          <Ionicons name={paused ? 'mic' : 'pause'} size={20} color={colors.textPrimary} />
          <Text style={styles.pauseLabel}>{paused ? 'Resume' : 'Pause'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onSend} style={styles.sendButton} hitSlop={8}>
          <Ionicons name="send" size={20} color={colors.white} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingVertical: 4, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4 },
  timer: { width: 62, fontSize: 24, color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  wave: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  wavePaused: { opacity: 0.6 },
  bar: { width: 3, borderRadius: 2, marginHorizontal: 1, backgroundColor: colors.textSecondary },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trashButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pausePill: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pauseLabel: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.voiceAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
