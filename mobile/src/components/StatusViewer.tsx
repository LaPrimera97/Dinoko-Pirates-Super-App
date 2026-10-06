import { useEffect, useRef, useState } from 'react';
import { Modal, View, Image, Text, TouchableOpacity, Pressable, StyleSheet, Animated, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { reactToStatus } from '../api/statuses';
import { deleteStatus } from '../api/admin';
import type { Status, StatusReactionCount } from '../api/statuses';
import { REACTION_EMOJIS } from '../api/comments';
import { colors } from '../theme';

const DURATION_MS = 5000;
const REACTION_BAR_HEIGHT = 64;

export default function StatusViewer({
  statuses,
  visible,
  onClose,
  token,
  canReact,
  showCounts,
  onStatusChange,
  onStatusDeleted,
}: {
  statuses: Status[];
  visible: boolean;
  onClose: () => void;
  token: string | null;
  canReact: boolean;
  showCounts: boolean;
  onStatusChange: (statusId: string, reactions: StatusReactionCount[], myReaction: string | null) => void;
  onStatusDeleted: (statusId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const pausedValueRef = useRef(0);
  const isHoldRef = useRef(false);
  const touchPausedRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    setIndex(0);
  }, [visible]);

  const startAnimation = (fromValue: number) => {
    progress.setValue(fromValue);
    const remaining = DURATION_MS * (1 - fromValue);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: remaining,
      useNativeDriver: false,
    });
    animRef.current = anim;
    anim.start(({ finished }) => {
      if (finished) goNext();
    });
  };

  useEffect(() => {
    if (!visible) return;
    touchPausedRef.current = false;
    startAnimation(0);
    return () => {
      animRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, index]);

  const goNext = () => {
    if (index < statuses.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  const goPrev = () => {
    if (index > 0) setIndex((i) => i - 1);
  };

  const handlePressIn = () => {
    isHoldRef.current = false;
  };

  const handleLongPress = () => {
    isHoldRef.current = true;
    progress.stopAnimation((value) => {
      pausedValueRef.current = value;
    });
  };

  const handlePressOut = () => {
    if (isHoldRef.current) {
      startAnimation(pausedValueRef.current);
    }
  };

  const handlePress = (direction: 'prev' | 'next') => {
    if (isHoldRef.current) {
      isHoldRef.current = false;
      return;
    }
    if (direction === 'prev') {
      goPrev();
    } else {
      goNext();
    }
  };

  const pauseForReaction = () => {
    if (touchPausedRef.current) return;
    touchPausedRef.current = true;
    progress.stopAnimation((value) => {
      pausedValueRef.current = value;
    });
  };

  const resumeAfterReaction = () => {
    if (!touchPausedRef.current) return;
    touchPausedRef.current = false;
    startAnimation(pausedValueRef.current);
  };

  if (!visible || statuses.length === 0) return null;
  const current = statuses[index];
  if (!current) return null;
  const reactions = current.reactions ?? [];
  const showFanBar = canReact && !!token;
  const showBar = showFanBar || showCounts;

  const handleReact = async (emoji: string) => {
    if (!token) return;
    try {
      const result = await reactToStatus(current.id, emoji, token);
      onStatusChange(current.id, result.reactions, result.my_reaction);
    } catch {
      // Silently ignore -- a failed reaction isn't worth interrupting the status for.
    }
  };

  const handleDelete = () => {
    if (!token) return;
    pauseForReaction();
    Alert.alert(
      'Delete this status?',
      'The status and its image are removed for good. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel', onPress: resumeAfterReaction },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteStatus(token, current.id);
              touchPausedRef.current = false;
              onStatusDeleted(current.id);
              onClose();
            } catch {
              resumeAfterReaction();
              Alert.alert('Error', 'Could not delete the status. Please try again.');
            }
          },
        },
      ],
      { cancelable: true, onDismiss: resumeAfterReaction }
    );
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.container}>
        <Image source={{ uri: current.media_url }} style={styles.image} resizeMode="contain" />
        <View style={[styles.progressRow, { top: insets.top + 8 }]}>
          {statuses.map((_, i) => (
            <View key={i} style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width:
                      i < index
                        ? '100%'
                        : i === index
                        ? progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0%', '100%'],
                          })
                        : '0%',
                  },
                ]}
              />
            </View>
          ))}
        </View>
        <TouchableOpacity
          style={[styles.closeButton, { top: insets.top + 20 }]}
          onPress={onClose}
        >
          <Ionicons name="close" size={22} color={colors.white} />
        </TouchableOpacity>
        {current.caption ? (
          <View
            style={[
              styles.captionBox,
              { bottom: insets.bottom + 24 + (showBar ? REACTION_BAR_HEIGHT : 0) },
            ]}
          >
            <Text style={styles.captionText}>{current.caption}</Text>
          </View>
        ) : null}
        <View style={styles.tapZones}>
          <Pressable
            style={styles.tapZone}
            delayLongPress={200}
            onPressIn={handlePressIn}
            onLongPress={handleLongPress}
            onPressOut={handlePressOut}
            onPress={() => handlePress('prev')}
          />
          <Pressable
            style={styles.tapZone}
            delayLongPress={200}
            onPressIn={handlePressIn}
            onLongPress={handleLongPress}
            onPressOut={handlePressOut}
            onPress={() => handlePress('next')}
          />
        </View>
        {showFanBar ? (
          <View
            style={[styles.reactionBar, { bottom: insets.bottom + 12 }]}
            onTouchStart={pauseForReaction}
            onTouchEnd={resumeAfterReaction}
            onTouchCancel={resumeAfterReaction}
          >
            {REACTION_EMOJIS.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                style={[styles.reactionItem, current.my_reaction === emoji && styles.reactionItemActive]}
                onPress={() => handleReact(emoji)}
              >
                <Text style={styles.reactionEmoji}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : showCounts ? (
          <View style={[styles.reactionBar, { bottom: insets.bottom + 12 }]}>
            {reactions.length > 0 ? (
              reactions.map((r) => (
                <Text key={r.emoji} style={styles.countText}>
                  {r.emoji} {r.count}
                </Text>
              ))
            ) : (
              <Text style={styles.countText}>No reactions yet</Text>
            )}
            <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={22} color="#ff6b6b" />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  image: { flex: 1, width: '100%' },
  progressRow: {
    position: 'absolute',
    left: 8,
    right: 8,
    flexDirection: 'row',
    gap: 4,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#fff' },
  closeButton: { position: 'absolute', right: 16, zIndex: 2 },
  captionBox: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 8,
    padding: 12,
  },
  captionText: { color: '#fff', fontSize: 15 },
  tapZones: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  tapZone: { flex: 1 },
  reactionBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 28,
    paddingVertical: 6,
    flexWrap: 'wrap',
  },
  reactionItem: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  reactionItemActive: { backgroundColor: 'rgba(255,255,255,0.3)' },
  reactionEmoji: { fontSize: 28 },
  countText: { color: '#fff', fontSize: 16, paddingHorizontal: 8, paddingVertical: 6 },
  deleteButton: { paddingHorizontal: 10, paddingVertical: 6 },
});
