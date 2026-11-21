import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon as Ionicons } from '../ui/Icon';
import type { MainStackParamList } from '../navigation/MainStack';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationsContext';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications';
import type { AppNotification } from '../api/notifications';
import { showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { colors } from '../theme';

const KIND_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  message: 'chatbubble-ellipses',
  comment_reply: 'chatbubble',
  order: 'bag-handle',
  event: 'calendar',
};

function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function NotificationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { token } = useAuth();
  const { unread, setUnread, refreshUnread } = useNotifications();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (pull: boolean) => {
      if (!token) return;
      if (pull) setRefreshing(true);
      try {
        setItems(await getNotifications(token));
        await refreshUnread();
      } catch (e) {
        showToast('error', friendlyError(e, 'Could not load your notifications. Please try again.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, refreshUnread]
  );

  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load])
  );

  const open = (item: AppNotification) => {
    if (!token) return;
    if (!item.is_read) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      setUnread(Math.max(0, unread - 1));
      markNotificationRead(item.id, token).catch(() => {});
    }
    if (item.kind === 'message') navigation.navigate('Chat');
    else if (item.kind === 'comment_reply' && item.ref_id) navigation.navigate('PostDetail', { postId: item.ref_id });
    else if (item.kind === 'order') navigation.navigate('MyOrders');
    else if (item.kind === 'event') (navigation as any).navigate('Events');
  };

  const markAll = async () => {
    if (!token) return;
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    try {
      await markAllNotificationsRead(token);
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not mark them as read. Please try again.'));
      load(false);
    }
  };

  const hasUnread = items.some((n) => !n.is_read);

  if (loading && items.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={items.length === 0 ? styles.emptyContent : styles.content}
      data={items}
      keyExtractor={(item) => item.id}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.accent} />
      }
      ListHeaderComponent={
        hasUnread ? (
          <TouchableOpacity style={styles.markAll} onPress={markAll} accessibilityLabel="Mark all as read">
            <Text style={styles.markAllText}>Mark all as read</Text>
          </TouchableOpacity>
        ) : null
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Ionicons name="notifications-outline" size={44} color={colors.textSecondary} />
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptyText}>Replies, messages, events and order updates will show up here.</Text>
        </View>
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={[styles.row, !item.is_read && styles.rowUnread]}
          onPress={() => open(item)}
          activeOpacity={0.7}
        >
          <View style={styles.iconWrap}>
            <Ionicons name={KIND_ICON[item.kind] ?? 'notifications'} size={22} color={colors.white} />
          </View>
          <View style={styles.textBlock}>
            <Text style={[styles.title, !item.is_read && styles.titleUnread]} numberOfLines={1}>
              {item.title}
            </Text>
            {item.body ? (
              <Text style={styles.body} numberOfLines={2}>
                {item.body}
              </Text>
            ) : null}
            <Text style={styles.time}>{timeAgo(item.created_at)}</Text>
          </View>
          {!item.is_read ? <View style={styles.dot} /> : null}
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: 24 },
  emptyContent: { flexGrow: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  markAll: { alignSelf: 'flex-end', paddingHorizontal: 16, paddingVertical: 12 },
  markAllText: { color: colors.accent, fontSize: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowUnread: { backgroundColor: colors.card },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: { flex: 1, gap: 3 },
  title: { fontSize: 15, color: colors.textPrimary },
  titleUnread: { fontWeight: '700' },
  body: { fontSize: 14, color: colors.textSecondary },
  time: { fontSize: 12, color: colors.textSecondary },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.textPrimary },
  emptyText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center' },
});
