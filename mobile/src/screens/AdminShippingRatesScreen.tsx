import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import InlineError from '../components/InlineError';
import LoadingView from '../components/LoadingView';
import { showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { formatRand } from '../utils/money';
import { useAuth } from '../context/AuthContext';
import type { ShippingRate } from '../api/merch';
import { createShippingRate, getAdminShippingRates, updateShippingRate } from '../api/adminMerch';
import { colors } from '../theme';

const METHOD_NAMES: Record<string, string> = { paxi: 'Paxi', postnet: 'PostNet' };

function randToCents(text: string): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(parseFloat(cleaned) * 100);
  return cents <= 1000000 ? cents : null;
}

export default function AdminShippingRatesScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [rates, setRates] = useState<ShippingRate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ShippingRate | 'new' | null>(null);
  const [method, setMethod] = useState<'paxi' | 'postnet'>('paxi');
  const [label, setLabel] = useState('');
  const [priceText, setPriceText] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setRates(await getAdminShippingRates(token));
      setError(null);
    } catch (e) {
      setError(friendlyError(e, 'Could not load delivery options.'));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openForm = (target: ShippingRate | 'new') => {
    setError(null);
    if (target === 'new') {
      setMethod('paxi');
      setLabel('');
      setPriceText('');
      setIsActive(true);
    } else {
      setMethod(target.method === 'postnet' ? 'postnet' : 'paxi');
      setLabel(target.label);
      setPriceText((target.price_cents / 100).toFixed(2));
      setIsActive(target.is_active);
    }
    setEditing(target);
  };

  const handleSave = async () => {
    if (!token || !editing || isSaving) return;
    if (!label.trim()) {
      setError('Please enter a name for this delivery option.');
      return;
    }
    const cents = randToCents(priceText);
    if (cents === null) {
      setError('Enter the price in rand, for example 60 or 59.90.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      if (editing === 'new') {
        await createShippingRate(token, { method, label: label.trim(), price_cents: cents });
      } else {
        await updateShippingRate(token, editing.id, {
          label: label.trim(),
          price_cents: cents,
          is_active: isActive,
        });
      }
      setEditing(null);
      await load();
      showToast('success', 'Delivery option saved.');
    } catch (e) {
      setError(friendlyError(e, 'Could not save the delivery option.'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <LoadingView />;

  if (editing) {
    return (
      <KeyboardAvoidingView style={styles.container} behavior="padding">
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 48 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.heading}>{editing === 'new' ? 'New delivery option' : 'Edit delivery option'}</Text>

          <Text style={styles.label}>Courier</Text>
          {editing === 'new' ? (
            <View style={styles.chips}>
              {(['paxi', 'postnet'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.chip, method === m && styles.chipSelected]}
                  onPress={() => setMethod(m)}
                  accessibilityLabel={`Courier ${METHOD_NAMES[m]}`}
                >
                  <Text style={[styles.chipText, method === m && styles.chipTextSelected]}>{METHOD_NAMES[m]}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <Text style={styles.fixed}>{METHOD_NAMES[method]}</Text>
          )}

          <Text style={styles.label}>Name shown to fans</Text>
          <TextInput
            style={styles.input}
            value={label}
            onChangeText={setLabel}
            placeholder="Paxi"
            placeholderTextColor={colors.placeholder}
            maxLength={60}
            accessibilityLabel="Delivery option name"
          />

          <Text style={styles.label}>Price (rand)</Text>
          <TextInput
            style={styles.input}
            value={priceText}
            onChangeText={setPriceText}
            placeholder="60.00"
            placeholderTextColor={colors.placeholder}
            keyboardType="decimal-pad"
            maxLength={10}
            accessibilityLabel="Delivery price in rand"
          />

          {editing !== 'new' ? (
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Available to fans</Text>
              <Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: colors.accent }} />
            </View>
          ) : null}

          {error ? <InlineError message={error} /> : null}

          <TouchableOpacity
            style={[styles.primaryButton, isSaving && styles.disabled]}
            onPress={handleSave}
            disabled={isSaving}
            accessibilityLabel="Save delivery option"
          >
            {isSaving ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Save</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => setEditing(null)}>
            <Text style={styles.secondaryText}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: 48 + insets.bottom }]}
    >
      <TouchableOpacity style={styles.primaryButton} onPress={() => openForm('new')} accessibilityLabel="Add delivery option">
        <Text style={styles.primaryText}>Add delivery option</Text>
      </TouchableOpacity>

      {error ? <InlineError message={error} /> : null}

      {rates.length === 0 ? (
        <Text style={styles.empty}>No delivery options yet.</Text>
      ) : (
        rates.map((rate) => (
          <TouchableOpacity
            key={rate.id}
            style={[styles.card, !rate.is_active && styles.cardDimmed]}
            onPress={() => openForm(rate)}
          >
            <Text style={styles.cardTitle}>
              {rate.label} - {formatRand(rate.price_cents)}
            </Text>
            <Text style={styles.cardMeta}>
              {METHOD_NAMES[rate.method] ?? rate.method}
              {rate.is_active ? '' : ' - hidden from fans'}
            </Text>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20 },
  heading: { color: colors.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: 20 },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  fixed: { color: colors.textSecondary, fontSize: 15, marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    color: colors.textPrimary,
    marginBottom: 16,
  },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textPrimary, fontSize: 14 },
  chipTextSelected: { color: colors.white, fontWeight: '600' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  switchLabel: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  primaryButton: { backgroundColor: colors.accent, borderRadius: 8, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.6 },
  secondaryButton: { alignItems: 'center', paddingVertical: 14 },
  secondaryText: { color: colors.textSecondary, fontWeight: '600' },
  empty: { color: colors.textSecondary, marginTop: 20 },
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 14, marginTop: 10 },
  cardDimmed: { opacity: 0.6 },
  cardTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  cardMeta: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
});
