import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { colors } from '../theme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type ChartPoint = { date: string; value: number };

export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  if (n < 1000000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
}

export function plural(n: number, word: string): string {
  return `${formatCount(n)} ${word}${n === 1 ? '' : 's'}`;
}

export function formatSeconds(total: number): string {
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes < 60) return `${minutes}m ${seconds}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function parseDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function shortDate(iso: string): string {
  const dt = parseDay(iso);
  return `${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]}`;
}

export function longDate(iso: string): string {
  const dt = parseDay(iso);
  return `${WEEKDAYS[dt.getUTCDay()]} ${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]}`;
}

export function DeltaChip({ current, previous }: { current: number; previous: number }) {
  let label: string;
  let color: string = colors.textSecondary;
  if (previous === 0) {
    return null;
  } else {
    const pct = Math.round(((current - previous) / previous) * 100);
    if (pct === 0) {
      label = '0%';
    } else if (pct > 0) {
      label = `+${pct}%`;
      color = colors.success;
    } else {
      label = `${pct}%`;
      color = colors.danger;
    }
  }
  return (
    <View style={[styles.chip, { borderColor: color }]}>
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </View>
  );
}

export function StatTile({
  label,
  value,
  current,
  previous,
  note,
}: {
  label: string;
  value: string;
  current?: number;
  previous?: number;
  note?: string;
}) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
      {note ? <Text style={styles.tileNote}>{note}</Text> : null}
      {current !== undefined && previous !== undefined ? (
        <View style={styles.tileDelta}>
          <DeltaChip current={current} previous={previous} />
        </View>
      ) : null}
    </View>
  );
}

export function SkeletonBox({ height, style }: { height: number; style?: StyleProp<ViewStyle> }) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 700, useNativeDriver: false }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[{ height, borderRadius: 14, backgroundColor: colors.card, opacity }, style]} />;
}

export function RangeChips({
  ranges,
  value,
  onChange,
}: {
  ranges: number[];
  value: number;
  onChange: (days: number) => void;
}) {
  return (
    <View style={styles.rangeRow}>
      {ranges.map((d) => (
        <TouchableOpacity
          key={d}
          style={[styles.rangeChip, d === value && styles.rangeChipActive]}
          onPress={() => onChange(d)}
          accessibilityLabel={`Last ${d} days`}
        >
          <Text style={[styles.rangeText, d === value && styles.rangeTextActive]}>{d} days</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function BarChart({
  points,
  unit,
  height = 120,
}: {
  points: ChartPoint[];
  unit: string;
  height?: number;
}) {
  const [selected, setSelected] = useState(points.length - 1);
  if (points.length === 0) return null;
  const sel = Math.max(0, Math.min(selected, points.length - 1));
  const max = Math.max(1, ...points.map((p) => p.value));
  const gap = points.length > 45 ? 1 : points.length > 14 ? 2 : 6;
  return (
    <View>
      <Text style={styles.chartCaption}>
        {longDate(points[sel].date)} · {plural(points[sel].value, unit)}
      </Text>
      <View style={[styles.bars, { height, gap }]}>
        {points.map((p, i) => {
          const barHeight = p.value === 0 ? 3 : Math.max(6, Math.round((p.value / max) * height));
          return (
            <Pressable
              key={p.date}
              style={styles.barSlot}
              onPress={() => setSelected(i)}
              accessibilityLabel={`${longDate(p.date)}, ${plural(p.value, unit)}`}
            >
              <View
                style={{
                  height: barHeight,
                  width: '100%',
                  maxWidth: 28,
                  alignSelf: 'center',
                  borderRadius: 4,
                  backgroundColor: p.value === 0 ? colors.border : colors.accent,
                  opacity: i === sel ? 1 : 0.55,
                }}
              />
            </Pressable>
          );
        })}
      </View>
      {points.length <= 7 ? (
        <View style={[styles.dayRow, { gap }]}>
          {points.map((p, i) => (
            <Text key={p.date} style={[styles.dayLabel, i === sel && styles.dayLabelActive]}>
              {WEEKDAYS[parseDay(p.date).getUTCDay()]}
            </Text>
          ))}
        </View>
      ) : (
        <View style={styles.axis}>
          <Text style={styles.axisText}>{shortDate(points[0].date)}</Text>
          <Text style={styles.axisText}>{shortDate(points[points.length - 1].date)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1, alignSelf: 'flex-start' },
  chipText: { fontSize: 12, fontWeight: '600' },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tileValue: { fontSize: 26, fontWeight: '700', color: colors.textPrimary },
  tileLabel: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  tileNote: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  tileDelta: { marginTop: 8 },
  rangeRow: { flexDirection: 'row', gap: 8 },
  rangeChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rangeChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  rangeText: { color: colors.textPrimary, fontSize: 14 },
  rangeTextActive: { color: colors.white, fontWeight: '600' },
  chartCaption: { color: colors.textPrimary, fontSize: 13, marginBottom: 10 },
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisText: { color: colors.textSecondary, fontSize: 11 },
  dayRow: { flexDirection: 'row', marginTop: 6 },
  dayLabel: { flex: 1, textAlign: 'center', color: colors.textSecondary, fontSize: 11 },
  dayLabelActive: { color: colors.textPrimary, fontWeight: '700' },
});
