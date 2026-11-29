import { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../navigation/MainStack';
import { showToast } from '../ui/FeedbackProvider';
import { formatRand } from '../utils/money';
import { colors } from '../theme';
import { track } from '../utils/analytics';

export default function ProductScreen({ route, navigation }: NativeStackScreenProps<MainStackParamList, 'Product'>) {
  const { product } = route.params;
  const insets = useSafeAreaInsets();
  const inStock = product.variants.filter((v) => v.in_stock);
  const [selectedId, setSelectedId] = useState<string | null>(inStock.length === 1 ? inStock[0].id : null);
  const [quantity, setQuantity] = useState(1);
  const selected = product.variants.find((v) => v.id === selectedId) ?? null;
  const canBuy = inStock.length > 0;

  useEffect(() => {
    track('product_view', { target_id: product.id });
  }, [product.id]);

  const handleBuy = () => {
    if (!selected) {
      showToast('error', 'Choose an option first.');
      return;
    }
    track('checkout_start', { target_id: product.id, value: product.price_cents * quantity });
    navigation.navigate('Checkout', {
      product,
      variantId: selected.id,
      variantLabel: selected.label,
      quantity,
    });
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { paddingBottom: 24 + insets.bottom }]}>
      {product.image_url ? (
        <Image source={{ uri: product.image_url }} style={styles.image} resizeMode="contain" />
      ) : (
        <View style={[styles.image, styles.placeholder]}>
          <Ionicons name="bag-handle-outline" size={48} color={colors.placeholder} />
        </View>
      )}
      <Text style={styles.name}>{product.name}</Text>
      <Text style={styles.price}>{formatRand(product.price_cents)}</Text>
      {product.description ? <Text style={styles.description}>{product.description}</Text> : null}

      {product.variants.length > 0 ? (
        <>
          <Text style={styles.label}>Option</Text>
          <View style={styles.chips}>
            {product.variants.map((v) => {
              const isSelected = v.id === selectedId;
              return (
                <TouchableOpacity
                  key={v.id}
                  style={[styles.chip, isSelected && styles.chipSelected, !v.in_stock && styles.chipDisabled]}
                  disabled={!v.in_stock}
                  onPress={() => setSelectedId(v.id)}
                  accessibilityLabel={`Option ${v.label}`}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{v.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      ) : null}

      {canBuy ? (
        <>
          <Text style={styles.label}>Quantity</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepButton}
              onPress={() => setQuantity((q) => Math.max(1, q - 1))}
              accessibilityLabel="Decrease quantity"
            >
              <Ionicons name="remove" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.quantity}>{quantity}</Text>
            <TouchableOpacity
              style={styles.stepButton}
              onPress={() => setQuantity((q) => Math.min(10, q + 1))}
              accessibilityLabel="Increase quantity"
            >
              <Ionicons name="add" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <Text style={styles.total}>Total before delivery: {formatRand(product.price_cents * quantity)}</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={handleBuy} accessibilityLabel="Buy now">
            <Text style={styles.primaryText}>Buy now</Text>
          </TouchableOpacity>
        </>
      ) : (
        <Text style={styles.soldOut}>Out of stock</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, backgroundColor: colors.surface, flexGrow: 1 },
  image: { width: '100%', height: 280, borderRadius: 8, marginBottom: 16 },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.border },
  name: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  price: { fontSize: 18, color: colors.textPrimary, marginTop: 4 },
  description: { fontSize: 14, color: colors.textPrimary, lineHeight: 20, marginTop: 12 },
  label: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginTop: 20, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipDisabled: { opacity: 0.4 },
  chipText: { fontSize: 14, color: colors.textPrimary },
  chipTextSelected: { color: colors.white, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantity: { fontSize: 16, fontWeight: '600', color: colors.textPrimary, minWidth: 24, textAlign: 'center' },
  total: { fontSize: 14, color: colors.textSecondary, marginTop: 16 },
  primaryButton: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  primaryText: { color: colors.white, fontWeight: '700', fontSize: 15 },
  soldOut: { fontSize: 15, color: colors.danger, fontWeight: '600', marginTop: 20 },
});
