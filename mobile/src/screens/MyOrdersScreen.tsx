import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import ErrorState from '../components/ErrorState';
import LoadingView from '../components/LoadingView';
import { useAuth } from '../context/AuthContext';
import { getMyOrders, isOrderPaid, statusLabel, verifyOrderPayment, MerchOrder } from '../api/merch';
import { showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { formatRand } from '../utils/money';
import { colors } from '../theme';

export default function MyOrdersScreen() {
  const { token } = useAuth();
  const [orders, setOrders] = useState<MerchOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setOrders(await getMyOrders(token));
      setError(null);
    } catch (e) {
      setError(friendlyError(e, "Couldn't load your orders."));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleCheck = async (order: MerchOrder) => {
    if (!token || checkingId) return;
    setCheckingId(order.id);
    try {
      const updated = await verifyOrderPayment(token, order.id);
      setOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
      if (isOrderPaid(updated.status)) {
        showToast('success', 'Payment received. Thank you!');
      } else {
        showToast('error', 'Payment not confirmed yet.');
      }
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not check the payment.'));
    } finally {
      setCheckingId(null);
    }
  };

  if (isLoading) return <LoadingView />;

  if (error && orders.length === 0) {
    return (
      <ErrorState
        message={error}
        onRetry={() => {
          setIsLoading(true);
          load();
        }}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            setIsRefreshing(true);
            load();
          }}
        />
      }
    >
      {orders.length === 0 ? (
        <Text style={styles.emptyText}>You have no orders yet.</Text>
      ) : (
        orders.map((o) => (
          <View key={o.id} style={styles.card}>
            <View style={styles.headerRow}>
              <Text style={styles.ref}>Order {o.short_ref}</Text>
              <Text style={styles.status}>{statusLabel(o.status)}</Text>
            </View>
            <Text style={styles.meta}>{new Date(o.created_at).toLocaleDateString()}</Text>
            {o.items.map((item, index) => (
              <Text key={index} style={styles.line}>
                {item.product_name} ({item.variant_label}) x {item.quantity}
              </Text>
            ))}
            <Text style={styles.meta}>
              {o.shipping_label} to {o.collection_point}, {o.delivery_area}
            </Text>
            {o.tracking_number ? <Text style={styles.meta}>Tracking: {o.tracking_number}</Text> : null}
            <Text style={styles.total}>Total: {formatRand(o.total_cents)}</Text>
            {o.status.toLowerCase() === 'pending_payment' ? (
              <TouchableOpacity
                style={[styles.checkButton, checkingId === o.id && styles.disabled]}
                onPress={() => handleCheck(o)}
                disabled={checkingId === o.id}
                accessibilityLabel={`Check payment for order ${o.short_ref}`}
              >
                {checkingId === o.id ? (
                  <ActivityIndicator color={colors.accent} />
                ) : (
                  <Text style={styles.checkText}>Check payment</Text>
                )}
              </TouchableOpacity>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, backgroundColor: colors.surface, flexGrow: 1 },
  emptyText: { fontSize: 14, color: colors.textSecondary },
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 14, marginBottom: 12, gap: 4 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ref: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  status: { fontSize: 13, fontWeight: '600', color: colors.accent },
  meta: { fontSize: 13, color: colors.textSecondary },
  line: { fontSize: 14, color: colors.textPrimary },
  total: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },
  checkButton: {
    borderWidth: 1,
    borderColor: colors.accent,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  checkText: { color: colors.accent, fontWeight: '700', fontSize: 14 },
  disabled: { opacity: 0.5 },
});
