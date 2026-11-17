import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AdminStackParamList } from '../navigation/AdminStack';
import BrandHeader from '../components/BrandHeader';
import StatusViewer from '../components/StatusViewer';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';
import { getStatuses, Status } from '../api/statuses';
import { colors } from '../theme';

type Target =
  | 'AdminBrand'
  | 'AdminEvents'
  | 'AdminAssistant'
  | 'AdminAnalytics'
  | 'AdminOrders'
  | 'AdminProducts'
  | 'AdminShippingRates'
  | 'AdminReports'
  | 'AdminSettings';

const ROWS: { label: string; icon: keyof typeof Ionicons.glyphMap; target: Target }[] = [
  { label: 'Brand Profile', icon: 'person-circle-outline', target: 'AdminBrand' },
  { label: 'Events', icon: 'calendar-outline', target: 'AdminEvents' },
  { label: 'Event Assistant', icon: 'sparkles-outline', target: 'AdminAssistant' },
  { label: 'Analytics', icon: 'stats-chart-outline', target: 'AdminAnalytics' },
  { label: 'Shop orders', icon: 'receipt-outline', target: 'AdminOrders' },
  { label: 'Shop products', icon: 'bag-handle-outline', target: 'AdminProducts' },
  { label: 'Delivery rates', icon: 'cube-outline', target: 'AdminShippingRates' },
  { label: 'Reports', icon: 'flag-outline', target: 'AdminReports' },
  { label: 'Settings', icon: 'settings-outline', target: 'AdminSettings' },
];

export default function AdminManageScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const { brand, refreshBrand } = useBrand();
  const { token, role } = useAuth();
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [viewerVisible, setViewerVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshBrand();
      (async () => {
        try {
          setStatuses(await getStatuses(token));
        } catch {
          return;
        }
      })();
    }, [token, refreshBrand])
  );

  return (
    <View style={styles.container}>
      <BrandHeader
        brand={brand}
        hasStatus={statuses.length > 0}
        onPhotoPress={() => setViewerVisible(true)}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          {ROWS.map((row, i) => (
            <TouchableOpacity
              key={row.target}
              style={[styles.row, i > 0 && styles.rowBorder]}
              onPress={() => navigation.navigate(row.target)}
            >
              <Ionicons name={row.icon} size={24} color={colors.textPrimary} />
              <Text style={styles.label}>{row.label}</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
      <StatusViewer
        statuses={statuses}
        visible={viewerVisible}
        onClose={() => setViewerVisible(false)}
        token={token}
        canReact={role !== 'admin'}
        showCounts={role === 'admin'}
        onStatusDeleted={(statusId) => setStatuses((prev) => prev.filter((s) => s.id !== statusId))}
        onStatusChange={(statusId, reactions, myReaction) =>
          setStatuses((prev) =>
            prev.map((s) => (s.id === statusId ? { ...s, reactions, my_reaction: myReaction } : s))
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16 },
  card: { backgroundColor: colors.card, borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 16 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  label: { flex: 1, fontSize: 16, color: colors.textPrimary },
});
