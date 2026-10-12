import ErrorState from '../components/ErrorState';
import { showToast } from '../ui/FeedbackProvider';
import { useBrand } from '../context/BrandContext';
import BrandName from '../components/BrandName';
import PhotoCarousel from '../components/PhotoCarousel';
import SinglePhoto from '../components/SinglePhoto';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Share,
  LayoutAnimation,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, DrawerActions, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../navigation/HomeStack';
import { useAuth } from '../context/AuthContext';
import { getPosts, reactToPost, Post, FeedSort } from '../api/posts';
import { REACTION_EMOJIS } from '../api/comments';
import { getStatuses, Status } from '../api/statuses';
import BrandHeader from '../components/BrandHeader';
import StatusRingButton from '../components/StatusRingButton';
import { ApiError } from '../api/client';
import ExpandableText from '../components/ExpandableText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import StatusViewer from '../components/StatusViewer';
import LoadingView from '../components/LoadingView';
import { getCachedRatio, measureRatio } from '../utils/imageRatio';
import PostVideo from '../components/PostVideo';
import ReelsPager from '../components/ReelsPager';
import CommentsSheet from '../components/CommentsSheet';
import { colors } from '../theme';
import { formatRelativeTime } from '../utils/time';
import { buildShareMessage } from '../utils/share';

type HomeNavProp = NativeStackNavigationProp<HomeStackParamList, 'HomeFeed'>;

const FILTERS: { label: string; sort: FeedSort; reelsOnly?: boolean }[] = [
  { label: 'Feed', sort: 'recent' },
  { label: 'Reels', sort: 'recent', reelsOnly: true },
  { label: 'Top', sort: 'top' },
];

const FILTER_ICONS: Record<string, { on: keyof typeof Ionicons.glyphMap; off: keyof typeof Ionicons.glyphMap }> = {
  Feed: { on: 'home', off: 'home-outline' },
  Reels: { on: 'film', off: 'film-outline' },
  Top: { on: 'flame', off: 'flame-outline' },
};

function pluralize(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function PostCard({
  post,
  onPress,
  onReact,
  pickerOpen,
  onPickerChange,
  onComments,
}: {
  post: Post;
  onPress: () => void;
  onComments: () => void;
  onReact: (emoji: string) => void;
  pickerOpen: boolean;
  onPickerChange: (open: boolean) => void;
}) {
  const [aspectRatio, setAspectRatio] = useState(getCachedRatio(post.media_url) ?? (1));
  const reactions = post.reactions ?? [];

  const handleLikePress = () => {
    onPickerChange(false);
    onReact(post.my_reaction ?? REACTION_EMOJIS[0]);
  };

  const handlePick = (emoji: string) => {
    onPickerChange(false);
    onReact(emoji);
  };

  const { name: brandName } = useBrand();

  const handleShare = async () => {
    try {
      await Share.share({
        message: buildShareMessage(post.id, post.caption, brandName),
      });
    } catch {
      // Share sheet dismissed/cancelled -- nothing to do.
    }
  };

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View>
      {post.media_url && post.media_type === 'video' ? (
        <PostVideo
          uri={post.media_url}
          posterUri={post.thumbnail_url}
          onBeforePlay={() => {
            if (pickerOpen) {
              onPickerChange(false);
              return false;
            }
            return true;
          }}
        />
      ) : post.media_urls && post.media_urls.length > 1 ? (
        <PhotoCarousel urls={post.media_urls} onPressPhoto={() => onPress()} />
      ) : post.media_url ? (
        <SinglePhoto uri={post.media_url} style={styles.cardImage} />
      ) : null}
      <View style={styles.timeBadge} pointerEvents="none">
        <Text style={styles.timeBadgeText}>{formatRelativeTime(post.created_at)}</Text>
      </View>
      </View>
      {pickerOpen && (
        <View style={styles.pickerRow}>
          {REACTION_EMOJIS.map((emoji) => (
            <TouchableOpacity
              key={emoji}
              style={[styles.pickerItem, post.my_reaction === emoji && styles.pickerItemActive]}
              onPress={() => handlePick(emoji)}
            >
              <Text style={styles.pickerEmoji}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      <View style={styles.ixActionBar}>
        <TouchableOpacity
          style={styles.ixAction}
          onPress={handleLikePress}
          onLongPress={() => onPickerChange(true)}
          delayLongPress={300}
          accessibilityLabel="React"
        >
          {post.my_reaction ? (
            <Text style={styles.reactionEmoji}>{post.my_reaction}</Text>
          ) : (
            <Ionicons name="heart-outline" size={26} color={colors.textPrimary} />
          )}
          {post.like_count > 0 && <Text style={styles.ixActionCount}>{post.like_count}</Text>}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.ixAction}
          onPress={onComments}
          accessibilityLabel={pluralize(post.comment_count, 'comment')}
        >
          <Ionicons name="chatbubble-outline" size={24} color={colors.textPrimary} />
          {post.comment_count > 0 && <Text style={styles.ixActionCount}>{post.comment_count}</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.ixAction} onPress={handleShare} accessibilityLabel="Share">
          <Ionicons name="paper-plane-outline" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
      {reactions.length > 1 && (
        <Text style={styles.ixSummary}>
          {reactions.map((r) => `${r.emoji} ${r.count}`).join('   ')}
        </Text>
      )}
      {post.caption && (
        <ExpandableText text={post.caption} numberOfLines={2} style={styles.caption} />
      )}
    </Pressable>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavProp>();
  const { token, role } = useAuth();
  const insets = useSafeAreaInsets();
  const route = useRoute();
  const tabFilter = (route.params as { filter?: string } | undefined)?.filter;
  const tabbed = tabFilter !== undefined;
  const [localFilter, setLocalFilter] = useState('Feed');
  const activeFilter = tabFilter ?? localFilter;
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const { brand, refreshBrand } = useBrand();
  const [viewerVisible, setViewerVisible] = useState(false);
  const [pickerPostId, setPickerPostId] = useState<string | null>(null);
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [pillExpanded, setPillExpanded] = useState(true);
  const lastScrollY = useRef(0);
  const pillRound = tabbed || !(pillExpanded && activeFilter !== 'Reels');

  const handleFeedScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const dy = y - lastScrollY.current;
    lastScrollY.current = y;
    if (tabbed) return;
    if (y <= 40 || dy < -6) {
      if (!pillExpanded) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setPillExpanded(true);
      }
    } else if (dy > 6 && pillExpanded) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setPillExpanded(false);
    }
  };

  const activeSort = FILTERS.find((f) => f.label === activeFilter)?.sort ?? 'recent';

  const loadPosts = useCallback(async (sort: FeedSort, isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);
    try {
      const reelsOnly = FILTERS.find((f) => f.label === activeFilter)?.reelsOnly ?? false;
      const data = await getPosts(sort, undefined, token, reelsOnly);
      const firstUrls = data.items
        .slice(0, 3)
        .filter((p) => p.media_type !== 'video')
        .map((p) => (p.media_urls && p.media_urls.length > 0 ? p.media_urls[0] : p.media_url))
        .filter((u): u is string => !!u);
      await Promise.all(firstUrls.map((u) => measureRatio(u)));
      setPosts(data.items);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load posts.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [token, activeFilter]);

  const loadStatuses = useCallback(async () => {
    try {
      const data = await getStatuses(token);
      setStatuses(data);
    } catch {
      // Non-critical -- the feed still works without the status ring.
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      loadPosts(activeSort);
      loadStatuses();
      refreshBrand();
    }, [activeSort, loadPosts, loadStatuses, refreshBrand])
  );

  const handleReact = async (postId: string, emoji: string) => {
    if (!token) return;
    try {
      const result = await reactToPost(postId, emoji, token);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                reactions: result.reactions,
                my_reaction: result.my_reaction,
                like_count: result.like_count,
                liked: result.my_reaction !== null,
              }
            : p
        )
      );
    } catch (e) {
      showToast('error', e instanceof ApiError ? e.message : 'Could not save your reaction. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      {!tabbed && (
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.dispatch(DrawerActions.openDrawer())}>
          <Ionicons name="menu" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <BrandName style={styles.headerTitle} />
        <View style={{ width: 24 }} />
      </View>
      )}

      {!tabbed && (
        <BrandHeader brand={brand} hasStatus={statuses.length > 0} onPhotoPress={() => setViewerVisible(true)} />
      )}




      {!tabbed && (
      <View style={styles.ixTabs}>
        {FILTERS.map((filter) => {
          const active = activeFilter === filter.label;
          const icon = FILTER_ICONS[filter.label];
          return (
            <TouchableOpacity
              key={filter.label}
              style={[styles.ixTab, active && styles.ixTabActive]}
              onPress={() => setLocalFilter(filter.label)}
              accessibilityRole="tab"
              accessibilityLabel={filter.label}
              accessibilityState={{ selected: active }}
            >
              <Ionicons
                name={icon ? (active ? icon.on : icon.off) : 'ellipse-outline'}
                size={26}
                color={active ? colors.textPrimary : colors.textSecondary}
              />
            </TouchableOpacity>
          );
        })}
      </View>
      )}

      {isLoading && posts.length === 0 ? (
        <LoadingView />
      ) : error && posts.length === 0 ? (
        <ErrorState message={error} onRetry={() => loadPosts(activeSort)} />
      ) : (
        activeFilter === 'Reels' && posts.length > 0 ? (
          <ReelsPager
            posts={posts}
            canReact={role !== 'admin'}
            onReact={handleReact}
            onOpenPost={(postId) => setCommentsPostId(postId)}
            bottomPad={insets.bottom + 16}
          />
        ) : (
        <FlatList
          style={styles.feed}
          data={posts}
          keyExtractor={(item) => item.id}
          extraData={pickerPostId}
          onScrollBeginDrag={() => setPickerPostId(null)}
          onScroll={handleFeedScroll}
          scrollEventThrottle={16}
          ListHeaderComponent={tabbed ? <View style={{ height: insets.top + 4 }} /> : null}
          contentContainerStyle={{ paddingBottom: tabbed ? 16 : insets.bottom + 100 }}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={() => loadPosts(activeSort, true)} />
          }
          ListEmptyComponent={
            <Text style={styles.placeholder}>
              {activeFilter === 'Reels' ? 'No reels yet.' : 'No posts yet.'}
            </Text>
          }
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onPress={() => {
                if (pickerPostId) {
                  setPickerPostId(null);
                  return;
                }
                navigation.navigate('PostDetail', { postId: item.id });
              }}
              onReact={(emoji) => handleReact(item.id, emoji)}
              onComments={() => setCommentsPostId(item.id)}
              pickerOpen={pickerPostId === item.id}
              onPickerChange={(open) => setPickerPostId(open ? item.id : null)}
            />
          )}
        />
        )
      )}

      {tabbed && (
        <View pointerEvents="box-none" style={[styles.topPillWrap, { top: insets.top + 8 }]}>
          <TouchableOpacity
            style={styles.topRound}
            onPress={() =>
              (navigation as unknown as { navigate: (name: string) => void }).navigate(
                role === 'admin' ? 'Messages' : 'Chat'
              )
            }
            accessibilityLabel="Open chat"
          >
            <Ionicons name="chatbubble-ellipses-outline" size={24} color="#ffffff" />
          </TouchableOpacity>
          {statuses.length > 0 ? (
            <StatusRingButton
              photoUrl={[...statuses].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]?.media_url}
              onPress={() => setViewerVisible(true)}
            />
          ) : null}
        </View>
      )}

      {role !== 'admin' && !tabbed && (
        <View
          pointerEvents="box-none"
          style={[
            styles.ixPillWrap,
            pillRound ? styles.ixPillEnd : styles.ixPillCenter,
            { bottom: tabbed ? 16 : insets.bottom + 16 },
          ]}
        >
          <TouchableOpacity
            style={pillRound ? styles.ixPillRound : styles.ixPill}
            onPress={() => navigation.navigate('Chat')}
            accessibilityLabel="Open chat"
          >
            <Ionicons name="chatbubble-ellipses-outline" size={pillRound ? 24 : 20} color="#ffffff" />
            {pillRound ? null : <Text style={styles.chatPillText}>What's Happening?</Text>}
          </TouchableOpacity>
        </View>
      )}

      <CommentsSheet
        postId={commentsPostId}
        onClose={() => setCommentsPostId(null)}
        onCountChange={(postId, delta) =>
          setPosts((prev) =>
            prev.map((p) =>
              p.id === postId ? { ...p, comment_count: Math.max(0, p.comment_count + delta) } : p
            )
          )
        }
      />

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
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: colors.card,
  },
  circleItem: { alignItems: 'center', width: 72 },
  circleRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleRingActive: { borderColor: colors.accent },
  circleImage: { width: 58, height: 58, borderRadius: 29 },
  circlePlaceholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  circleEvents: { backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  circleLabel: { fontSize: 12, marginTop: 4, color: colors.textSecondary },
  topPillWrap: { position: 'absolute', right: 16, alignItems: 'center' },
  timeBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  timeBadgeText: { color: '#ffffff', fontSize: 12, fontWeight: '600' },
  topRound: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    elevation: 4,
  },
  ixTabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  ixTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  ixTabActive: { borderBottomColor: colors.textPrimary },
  ixActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  ixAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ixActionCount: { fontSize: 14, fontWeight: '500', color: colors.textPrimary },
  ixSummary: { paddingHorizontal: 14, paddingBottom: 4, fontSize: 13, color: colors.textSecondary },
  ixPillWrap: { position: 'absolute', left: 0, right: 0 },
  ixPillCenter: { alignItems: 'center' },
  ixPillEnd: { alignItems: 'flex-end', paddingRight: 16 },
  ixPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: colors.accent,
    elevation: 4,
  },
  ixPillRound: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    elevation: 4,
  },
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: colors.card,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  statusRow: { paddingHorizontal: 16, marginBottom: 8, backgroundColor: colors.card, paddingTop: 8 },
  statusBubbleWrap: { alignItems: 'center', width: 68 },
  statusRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  statusThumb: { width: '100%', height: '100%', borderRadius: 26 },
  statusLabel: { fontSize: 11, marginTop: 4, textAlign: 'center', color: colors.textPrimary },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 8,
    backgroundColor: colors.card,
    paddingBottom: 12,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterText: { fontWeight: '500', color: colors.textPrimary },
  filterTextActive: { color: colors.white },
  feed: { flex: 1 },
  placeholder: { color: colors.placeholder, textAlign: 'center', marginTop: 40 },
  error: { color: colors.danger, textAlign: 'center', marginTop: 40 },
  card: {
    marginBottom: 16,
    paddingBottom: 4,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarPlaceholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  postAuthorRow: { flexDirection: 'row', alignItems: 'center' },
  postAuthor: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  verifiedBadge: { marginLeft: 4 },
  postTime: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  caption: { fontSize: 15, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10, color: colors.textPrimary },
  cardImage: { width: '100%' },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statsLeft: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', flexShrink: 1, gap: 10 },
  statsText: { fontSize: 13, color: colors.textSecondary },
  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: 12 },
  pickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginHorizontal: 12,
    marginVertical: 6,
    paddingVertical: 6,
    borderRadius: 28,
    backgroundColor: colors.surface,
  },
  pickerItem: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  pickerItemActive: { backgroundColor: colors.border },
  pickerEmoji: { fontSize: 26 },
  reactionEmoji: { fontSize: 18 },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  actionDivider: { width: 1, backgroundColor: colors.border, marginVertical: 8 },
  actionText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  actionTextLiked: { color: colors.like },
  chatPill: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 30,
  },
  chatPillText: { color: colors.white, fontWeight: '600' },
});
