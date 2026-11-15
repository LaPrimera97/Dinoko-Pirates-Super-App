import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../navigation/MainStack';
import { colors } from '../theme';

export default function ShopLinks() {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.row}
        onPress={() => navigation.navigate('Shop')}
        accessibilityLabel="Open shop"
      >
        <Ionicons name="bag-handle-outline" size={20} color={colors.accent} />
        <Text style={styles.text}>Shop</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.row}
        onPress={() => navigation.navigate('MyOrders')}
        accessibilityLabel="Open my orders"
      >
        <Ionicons name="receipt-outline" size={20} color={colors.accent} />
        <Text style={styles.text}>My orders</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 24, paddingTop: 8, gap: 8, backgroundColor: colors.surface },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  text: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
});
