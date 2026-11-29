import { useCallback, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../navigation/MainStack';
import ErrorState from '../components/ErrorState';
import LoadingView from '../components/LoadingView';
import { getProducts, ShopProduct } from '../api/merch';
import { friendlyError } from '../utils/friendlyError';
import { formatRand } from '../utils/money';
import { colors } from '../theme';

export default function ShopScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setProducts(await getProducts());
      setError(null);
    } catch (e) {
      setError(friendlyError(e, "Couldn't load the shop."));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (isLoading) return <LoadingView />;

  if (error && products.length === 0) {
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
      <TouchableOpacity
        style={styles.ordersRow}
        onPress={() => navigation.navigate('MyOrders')}
        accessibilityLabel="My orders"
      >
        <Ionicons name="receipt-outline" size={18} color={colors.accent} />
        <Text style={styles.ordersText}>My orders</Text>
      </TouchableOpacity>

      {products.length === 0 ? (
        <Text style={styles.emptyText}>No merch yet. Check back soon.</Text>
      ) : (
        products.map((p) => {
          const inStock = p.variants.some((v) => v.in_stock);
          return (
            <TouchableOpacity
              key={p.id}
              style={styles.card}
              onPress={() => navigation.navigate('Product', { product: p })}
              accessibilityLabel={`Open ${p.name}`}
            >
              {p.image_url ? (
                <Image source={{ uri: p.image_url }} style={styles.image} resizeMode="contain" />
              ) : (
                <View style={[styles.image, styles.placeholder]}>
                  <Ionicons name="bag-handle-outline" size={40} color={colors.placeholder} />
                </View>
              )}
              <View style={styles.cardBody}>
                <Text style={styles.name}>{p.name}</Text>
                <Text style={styles.price}>{formatRand(p.price_cents)}</Text>
                {!inStock ? <Text style={styles.soldOut}>Out of stock</Text> : null}
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, backgroundColor: colors.surface, flexGrow: 1 },
  ordersRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  ordersText: { fontSize: 14, fontWeight: '600', color: colors.accent },
  emptyText: { fontSize: 14, color: colors.textSecondary },
  card: { backgroundColor: colors.card, borderRadius: 8, overflow: 'hidden', marginBottom: 16 },
  image: { width: '100%', height: 220 },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.border },
  cardBody: { padding: 14 },
  name: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  price: { fontSize: 15, color: colors.textPrimary, marginTop: 4 },
  soldOut: { fontSize: 13, color: colors.danger, marginTop: 4, fontWeight: '600' },
});
