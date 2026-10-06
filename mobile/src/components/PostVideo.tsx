import { useState } from 'react';
import { Image, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';

function ActivePlayer({ uri, style }: { uri: string; style?: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={[styles.video, style]}
      nativeControls
      contentFit="contain"
    />
  );
}

export default function PostVideo({
  uri,
  posterUri,
  autoPlay = false,
  style,
  onBeforePlay,
}: {
  uri: string;
  posterUri?: string | null;
  autoPlay?: boolean;
  style?: StyleProp<ViewStyle>;
  onBeforePlay?: () => boolean;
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

  return <ActivePlayer uri={uri} style={style} />;
}

const styles = StyleSheet.create({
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
});
