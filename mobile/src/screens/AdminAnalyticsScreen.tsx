import { useCallback, useRef, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AdminStackParamList } from '../navigation/AdminStack';
import { useAuth } from '../context/AuthContext';
import { getAnalyticsSummary, AnalyticsSummary } from '../api/analytics';
import ErrorState from '../components/ErrorState';
import { friendlyError } from '../utils/friendlyError';
import {
  BarChart,
  DeltaChip,
  RangeChips,
  SkeletonBox,
  StatTile,
  formatCount,
  formatSeconds,
  plural,
} from '../components/AnalyticsParts';
import { colors } from '../theme';

const RANGES = [7, 30, 90];

function RankRow({
  rank,
  title,
  meta,
  thumb,
  last,
  onPress,
}: {
  rank: number;
  title: string;
  meta: string;
  thumb: string | null;
  last: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.rankRow, !last && styles.rankBorder]}
      onPress={onPress}
      accessibilityLabel={`Open ${title}`}
    >
      <Text style={styles.rank}>{rank}</Text>
      {thumb ? (
        <Image source={{ uri: thumb }} style={styles.thumb} />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty]}>
          <Ionicons name="image-outline" size={20} color={colors.placeholder} />
        </View>
      )}
      <View style={styles.rankText}>
        <Text style={styles.itemTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.itemMeta} numberOfLines={2}>
          {meta}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}

function conversion(from: number, to: number, what: string): string {
  if (from === 0) return 'Not enough data yet';
  return `${Math.round((to / from) * 100)}% go on to ${what}`;
}

function Funnel({ shop }: { shop: AnalyticsSummary['shop'] }) {
  const steps = [
    { label: 'Product views', value: shop.product_views },
    { label: 'Checkouts started', value: shop.checkout_starts },
    { label: 'Paid orders', value: shop.paid_orders },
  ];
  const top = Math.max(1, ...steps.map((s) => s.value));
  const notes = [
    conversion(shop.product_views, shop.checkout_starts, 'start checkout'),
    conversion(shop.checkout_starts, shop.paid_orders, 'complete payment'),
  ];
  return (
    <View>
      {steps.map((s, i) => {
        const pct = Math.max(s.value > 0 ? 4 : 0, Math.round((s.value / top) * 100));
        return (
          <View key={s.label}>
            {i > 0 ? <Text style={styles.funnelNote}>{notes[i - 1]}</Text> : null}
            <View style={styles.funnelHead}>
              <Text style={styles.funnelLabel}>{s.label}</Text>
              <Text style={styles.funnelValue}>{formatCount(s.value)}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${pct}%` as `${number}%` }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function AdminAnalyticsScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const [days, setDays] = useState(7);
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(
    async (pull = false) => {
      const id = ++requestRef.current;
      if (pull) setRefreshing(true);
      else setBusy(true);
      setError(null);
      try {
        const result = await getAnalyticsSummary(days, token);
        if (id === requestRef.current) setData(result);
      } catch (e) {
        if (id === requestRef.current) setError(friendlyError(e, "Couldn't load analytics."));
      } finally {
        if (id === requestRef.current) {
          setBusy(false);
          setRefreshing(false);
        }
      }
    },
    [days, token]
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (error && !data) {
    return <ErrorState title="Can't load analytics" message={error} onRetry={() => load()} />;
  }

  const content = { padding: 16, paddingBottom: 32 + insets.bottom };

  if (!data) {
    return (
      <ScrollView contentContainerStyle={content}>
        <SkeletonBox height={36} style={styles.skelGap} />
        <SkeletonBox height={120} style={styles.skelGap} />
        <View style={styles.tiles}>
          <SkeletonBox height={96} style={styles.skelHalf} />
          <SkeletonBox height={96} style={styles.skelHalf} />
          <SkeletonBox height={96} style={styles.skelHalf} />
          <SkeletonBox height={96} style={styles.skelHalf} />
        </View>
        <SkeletonBox height={200} style={styles.skelGap} />
        <SkeletonBox height={160} />
      </ScrollView>
    );
  }

  const points = data.daily.map((d) => ({ date: d.date, value: d.engagement }));
  const quiet = points.every((p) => p.value === 0);
  const chartKey = `${data.days}-${points[points.length - 1]?.date ?? ''}`;
  const hasPrevious = data.active_fans.previous > 0 || Object.values(data.previous).some((v) => v > 0);

  return (
    <ScrollView
      contentContainerStyle={content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.accent} />
      }
    >
      <RangeChips ranges={RANGES} value={days} onChange={setDays} />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={busy ? styles.dim : undefined}>
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>Active fans · last {data.days} days</Text>
          <View style={styles.heroRow}>
            <Text style={styles.heroValue}>{formatCount(data.active_fans.period)}</Text>
            <DeltaChip current={data.active_fans.period} previous={data.active_fans.previous} />
          </View>
          <Text style={styles.heroSub}>
            {formatCount(data.active_fans.day)} in 24h · {formatCount(data.active_fans.week)} in 7 days ·{' '}
            {formatCount(data.active_fans.month)} in 30 days
          </Text>
        </View>

        <View style={styles.tiles}>
          <StatTile
            label="Post views"
            value={formatCount(data.totals.post_views)}
            current={data.totals.post_views}
            previous={data.previous.post_views}
          />
          <StatTile
            label="Reactions"
            value={formatCount(data.totals.reactions)}
            current={data.totals.reactions}
            previous={data.previous.reactions}
          />
          <StatTile
            label="Shares"
            value={formatCount(data.totals.shares)}
            current={data.totals.shares}
            previous={data.previous.shares}
          />
          <StatTile
            label="Reel plays"
            value={formatCount(data.totals.reel_plays)}
            current={data.totals.reel_plays}
            previous={data.previous.reel_plays}
          />
        </View>
        {hasPrevious ? (
          <Text style={styles.footnote}>Changes compare with the previous {data.days} days.</Text>
        ) : null}

        <Text style={styles.section}>Daily activity</Text>
        <View style={styles.card}>
          {quiet ? (
            <Text style={styles.empty}>No fan activity in this period yet. Bars appear as fans use the app.</Text>
          ) : (
            <BarChart key={chartKey} points={points} unit="interaction" />
          )}
        </View>

        <Text style={styles.section}>Shop funnel</Text>
        <View style={styles.card}>
          <Funnel shop={data.shop} />
        </View>

        <Text style={styles.section}>Top posts</Text>
        <View style={styles.card}>
          {data.top_posts.length === 0 ? <Text style={styles.empty}>No post views yet.</Text> : null}
          {data.top_posts.map((p, i) => (
            <RankRow
              key={p.id}
              rank={i + 1}
              title={p.caption}
              thumb={p.thumbnail_url}
              meta={`${plural(p.views, 'view')} · ${plural(p.reactions, 'reaction')} · ${plural(p.shares, 'share')}`}
              last={i === data.top_posts.length - 1}
              onPress={() => navigation.navigate('PostDetail', { postId: p.id })}
            />
          ))}
        </View>

        <Text style={styles.section}>Top reels by watch time</Text>
        <View style={styles.card}>
          {data.top_reels.length === 0 ? <Text style={styles.empty}>No reel watching yet.</Text> : null}
          {data.top_reels.map((r, i) => (
            <RankRow
              key={r.id}
              rank={i + 1}
              title={r.caption}
              thumb={r.thumbnail_url}
              meta={`${formatSeconds(r.watch_seconds)} watched · ${plural(r.plays, 'play')} · ${formatSeconds(r.avg_seconds)} avg`}
              last={i === data.top_reels.length - 1}
              onPress={() => navigation.navigate('PostDetail', { postId: r.id })}
            />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, marginTop: 8 },
  dim: { opacity: 0.6 },
  skelGap: { marginBottom: 12 },
  skelHalf: { flexBasis: '47%', flexGrow: 1 },
  hero: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 18,
    marginTop: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  heroLabel: { color: colors.textSecondary, fontSize: 13 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  heroValue: { color: colors.textPrimary, fontSize: 44, fontWeight: '800' },
  heroSub: { color: colors.textSecondary, fontSize: 12, marginTop: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  footnote: { color: colors.textSecondary, fontSize: 12, marginTop: 8 },
  section: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 22,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  empty: { color: colors.textSecondary, fontSize: 14 },
  funnelHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  funnelLabel: { color: colors.textPrimary, fontSize: 14 },
  funnelValue: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: colors.accent },
  funnelNote: { color: colors.textSecondary, fontSize: 12, marginVertical: 10 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rankBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rank: { width: 18, color: colors.textSecondary, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  thumb: { width: 48, height: 48, borderRadius: 8, backgroundColor: colors.border },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  rankText: { flex: 1 },
  itemTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  itemMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
});
