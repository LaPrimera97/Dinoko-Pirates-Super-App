import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AdminStackParamList } from '../navigation/AdminStack';
import InlineError from '../components/InlineError';
import { friendlyError } from '../utils/friendlyError';
import { formatRand } from '../utils/money';
import { useAuth } from '../context/AuthContext';
import { statusLabel } from '../api/merch';
import { AdminMerchOrder, getAdminOrders } from '../api/adminMerch';
import { colors } from '../theme';

const FILTERS: { label: string; status?: string }[] = [
  { label: 'To pack', status: 'paid' },
  { label: 'Packed', status: 'packed' },
  { label: 'Shipped', status: 'shipped' },
  { label: 'Delivered', status: 'delivered' },
  { label: 'All' },
];

export default function AdminOrdersScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [filterIndex, setFilterIndex] = useState(0);
  const [orders, setOrders] = useState<AdminMerchOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (index: number, showSpinner: boolean) => {
      if (!token) return;
      if (showSpinner) setLoading(true);
      try {
        setOrders(await getAdminOrders(token, FILTERS[index].status));
        setError(null);
      } catch (e) {
        setError(friendlyError(e, 'Could not load orders.'));
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useFocusEffect(
    useCallback(() => {
      load(filterIndex, orders.length === 0);
    }, [load, filterIndex])
  );

  const pickFilter = (index: number) => {
    setFilterIndex(index);
    load(index, true);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load(filterIndex, false);
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <View style={styles.chipsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FILTERS.map((f, i) => (
            <TouchableOpacity
              key={f.label}
              style={[styles.chip, i === filterIndex && styles.chipSelected]}
              onPress={() => pickFilter(i)}
              accessibilityLabel={`Show ${f.label} orders`}
            >
              <Text style={[styles.chipText, i === filterIndex && styles.chipTextSelected]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 48 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {error ? <InlineError message={error} /> : null}
        {loading ? (
          <ActivityIndicator color={colors.accent} style={styles.spinner} />
        ) : orders.length === 0 ? (
          <Text style={styles.empty}>No orders here.</Text>
        ) : (
          orders.map((o) => (
            <TouchableOpacity
              key={o.id}
              style={styles.card}
              onPress={() => navigation.navigate('AdminOrderDetail', { order: o })}
            >
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>{o.short_ref}</Text>
                <Text style={styles.cardStatus}>{statusLabel(o.status)}</Text>
              </View>
              <Text style={styles.cardMeta}>
                {o.recipient_name} - {formatRand(o.total_cents)}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={2}>
                {o.items.map((i) => `${i.quantity} x ${i.product_name} (${i.variant_label})`).join(', ')}
              </Text>
              <Text style={styles.cardMeta}>{new Date(o.created_at).toLocaleDateString()}</Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  chipsWrap: { paddingTop: 12 },
  chips: { paddingHorizontal: 16, gap: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textPrimary, fontSize: 14 },
  chipTextSelected: { color: colors.white, fontWeight: '600' },
  content: { padding: 16 },
  spinner: { marginTop: 32 },
  empty: { color: colors.textSecondary, marginTop: 20 },
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 14, marginBottom: 10, gap: 3 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  cardStatus: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  cardMeta: { color: colors.textSecondary, fontSize: 13 },
});
