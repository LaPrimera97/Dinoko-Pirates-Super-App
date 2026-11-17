import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { getMyActivity, MyActivity } from '../api/analytics';
import ErrorState from '../components/ErrorState';
import { friendlyError } from '../utils/friendlyError';
import {
  BarChart,
  RangeChips,
  SkeletonBox,
  StatTile,
  formatCount,
  formatSeconds,
} from '../components/AnalyticsParts';
import { colors } from '../theme';

const RANGES = [7, 30, 90];

export default function MyActivityScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<MyActivity | null>(null);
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
        const result = await getMyActivity(days, token);
        if (id === requestRef.current) setData(result);
      } catch (e) {
        if (id === requestRef.current) setError(friendlyError(e, "Couldn't load your activity."));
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
    return <ErrorState title="Can't load your activity" message={error} onRetry={() => load()} />;
  }

  const content = { padding: 16, paddingBottom: 32 + insets.bottom };

  if (!data) {
    return (
      <ScrollView contentContainerStyle={content}>
        <SkeletonBox height={36} style={styles.skelGap} />
        <SkeletonBox height={120} style={styles.skelGap} />
        <View style={styles.tiles}>
          <SkeletonBox height={90} style={styles.skelHalf} />
          <SkeletonBox height={90} style={styles.skelHalf} />
          <SkeletonBox height={90} style={styles.skelHalf} />
          <SkeletonBox height={90} style={styles.skelHalf} />
        </View>
        <SkeletonBox height={180} style={styles.skelGap} />
      </ScrollView>
    );
  }

  const points = data.daily.map((d) => ({ date: d.date, value: d.engagement }));
  const quiet = points.every((p) => p.value === 0);
  const chartKey = `${data.days}-${points[points.length - 1]?.date ?? ''}`;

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
          <Text style={styles.heroLabel}>Your activity · last {data.days} days</Text>
          <View style={styles.heroRow}>
            <Text style={styles.heroValue}>{data.active_days}</Text>
            <Text style={styles.heroUnit}>{data.active_days === 1 ? 'day active' : 'days active'}</Text>
          </View>
        </View>

        <View style={styles.tiles}>
          <StatTile label="Posts viewed" value={formatCount(data.posts_viewed)} />
          <StatTile
            label="Reels watched"
            value={formatCount(data.reels_watched)}
            note={data.reel_seconds > 0 ? `${formatSeconds(data.reel_seconds)} of watching` : undefined}
          />
          <StatTile label="Reactions" value={formatCount(data.reactions)} />
          <StatTile label="Shares" value={formatCount(data.shares)} />
          <StatTile label="Paid orders" value={formatCount(data.orders)} />
        </View>

        <Text style={styles.section}>Day by day</Text>
        <View style={styles.card}>
          {quiet ? (
            <Text style={styles.empty}>
              Nothing here yet. Browse the feed, watch reels and react to posts, and your activity shows up here.
            </Text>
          ) : (
            <BarChart key={chartKey} points={points} unit="interaction" />
          )}
        </View>
        <Text style={styles.footnote}>Only your own activity is shown here.</Text>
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
  heroRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 6 },
  heroValue: { color: colors.textPrimary, fontSize: 44, fontWeight: '800' },
  heroUnit: { color: colors.textSecondary, fontSize: 16 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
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
  footnote: { color: colors.textSecondary, fontSize: 12, marginTop: 10 },
});
