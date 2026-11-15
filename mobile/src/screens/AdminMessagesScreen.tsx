import LoadingView from '../components/LoadingView';
import { useCallback, useState } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { getThreads, Thread } from '../api/admin';
import type { AdminMessagesStackParamList } from '../navigation/AdminMessagesStack';
import { colors } from '../theme';

type Nav = NativeStackNavigationProp<AdminMessagesStackParamList, 'ThreadList'>;

function formatWhen(raw?: string | null) {
  if (!raw) return '';
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(raw);
  const d = new Date(hasZone ? raw : `${raw}Z`);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function ThreadPreview({ thread }: { thread: Thread }) {
  const prefix = thread.last_sender === 'admin' ? 'You: ' : '';

  if (thread.last_media_type === 'image' || thread.last_media_type === 'voice' || thread.last_media_type === 'pdf' || thread.last_media_type === 'video') {
    const iconName =
      thread.last_media_type === 'image' ? 'image' : thread.last_media_type === 'video' ? 'videocam' : thread.last_media_type === 'voice' ? 'mic' : 'document-text';
    const label = thread.last_media_type === 'image' ? 'Photo' : thread.last_media_type === 'video' ? 'Video' : thread.last_media_type === 'voice' ? 'Voice message' : 'PDF';
    return (
      <View style={styles.previewRow}>
        {prefix ? <Text style={styles.preview}>{prefix}</Text> : null}
        <Ionicons name={iconName} size={14} color={colors.textSecondary} style={styles.previewIcon} />
        <Text style={styles.preview} numberOfLines={1}>
          {label}
        </Text>
      </View>
    );
  }

  return (
    <Text style={styles.preview} numberOfLines={1}>
      {prefix}
      {thread.last_message ?? ''}
    </Text>
  );
}

export default function AdminMessagesScreen() {
  const { token } = useAuth();
  const navigation = useNavigation<Nav>();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const data = await getThreads(token);
    setThreads(data);
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        setLoading(true);
        await load();
        setLoading(false);
      })();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) return <LoadingView />;

  return (
    <View style={styles.container}>
      <FlatList
        style={styles.list}
        contentContainerStyle={{ paddingBottom: 100 }}
        data={threads}
        keyExtractor={(item) => item.user_id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.emptyText}>No fan messages yet. Tap + to start a chat.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() =>
              navigation.navigate('AdminChat', {
                userId: item.user_id,
                username: item.username,
                avatarUrl: item.avatar_url ?? null,
              })
            }
          >
            {item.avatar_url ? (
              <Image source={{ uri: item.avatar_url }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarInitial}>{item.username.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.rowText}>
              <View style={styles.titleRow}>
                <Text style={styles.username} numberOfLines={1}>
                  {item.username}
                </Text>
                <Text style={styles.time}>{formatWhen((item as any).last_at)}</Text>
              </View>
              <ThreadPreview thread={item} />
            </View>
          </TouchableOpacity>
        )}
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('AdminNewChat')}
        accessibilityLabel="New chat"
      >
        <Ionicons name="chatbubble-ellipses" size={22} color={colors.white} />
        <Text style={styles.fabLabel}>New chat</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  list: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 48, backgroundColor: colors.surface },
  emptyText: { color: colors.placeholder },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarInitial: { color: colors.white, fontWeight: '700', fontSize: 18 },
  avatarImage: { width: 48, height: 48, borderRadius: 24, marginRight: 14, backgroundColor: colors.card },
  rowText: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  username: { flex: 1, fontWeight: '700', fontSize: 16, color: colors.textPrimary },
  time: { fontSize: 12, color: colors.textSecondary },
  preview: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  previewRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2, gap: 4 },
  previewIcon: { marginTop: 1 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  fabLabel: { color: colors.white, fontWeight: '700', fontSize: 15 },
});
