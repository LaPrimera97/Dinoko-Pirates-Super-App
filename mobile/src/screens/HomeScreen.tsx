import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useNavigation, DrawerActions, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../navigation/HomeStack';
import { useAuth } from '../context/AuthContext';
import { getPosts, toggleLike, Post, FeedSort } from '../api/posts';
import { ApiError } from '../api/client';
import ExpandableText from '../components/ExpandableText';

type HomeNavProp = NativeStackNavigationProp<HomeStackParamList, 'HomeFeed'>;

const FILTERS: { label: string; sort: FeedSort }[] = [
  { label: 'All', sort: 'recent' },
  { label: 'Recent', sort: 'recent' },
  { label: 'Top', sort: 'top' },
];

function PostCard({
  post,
  onPress,
  onLike,
}: {
  post: Post;
  onPress: () => void;
  onLike: () => void;
}) {
  const [aspectRatio, setAspectRatio] = useState(1);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      {post.caption && (
        <ExpandableText text={post.caption} numberOfLines={2} style={styles.caption} />
      )}
      {post.media_url && (
        <Image
          source={{ uri: post.media_url }}
          style={[styles.cardImage, { aspectRatio }]}
          resizeMode="cover"
          onLoad={(e) => {
            const { width, height } = e.nativeEvent.source;
            if (width && height) setAspectRatio(width / height);
          }}
        />
      )}
      <View style={styles.cardFooter}>
        <TouchableOpacity onPress={onLike}>
          <Text style={styles.footerText}>❤️ {post.like_count}</Text>
        </TouchableOpacity>
        <Text style={styles.footerText}>💬 {post.comment_count}</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavProp>();
  const { token } = useAuth();
  const [activeFilter, setActiveFilter] = useState('All');
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSort = FILTERS.find((f) => f.label === activeFilter)?.sort ?? 'recent';

  const loadPosts = useCallback(async (sort: FeedSort, isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);
    try {
      const data = await getPosts(sort);
      setPosts(data.items);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load posts.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPosts(activeSort);
  }, [activeSort, loadPosts]);

  useFocusEffect(
    useCallback(() => {
      loadPosts(activeSort);
    }, [activeSort, loadPosts])
  );

  const handleLike = async (postId: string) => {
    if (!token) return;
    try {
      const result = await toggleLike(postId, token);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, like_count: result.like_count } : p))
      );
    } catch {
      // Silently ignore -- a failed like isn't worth interrupting the feed for.
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.dispatch(DrawerActions.openDrawer())}>
          <Text style={styles.hamburger}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dinoko Pirates</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((filter) => (
          <TouchableOpacity
            key={filter.label}
            style={[styles.filterPill, activeFilter === filter.label && styles.filterPillActive]}
            onPress={() => setActiveFilter(filter.label)}
          >
            <Text
              style={[
                styles.filterText,
                activeFilter === filter.label && styles.filterTextActive,
              ]}
            >
              {filter.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <FlatList
          style={styles.feed}
          data={posts}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={() => loadPosts(activeSort, true)} />
          }
          ListEmptyComponent={<Text style={styles.placeholder}>No posts yet.</Text>}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onPress={() => navigation.navigate('PostDetail', { postId: item.id })}
              onLike={() => handleLike(item.id)}
            />
          )}
        />
      )}

      <TouchableOpacity
        style={styles.chatPill}
        onPress={() => navigation.navigate('Chat')}
      >
        <Text style={styles.chatPillText}>What's Happening?</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  hamburger: { fontSize: 24 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  filterRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 8 },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#eee',
  },
  filterPillActive: { backgroundColor: '#111' },
  filterText: { fontWeight: '500' },
  filterTextActive: { color: '#fff' },
  feed: { flex: 1, paddingHorizontal: 16 },
  placeholder: { color: '#888', textAlign: 'center', marginTop: 40 },
  error: { color: '#c0392b', textAlign: 'center', marginTop: 40 },
  card: {
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    overflow: 'hidden',
    padding: 12,
  },
  caption: { fontSize: 15, marginBottom: 10 },
  cardImage: { width: '100%', borderRadius: 8 },
  cardFooter: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 10,
  },
  footerText: { fontSize: 14, color: '#333' },
  chatPill: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: '#111',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 30,
  },
  chatPillText: { color: '#fff', fontWeight: '600' },
});
