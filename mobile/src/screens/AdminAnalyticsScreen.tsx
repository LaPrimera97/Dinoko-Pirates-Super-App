import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { getAnalyticsSummary, AnalyticsSummary } from '../api/analytics';
import LoadingView from '../components/LoadingView';
import ErrorState from '../components/ErrorState';
import { friendlyError } from '../utils/friendlyError';
import { colors } from '../theme';

const RANGES = [7, 30, 90];

function formatSeconds(total: number): string {
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes < 60) return `${minutes}m ${seconds}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function AdminAnalyticsScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState(7);
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getAnalyticsSummary(days, token));
    } catch (e) {
      setError(friendlyError(e, "Couldn't load analytics."));
    } finally {
      setLoading(false);
    }
  }, [days, token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading && !data) return <LoadingView />;
  if (error && !data) {
    return <ErrorState title="Can't load analytics" message={error} onRetry={load} />;
  }
  if (!data) return null;

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
      <View style={styles.chips}>
        {RANGES.map((d) => (
          <TouchableOpacity
            key={d}
            style={[styles.chip, d === days && styles.chipActive]}
            onPress={() => setDays(d)}
            accessibilityLabel={`Last ${d} days`}
          >
            <Text style={[styles.chipText, d === days && styles.chipTextActive]}>{d} days</Text>
          </TouchableOpacity>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.section}>Active fans</Text>
      <View style={styles.card}>
        <View style={styles.statRow}>
          <Stat label="Last 24h" value={data.active_fans.day} />
          <Stat label="Last 7 days" value={data.active_fans.week} />
          <Stat label="Last 30 days" value={data.active_fans.month} />
        </View>
      </View>

      <Text style={styles.section}>Engagement (last {data.days} days)</Text>
      <View style={styles.card}>
        <View style={styles.statRow}>
          <Stat label="Post views" value={data.totals.post_views} />
          <Stat label="Reactions" value={data.totals.reactions} />
          <Stat label="Shares" value={data.totals.shares} />
          <Stat label="Reel plays" value={data.totals.reel_plays} />
        </View>
      </View>

      <Text style={styles.section}>Top posts</Text>
      <View style={styles.card}>
        {data.top_posts.length === 0 ? <Text style={styles.empty}>No post views yet.</Text> : null}
        {data.top_posts.map((p, i) => (
          <View key={p.id} style={[styles.item, i > 0 && styles.itemBorder]}>
            <Text style={styles.itemTitle} numberOfLines={1}>
              {p.caption}
            </Text>
            <Text style={styles.itemMeta}>
              {p.views} views · {p.reactions} reactions · {p.shares} shares
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.section}>Top reels by watch time</Text>
      <View style={styles.card}>
        {data.top_reels.length === 0 ? <Text style={styles.empty}>No reel watching yet.</Text> : null}
        {data.top_reels.map((r, i) => (
          <View key={r.id} style={[styles.item, i > 0 && styles.itemBorder]}>
            <Text style={styles.itemTitle} numberOfLines={1}>
              {r.caption}
            </Text>
            <Text style={styles.itemMeta}>
              {formatSeconds(r.watch_seconds)} total · {r.plays} plays · {formatSeconds(r.avg_seconds)} avg
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.section}>Shop funnel</Text>
      <View style={styles.card}>
        <View style={styles.statRow}>
          <Stat label="Product views" value={data.shop.product_views} />
          <Stat label="Checkouts started" value={data.shop.checkout_starts} />
          <Stat label="Paid orders" value={data.shop.paid_orders} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  chips: { flexDirection: 'row', marginBottom: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textPrimary, fontSize: 14 },
  chipTextActive: { color: colors.white, fontWeight: '600' },
  error: { color: colors.danger, marginBottom: 8 },
  section: { color: colors.textSecondary, fontSize: 13, marginTop: 16, marginBottom: 8, textTransform: 'uppercase' },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 14 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: colors.textPrimary, fontSize: 22, fontWeight: '700' },
  statLabel: { color: colors.textSecondary, fontSize: 12, marginTop: 4, textAlign: 'center' },
  empty: { color: colors.textSecondary },
  item: { paddingVertical: 10 },
  itemBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  itemTitle: { color: colors.textPrimary, fontSize: 15 },
  itemMeta: { color: colors.textSecondary, fontSize: 13, marginTop: 3 },
});
