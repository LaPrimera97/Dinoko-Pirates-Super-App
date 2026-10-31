import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../navigation/MainStack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import {
  createOrder,
  getShippingRates,
  isOrderPaid,
  verifyOrderPayment,
  MerchOrder,
  ShippingRate,
} from '../api/merch';
import { showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { formatRand } from '../utils/money';
import { colors } from '../theme';

export default function CheckoutScreen({ route, navigation }: NativeStackScreenProps<MainStackParamList, 'Checkout'>) {
  const { product, variantId, variantLabel, quantity } = route.params;
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [rates, setRates] = useState<ShippingRate[]>([]);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [rateId, setRateId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [collection, setCollection] = useState('');
  const [isPaying, setIsPaying] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<MerchOrder | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const checkingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getShippingRates()
      .then((list) => {
        if (cancelled) return;
        setRates(list);
        if (list.length === 1) setRateId(list[0].id);
      })
      .catch((e) => {
        if (!cancelled) setError(friendlyError(e, "Couldn't load delivery options."));
      })
      .finally(() => {
        if (!cancelled) setRatesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedRate = rates.find((r) => r.id === rateId) ?? null;
  const subtotal = product.price_cents * quantity;
  const shipping = selectedRate?.price_cents ?? 0;
  const total = subtotal + shipping;

  const checkPayment = useCallback(
    async (silent: boolean) => {
      if (!token || !pendingOrder || checkingRef.current) return;
      checkingRef.current = true;
      setIsChecking(true);
      try {
        const updated = await verifyOrderPayment(token, pendingOrder.id);
        if (isOrderPaid(updated.status)) {
          showToast('success', 'Payment received. Thank you!');
          navigation.replace('MyOrders');
          return;
        }
        setNotice('Payment not confirmed yet. If you have paid, wait a moment and tap Check payment.');
      } catch (e) {
        if (!silent) setError(friendlyError(e, 'Could not check the payment. Please try again.'));
      } finally {
        checkingRef.current = false;
        setIsChecking(false);
      }
    },
    [token, pendingOrder, navigation]
  );

  useEffect(() => {
    if (!pendingOrder) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkPayment(true);
    });
    return () => sub.remove();
  }, [pendingOrder, checkPayment]);

  const openPayment = (url: string) => {
    Linking.openURL(url).catch(() => setError('Could not open the payment page.'));
  };

  const handlePay = async () => {
    if (!token || isPaying) return;
    setError(null);
    if (!rateId) {
      setError('Choose a delivery option.');
      return;
    }
    if (!name.trim() || !area.trim() || !collection.trim()) {
      setError('Fill in your name, delivery area and collection point.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Enter a valid phone number.');
      return;
    }
    setIsPaying(true);
    try {
      const result = await createOrder(token, {
        items: [{ variant_id: variantId, quantity }],
        shipping_rate_id: rateId,
        recipient_name: name.trim(),
        recipient_phone: phone.trim(),
        delivery_area: area.trim(),
        collection_point: collection.trim(),
      });
      setPendingOrder(result.order);
      setPaymentUrl(result.payment_url);
      openPayment(result.payment_url);
    } catch (e) {
      setError(friendlyError(e, 'Could not start the payment. Please try again.'));
    } finally {
      setIsPaying(false);
    }
  };

  if (pendingOrder) {
    return (
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: 24 + insets.bottom }]}>
        <Text style={styles.title}>Complete your payment</Text>
        <Text style={styles.body}>
          Order {pendingOrder.short_ref} is reserved for you. Pay in your browser, then come back to the app.
        </Text>
        <Text style={styles.total}>Total: {formatRand(pendingOrder.total_cents)}</Text>
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => paymentUrl && openPayment(paymentUrl)}
          accessibilityLabel="Open payment page"
        >
          <Text style={styles.primaryText}>Open payment page</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.secondaryButton, isChecking && styles.disabled]}
          onPress={() => checkPayment(false)}
          disabled={isChecking}
          accessibilityLabel="Check payment"
        >
          {isChecking ? <ActivityIndicator color={colors.accent} /> : <Text style={styles.secondaryText}>Check payment</Text>}
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior="padding"
    >
      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Checkout</Text>
        <View style={styles.summary}>
          <Text style={styles.summaryLine}>
            {product.name} ({variantLabel}) x {quantity}
          </Text>
          <Text style={styles.summaryLine}>Items: {formatRand(subtotal)}</Text>
          <Text style={styles.summaryLine}>Delivery: {selectedRate ? formatRand(shipping) : 'choose below'}</Text>
          <Text style={styles.total}>Total: {formatRand(total)}</Text>
        </View>

        <Text style={styles.label}>Delivery option</Text>
        {ratesLoading ? (
          <ActivityIndicator color={colors.accent} />
        ) : rates.length === 0 ? (
          <Text style={styles.body}>Delivery is not set up yet.</Text>
        ) : (
          <View style={styles.chips}>
            {rates.map((r) => {
              const isSelected = r.id === rateId;
              return (
                <TouchableOpacity
                  key={r.id}
                  style={[styles.chip, isSelected && styles.chipSelected]}
                  onPress={() => setRateId(r.id)}
                  accessibilityLabel={`Delivery ${r.label}`}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                    {r.label} - {formatRand(r.price_cents)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text style={styles.label}>Your name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Full name"
          placeholderTextColor={colors.placeholder}
          maxLength={80}
          accessibilityLabel="Recipient name"
        />
        <Text style={styles.label}>Phone number</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="Phone for the delivery SMS"
          placeholderTextColor={colors.placeholder}
          keyboardType="phone-pad"
          maxLength={20}
          accessibilityLabel="Recipient phone"
        />
        <Text style={styles.label}>Delivery area</Text>
        <TextInput
          style={styles.input}
          value={area}
          onChangeText={setArea}
          placeholder="Town or area"
          placeholderTextColor={colors.placeholder}
          maxLength={120}
          accessibilityLabel="Delivery area"
        />
        <Text style={styles.label}>Collection point</Text>
        <TextInput
          style={styles.input}
          value={collection}
          onChangeText={setCollection}
          placeholder="Paxi point or PostNet branch"
          placeholderTextColor={colors.placeholder}
          maxLength={160}
          accessibilityLabel="Collection point"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity
          style={[styles.primaryButton, isPaying && styles.disabled]}
          onPress={handlePay}
          disabled={isPaying}
          accessibilityLabel="Pay now"
        >
          {isPaying ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Pay {formatRand(total)}</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.surface },
  container: { padding: 24, backgroundColor: colors.surface, flexGrow: 1 },
  title: { fontSize: 20, fontWeight: '700', color: colors.textPrimary, marginBottom: 12 },
  body: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  summary: { backgroundColor: colors.card, borderRadius: 8, padding: 14, gap: 4 },
  summaryLine: { fontSize: 14, color: colors.textPrimary },
  total: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginTop: 8 },
  label: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginTop: 18, marginBottom: 8 },
  chips: { gap: 8 },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 14, color: colors.textPrimary },
  chipTextSelected: { color: colors.white, fontWeight: '600' },
  input: {
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 12,
    fontSize: 15,
    color: colors.textPrimary,
  },
  error: { fontSize: 13, color: colors.danger, marginTop: 14 },
  notice: { fontSize: 13, color: colors.textSecondary, marginTop: 12, lineHeight: 18 },
  primaryButton: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryText: { color: colors.white, fontWeight: '700', fontSize: 15 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  secondaryText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
  disabled: { opacity: 0.5 },
});
