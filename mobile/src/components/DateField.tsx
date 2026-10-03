import { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { MONTHS, formatDay, parseDate, toIso } from '../utils/eventDates';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function buildWeeks(year: number, month: number): (number | null)[][] {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

type Props = {
  label: string;
  value: string | null;
  onChange: (iso: string | null) => void;
  optional?: boolean;
};

export default function DateField({ label, value, onChange, optional }: Props) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(new Date().getMonth());

  const openPicker = () => {
    const base = value ? parseDate(value) : new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const pick = (day: number) => {
    onChange(toIso(new Date(viewYear, viewMonth, day)));
    setOpen(false);
  };

  const todayIso = toIso(new Date());
  const weeks = buildWeeks(viewYear, viewMonth);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.field} onPress={openPicker}>
        <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
        <Text style={value ? styles.valueText : styles.placeholderText}>
          {value ? formatDay(value) : 'Choose a date'}
        </Text>
      </TouchableOpacity>

      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={[styles.modal, { paddingTop: insets.top + 12 }]}>
          <View style={styles.topBar}>
            <TouchableOpacity onPress={() => setOpen(false)} hitSlop={12}>
              <Ionicons name="close" size={28} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{label}</Text>
            <View style={styles.topBarSpacer} />
          </View>

          <View style={styles.monthRow}>
            <TouchableOpacity onPress={() => shiftMonth(-1)} hitSlop={12}>
              <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.monthTitle}>
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity onPress={() => shiftMonth(1)} hitSlop={12}>
              <Ionicons name="chevron-forward" size={26} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((name) => (
              <Text key={name} style={styles.weekday}>
                {name}
              </Text>
            ))}
          </View>

          {weeks.map((week, weekIndex) => (
            <View key={weekIndex} style={styles.weekRow}>
              {week.map((day, dayIndex) => {
                if (day === null) return <View key={dayIndex} style={styles.cell} />;
                const iso = toIso(new Date(viewYear, viewMonth, day));
                const selected = iso === value;
                const isToday = iso === todayIso;
                return (
                  <TouchableOpacity key={dayIndex} style={styles.cell} onPress={() => pick(day)}>
                    <View
                      style={[styles.dayCircle, selected && styles.daySelected, !selected && isToday && styles.dayToday]}
                    >
                      <Text style={[styles.dayText, selected && styles.dayTextSelected]}>{day}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}

          {optional && value ? (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              <Text style={styles.clearText}>Clear date</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
  },
  valueText: { color: colors.textPrimary, fontSize: 15 },
  placeholderText: { color: colors.placeholder, fontSize: 15 },
  modal: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  topBarSpacer: { width: 28 },
  modalTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '700' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  monthTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '600' },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: colors.textSecondary, fontSize: 12, paddingVertical: 8 },
  cell: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: colors.accent },
  dayToday: { borderWidth: 1, borderColor: colors.accent },
  dayText: { color: colors.textPrimary, fontSize: 15 },
  dayTextSelected: { color: colors.white, fontWeight: '700' },
  clearButton: { alignSelf: 'center', marginTop: 24, padding: 12 },
  clearText: { color: colors.danger, fontWeight: '600' },
});
