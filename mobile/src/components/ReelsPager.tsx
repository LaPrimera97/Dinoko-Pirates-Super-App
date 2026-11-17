import { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, TouchableOpacity, View, ViewToken } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import PopIcon from './PopIcon';
import { useIsFocused } from '@react-navigation/native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useBrand } from '../context/BrandContext';
import type { Post } from '../api/posts';
import { REACTION_EMOJIS } from '../api/comments';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PostMenuButton from './PostMenuButton';
import { colors } from '../theme';
import { useReelWatchTracking } from '../utils/useReelTracking';

function ReelPlayer({ uri, paused }: { uri: string; paused: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);
  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      nativeControls={false}
      contentFit="contain"
    />
  );
}

function ReelItem({
  post,
  height,
  active,
  canReact,
  pickerOpen,
  onPickerChange,
  onReact,
  onOpenPost,
  bottomPad,
  onDeleted,
}: {
  post: Post;
  height: number;
  active: boolean;
  canReact: boolean;
  pickerOpen: boolean;
  onPickerChange: (open: boolean) => void;
  onReact: (postId: string, emoji: string) => void;
  onOpenPost: (postId: string) => void;
  bottomPad: number;
  onDeleted: (postId: string) => void;
}) {
  const [paused, setPaused] = useState(false);
  const { name: brandName } = useBrand();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    setPaused(false);
  }, [active]);

  useReelWatchTracking(post.id, active);

  const handleTap = () => {
    if (pickerOpen) {
      onPickerChange(false);
      return;
    }
    setPaused((p) => !p);
  };

  return (
    <View style={[styles.item, { height }]}>
      {post.thumbnail_url ? (
        <Image source={{ uri: post.thumbnail_url }} style={StyleSheet.absoluteFill} resizeMode="contain" />
      ) : null}
      {active && post.media_url && post.media_type === 'video' ? (
        <ReelPlayer uri={post.media_url} paused={paused} />
      ) : null}
      {post.media_type !== 'video' && post.media_url ? (
        <Image source={{ uri: post.media_url }} style={StyleSheet.absoluteFill} resizeMode="contain" />
      ) : null}

      <Pressable style={StyleSheet.absoluteFill} onPress={handleTap} />

      {paused && active ? (
        <View pointerEvents="none" style={styles.centerIcon}>
          <Ionicons name="play" size={44} color="#ffffff" />
        </View>
      ) : null}

      <View pointerEvents="none" style={[styles.info, { bottom: bottomPad }]}>
        <View style={styles.authorRow}>
          <Text style={styles.author}>{post.admin_username ?? brandName}</Text>
          {post.admin_verified ? (
            <Ionicons name="checkmark-circle" size={16} color={colors.accent} style={styles.verifiedBadge} />
          ) : null}
        </View>
        {post.caption ? (
          <Text style={styles.caption} numberOfLines={3}>
            {post.caption}
          </Text>
        ) : null}
      </View>

      {pickerOpen && canReact ? (
        <View style={[styles.picker, { bottom: bottomPad + 150 }]}>
          {REACTION_EMOJIS.map((emoji) => (
            <TouchableOpacity
              key={emoji}
              style={[styles.pickerItem, post.my_reaction === emoji && styles.pickerItemActive]}
              onPress={() => {
                onPickerChange(false);
                onReact(post.id, emoji);
              }}
            >
              <Text style={styles.pickerEmoji}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      <View style={[styles.actions, { bottom: bottomPad }]}>
        {canReact ? (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              onPickerChange(false);
              onReact(post.id, post.my_reaction ?? REACTION_EMOJIS[0]);
            }}
            onLongPress={() => onPickerChange(true)}
            delayLongPress={300}
          >
            <PopIcon trigger={post.my_reaction}>
              {post.my_reaction ? (
                <Text style={styles.reactionEmoji}>{post.my_reaction}</Text>
              ) : (
                <Ionicons name="heart-outline" size={30} color="#ffffff" />
              )}
            </PopIcon>
            <Text style={styles.actionCount}>{post.like_count}</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.actionButton}>
            <Ionicons name="heart-outline" size={30} color="#ffffff" />
            <Text style={styles.actionCount}>{post.like_count}</Text>
          </View>
        )}
        <TouchableOpacity style={styles.actionButton} onPress={() => onOpenPost(post.id)}>
          <Ionicons name="chatbubble-outline" size={28} color="#ffffff" />
          <Text style={styles.actionCount}>{post.comment_count}</Text>
        </TouchableOpacity>
      </View>

      <PostMenuButton postId={post.id} caption={post.caption} top={insets.top + 8} left={12} onDeleted={onDeleted} />
    </View>
  );
}

export default function ReelsPager({
  posts,
  canReact,
  onReact,
  onOpenPost,
  bottomPad = 24,
}: {
  posts: Post[];
  canReact: boolean;
  onReact: (postId: string, emoji: string) => void;
  onOpenPost: (postId: string) => void;
  bottomPad?: number;
}) {
  const [height, setHeight] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pickerId, setPickerId] = useState<string | null>(null);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const visiblePosts = posts.filter((p) => !deletedIds.includes(p.id));
  const focused = useIsFocused();

  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems.find((v) => v.isViewable);
    if (first && first.index != null) {
      setActiveIndex(first.index);
      setPickerId(null);
    }
  }).current;
  const viewConfig = useRef({ itemVisiblePercentThreshold: 80 }).current;

  return (
    <View style={styles.root} onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
      {height > 0 ? (
        <FlatList
          data={visiblePosts}
          keyExtractor={(item) => item.id}
          extraData={{ activeIndex, pickerId, focused }}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          pagingEnabled
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          removeClippedSubviews
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewConfig}
          renderItem={({ item, index }) => (
            <ReelItem
              post={item}
              height={height}
              active={focused && index === activeIndex}
              canReact={canReact}
              pickerOpen={pickerId === item.id}
              onPickerChange={(open) => setPickerId(open ? item.id : null)}
              onReact={onReact}
              onOpenPost={onOpenPost}
              bottomPad={bottomPad}
              onDeleted={(id) => setDeletedIds((prev) => [...prev, id])}
            />
          )}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  item: { width: '100%', backgroundColor: '#000000', overflow: 'hidden' },
  centerIcon: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { position: 'absolute', left: 16, right: 84, gap: 6 },
  authorRow: { flexDirection: 'row', alignItems: 'center' },
  verifiedBadge: { marginLeft: 5 },
  author: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 4,
  },
  caption: {
    color: '#ffffff',
    fontSize: 14,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 4,
  },
  actions: { position: 'absolute', right: 12, alignItems: 'center', gap: 22 },
  actionButton: { alignItems: 'center', gap: 4, minWidth: 48 },
  actionCount: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 4,
  },
  reactionEmoji: { fontSize: 30 },
  picker: {
    position: 'absolute',
    right: 72,
    flexDirection: 'row',
    gap: 4,
    padding: 6,
    borderRadius: 28,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  pickerItem: { padding: 6, borderRadius: 20 },
  pickerItemActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  pickerEmoji: { fontSize: 26 },
});
