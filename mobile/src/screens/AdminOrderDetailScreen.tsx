import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AdminStackParamList } from '../navigation/AdminStack';
import InlineError from '../components/InlineError';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { formatRand } from '../utils/money';
import { useAuth } from '../context/AuthContext';
import { statusLabel } from '../api/merch';
import { AdminMerchOrder, refundOrder, updateOrderStatus } from '../api/adminMerch';
import { colors } from '../theme';

const NEXT_STEP: Record<string, { status: 'packed' | 'shipped' | 'delivered'; label: string }> = {
  paid: { status: 'packed', label: 'Mark as packed' },
  packed: { status: 'shipped', label: 'Mark as shipped' },
  shipped: { status: 'delivered', label: 'Mark as delivered' },
};

const REFUNDABLE = ['paid', 'packed', 'shipped', 'delivered', 'needs_refund', 'refund_failed'];

export default function AdminOrderDetailScreen({
  route,
}: NativeStackScreenProps<AdminStackParamList, 'AdminOrderDetail'>) {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<AdminMerchOrder>(route.params.order);
  const [tracking, setTracking] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const status = order.status.toLowerCase();
  const next = NEXT_STEP[status];
  const canRefund = REFUNDABLE.includes(status);

  const handleNext = async () => {
    if (!token || !next || busy) return;
    if (next.status !== 'packed') {
      const ok = await confirmAction({
        title: next.label + '?',
        message:
          next.status === 'shipped'
            ? 'The fan gets a notification that order ' + order.short_ref + ' has been shipped.'
            : 'The fan gets a notification that order ' + order.short_ref + ' was delivered.',
        confirmLabel: 'Yes',
        destructive: false,
      });
      if (!ok) return;
    }
    setBusy(true);
    setError(null);
    try {
      const trackingValue = next.status === 'shipped' && tracking.trim() ? tracking.trim() : undefined;
      const updated = await updateOrderStatus(token, order.id, next.status, trackingValue);
      setOrder(updated);
      setTracking('');
      showToast('success', 'Order updated.');
    } catch (e) {
      setError(friendlyError(e, 'Could not update the order.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async () => {
    if (!token || busy) return;
    const ok = await confirmAction({
      title: 'Refund this order?',
      message:
        'This sends ' + formatRand(order.total_cents) + ' back to the fan through Paystack. It cannot be undone.',
      confirmLabel: 'Refund',
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await refundOrder(token, order.id);
      setOrder(updated);
      showToast('success', 'Refund started.');
    } catch (e) {
      setError(friendlyError(e, 'Could not start the refund.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 48 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>Order {order.short_ref}</Text>
        <Text style={styles.status}>{statusLabel(order.status)}</Text>

        <Text style={styles.section}>Items</Text>
        <View style={styles.box}>
          {order.items.map((i, index) => (
            <Text key={index} style={styles.line}>
              {i.quantity} x {i.product_name} ({i.variant_label}) - {formatRand(i.unit_price_cents * i.quantity)}
            </Text>
          ))}
          <Text style={styles.line}>Items: {formatRand(order.subtotal_cents)}</Text>
          <Text style={styles.line}>
            Delivery ({order.shipping_label}): {formatRand(order.shipping_cents)}
          </Text>
          <Text style={styles.total}>Total: {formatRand(order.total_cents)}</Text>
        </View>

        <Text style={styles.section}>Deliver to</Text>
        <View style={styles.box}>
          <Text style={styles.line} selectable>
            {order.recipient_name}
          </Text>
          <Text style={styles.line} selectable>
            {order.recipient_phone}
          </Text>
          <Text style={styles.line}>Courier: {order.shipping_label}</Text>
          <Text style={styles.line}>Delivery area: {order.delivery_area}</Text>
          <Text style={styles.line}>Collection point: {order.collection_point}</Text>
          {order.customer_username ? <Text style={styles.line}>Account: {order.customer_username}</Text> : null}
          {order.tracking_number ? <Text style={styles.line}>Tracking: {order.tracking_number}</Text> : null}
        </View>

        <Text style={styles.meta}>
          Ordered {new Date(order.created_at).toLocaleString()}
          {order.paid_at ? '\nPaid ' + new Date(order.paid_at).toLocaleString() : ''}
        </Text>

        {status === 'packed' ? (
          <>
            <Text style={styles.section}>Tracking number (optional)</Text>
            <TextInput
              style={styles.input}
              value={tracking}
              onChangeText={setTracking}
              placeholder="Paxi or PostNet tracking number"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={60}
              accessibilityLabel="Tracking number"
            />
          </>
        ) : null}

        {error ? <InlineError message={error} /> : null}

        {next ? (
          <TouchableOpacity
            style={[styles.primaryButton, busy && styles.disabled]}
            onPress={handleNext}
            disabled={busy}
            accessibilityLabel={next.label}
          >
            {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>{next.label}</Text>}
          </TouchableOpacity>
        ) : null}

        {status === 'refund_pending' || status === 'needs_refund' ? (
          <Text style={styles.meta}>A refund for this order is in progress.</Text>
        ) : null}
        {status === 'refunded' ? <Text style={styles.meta}>This order has been refunded.</Text> : null}
        {status === 'pending_payment' ? <Text style={styles.meta}>The fan has not paid for this order yet.</Text> : null}

        {canRefund ? (
          <TouchableOpacity
            style={[styles.refundButton, busy && styles.disabled]}
            onPress={handleRefund}
            disabled={busy}
            accessibilityLabel="Refund order"
          >
            <Text style={styles.refundText}>Refund order</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20 },
  heading: { color: colors.textPrimary, fontSize: 20, fontWeight: '700' },
  status: { color: colors.accent, fontSize: 15, fontWeight: '600', marginTop: 4 },
  section: { color: colors.textPrimary, fontSize: 14, fontWeight: '700', marginTop: 20, marginBottom: 8 },
  box: { backgroundColor: colors.card, borderRadius: 8, padding: 14, gap: 4 },
  line: { color: colors.textPrimary, fontSize: 14 },
  total: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', marginTop: 6 },
  meta: { color: colors.textSecondary, fontSize: 13, marginTop: 16, lineHeight: 19 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  refundButton: {
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
  },
  refundText: { color: colors.danger, fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.6 },
});
