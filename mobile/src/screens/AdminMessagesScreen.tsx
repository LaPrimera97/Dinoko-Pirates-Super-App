import { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { getThreads, Thread } from '../api/admin';
import type { AdminMessagesStackParamList } from '../navigation/AdminMessagesStack';

type Nav = NativeStackNavigationProp<AdminMessagesStackParamList, 'ThreadList'>;

function previewText(thread: Thread): string {
  if (thread.last_media_type === 'image') return '📷 Photo';
  if (thread.last_media_type === 'voice') return '🎤 Voice message';
  if (thread.last_media_type === 'pdf') return '📄 PDF';
  return thread.last_message ?? '';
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

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <FlatList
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
            navigation.navigate('AdminChat', { userId: item.user_id, username: item.username })
          }
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarInitial}>{item.username.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.rowText}>
            <Text style={styles.username}>{item.username}</Text>
            <Text style={styles.preview} numberOfLines={1}>
              {item.last_sender === 'admin' ? 'You: ' : ''}
              {previewText(item)}
            </Text>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 48 },
  emptyText: { color: '#999' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarInitial: { color: '#fff', fontWeight: '700' },
  rowText: { flex: 1 },
  username: { fontWeight: '600', fontSize: 15 },
  preview: { color: '#666', fontSize: 13, marginTop: 2 },
});
