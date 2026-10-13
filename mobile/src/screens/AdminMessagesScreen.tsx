import LoadingView from '../components/LoadingView';
import { useCallback, useState } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { getThreads, Thread } from '../api/admin';
import type { AdminMessagesStackParamList } from '../navigation/AdminMessagesStack';
import { colors } from '../theme';

type Nav = NativeStackNavigationProp<AdminMessagesStackParamList, 'ThreadList'>;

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
    <FlatList
      style={styles.list}
      data={threads}
      keyExtractor={(item) => item.user_id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListEmptyComponent={
        <View style={styles.center}>
          <Text style={styles.emptyText}>No fan messages yet.</Text>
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
            <Text style={styles.username}>{item.username}</Text>
            <ThreadPreview thread={item} />
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 48, backgroundColor: colors.surface },
  emptyText: { color: colors.placeholder },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarInitial: { color: colors.white, fontWeight: '700' },
  avatarImage: { width: 44, height: 44, borderRadius: 22, marginRight: 12, backgroundColor: colors.card },
  rowText: { flex: 1 },
  username: { fontWeight: '600', fontSize: 15, color: colors.textPrimary },
  preview: { color: colors.textSecondary, fontSize: 13 },
  previewRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2, gap: 4 },
  previewIcon: { marginTop: 1 },
});
