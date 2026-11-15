import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useIsFocused } from '@react-navigation/native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PostMenuButton from './PostMenuButton';

const noop = () => {};

function FullScreenVideo({
  uri,
  startAt,
  postId,
  caption,
  onClose,
  onDeleted,
}: {
  uri: string;
  startAt: number;
  postId: string;
  caption?: string | null;
  onClose: () => void;
  onDeleted?: (postId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.currentTime = startAt;
    p.play();
  });
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.full}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          nativeControls
          contentFit="contain"
          fullscreenOptions={{ enable: false }}
        />
        <TouchableOpacity
          style={[styles.close, { top: insets.top + 10 }]}
          onPress={onClose}
          hitSlop={12}
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={26} color="#ffffff" />
        </TouchableOpacity>
        <PostMenuButton
          postId={postId}
          caption={caption}
          top={insets.top + 10}
          right={14}
          beforeReport={onClose}
          onDeleted={onDeleted}
        />
      </View>
    </Modal>
  );
}

function ActivePlayer({
  uri,
  style,
  postId,
  caption,
  onDeleted,
}: {
  uri: string;
  style?: StyleProp<ViewStyle>;
  postId?: string;
  caption?: string | null;
  onDeleted?: (postId: string) => void;
}) {
  const [full, setFull] = useState(false);
  const [startAt, setStartAt] = useState(0);
  const focused = useIsFocused();
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });

  useEffect(() => {
    if (!focused) player.pause();
  }, [focused, player]);

  const video = (
    <Pressable onPress={noop} style={styles.guard}>
      <VideoView
        player={player}
        style={[styles.video, style]}
        nativeControls
        contentFit="contain"
        fullscreenOptions={postId ? { enable: false } : undefined}
      />
    </Pressable>
  );

  if (!postId) return video;

  const openFull = () => {
    setStartAt(player.currentTime);
    player.pause();
    setFull(true);
  };

  return (
    <View style={styles.guard}>
      {video}
      <TouchableOpacity style={styles.expand} onPress={openFull} hitSlop={10} accessibilityLabel="Expand video">
        <Ionicons name="expand-outline" size={18} color="#ffffff" />
      </TouchableOpacity>
      {full ? (
        <FullScreenVideo
          uri={uri}
          startAt={startAt}
          postId={postId}
          caption={caption}
          onClose={() => setFull(false)}
          onDeleted={onDeleted}
        />
      ) : null}
    </View>
  );
}

export default function PostVideo({
  uri,
  posterUri,
  autoPlay = false,
  style,
  onBeforePlay,
  postId,
  caption,
  onDeleted,
}: {
  uri: string;
  posterUri?: string | null;
  autoPlay?: boolean;
  style?: StyleProp<ViewStyle>;
  onBeforePlay?: () => boolean;
  postId?: string;
  caption?: string | null;
  onDeleted?: (postId: string) => void;
}) {
  const [active, setActive] = useState(autoPlay);

  if (!active) {
    return (
      <Pressable style={[styles.poster, style]} onPress={() => {
        if (onBeforePlay && !onBeforePlay()) return;
        setActive(true);
      }}>
        {posterUri ? (
          <Image source={{ uri: posterUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        ) : null}
        <View style={styles.playBadge}>
          <Ionicons name="play" size={34} color="#ffffff" />
        </View>
      </Pressable>
    );
  }

  return <ActivePlayer uri={uri} style={style} postId={postId} caption={caption} onDeleted={onDeleted} />;
}

const styles = StyleSheet.create({
  guard: { width: '100%' },
  video: { width: '100%', aspectRatio: 1, backgroundColor: '#000000' },
  poster: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
  },
  expand: {
    position: 'absolute',
    top: 8,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: { flex: 1, backgroundColor: '#000000' },
  close: {
    position: 'absolute',
    left: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
