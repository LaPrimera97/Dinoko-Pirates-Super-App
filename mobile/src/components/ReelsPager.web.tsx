import { createElement, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import PopIcon from './PopIcon';
import { useIsFocused } from '@react-navigation/native';
import { useBrand } from '../context/BrandContext';
import type { Post } from '../api/posts';
import { REACTION_EMOJIS } from '../api/comments';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PostMenuButton from './PostMenuButton';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';
import { useReelWatchTracking } from '../utils/useReelTracking';

const SPEAKER_ON =
  'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z';
const SPEAKER_MUTED =
  'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z';

function WebReelVideo({
  uri,
  poster,
  paused,
  muted,
  onBlocked,
}: {
  uri: string;
  poster?: string | null;
  paused: boolean;
  muted: boolean;
  onBlocked: () => void;
}) {
  const ref = useRef<any>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = muted;
    if (muted && !paused && video.paused) {
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
    }
  }, [muted]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (paused) {
      video.pause();
      return;
    }
    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch(() => onBlocked());
    }
  }, [paused]);

  return createElement('video', {
    ref,
    src: uri,
    poster: poster ?? undefined,
    loop: true,
    playsInline: true,
    autoPlay: true,
    muted,
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      objectFit: 'contain',
      backgroundColor: '#000000',
    },
  } as any);
}

function ReelItem({
  post,
  active,
  canReact,
  pickerOpen,
  onPickerChange,
  onReact,
  onOpenPost,
  bottomPad,
  onDeleted,
  muted,
  onMutedChange,
}: {
  post: Post;
  active: boolean;
  canReact: boolean;
  pickerOpen: boolean;
  onPickerChange: (open: boolean) => void;
  onReact: (postId: string, emoji: string) => void;
  onOpenPost: (postId: string) => void;
  bottomPad: number;
  onDeleted: (postId: string) => void;
  muted: boolean;
  onMutedChange: (muted: boolean) => void;
}) {
  const [paused, setPaused] = useState(false);
  const { name: brandName } = useBrand();
  const insets = useSafeAreaInsets();
  const isVideo = !!post.media_url && post.media_type === 'video';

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
    <View style={StyleSheet.absoluteFill}>
      {post.thumbnail_url ? (
        <Image source={{ uri: post.thumbnail_url }} style={StyleSheet.absoluteFill} resizeMode="contain" />
      ) : null}
      {active && isVideo ? (
        <WebReelVideo
          uri={post.media_url as string}
          poster={post.thumbnail_url}
          paused={paused}
          muted={muted}
          onBlocked={() => onMutedChange(true)}
        />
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

      {active && isVideo ? (
        <TouchableOpacity
          style={[styles.soundButton, { top: insets.top + 8 }]}
          onPress={() => onMutedChange(!muted)}
          accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}
        >
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path fill="#ffffff" d={muted ? SPEAKER_MUTED : SPEAKER_ON} />
          </Svg>
        </TouchableOpacity>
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
  const [activeIndex, setActiveIndex] = useState(0);
  const [pickerId, setPickerId] = useState<string | null>(null);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [muted, setMuted] = useState(false);
  const scrollerRef = useRef<any>(null);
  const activeRef = useRef(0);
  const focused = useIsFocused();
  const visiblePosts = posts.filter((p) => !deletedIds.includes(p.id));

  const handleScroll = (e: any) => {
    const el = e.currentTarget;
    if (!el || !el.clientHeight) return;
    const index = Math.round(el.scrollTop / el.clientHeight);
    if (index !== activeRef.current) {
      activeRef.current = index;
      setActiveIndex(index);
      setPickerId(null);
    }
  };

  useEffect(() => {
    if (!focused) return;
    const onKey = (e: any) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const el = scrollerRef.current;
      if (!el) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        el.scrollBy({ top: el.clientHeight, behavior: 'smooth' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        el.scrollBy({ top: -el.clientHeight, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focused]);

  return (
    <View style={styles.root}>
      {createElement(
        'div',
        {
          ref: scrollerRef,
          onScroll: handleScroll,
          style: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            overflowY: 'scroll',
            scrollSnapType: 'y mandatory',
            scrollbarWidth: 'none',
          },
        } as any,
        visiblePosts.map((post, index) =>
          createElement(
            'div',
            {
              key: post.id,
              style: {
                position: 'relative',
                height: '100%',
                overflow: 'hidden',
                scrollSnapAlign: 'start',
                scrollSnapStop: 'always',
              },
            } as any,
            <ReelItem
              post={post}
              active={focused && index === activeIndex}
              canReact={canReact}
              pickerOpen={pickerId === post.id}
              onPickerChange={(open) => setPickerId(open ? post.id : null)}
              onReact={onReact}
              onOpenPost={onOpenPost}
              bottomPad={bottomPad}
              onDeleted={(id) => setDeletedIds((prev) => [...prev, id])}
              muted={muted}
              onMutedChange={setMuted}
            />
          )
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  centerIcon: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundButton: {
    position: 'absolute',
    left: 60,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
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
