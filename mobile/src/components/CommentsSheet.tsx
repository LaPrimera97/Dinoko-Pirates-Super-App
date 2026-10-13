import InlineError from './InlineError';
import { ToastLayer, confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';
import {
  getComments,
  createComment,
  deleteComment,
  reactToComment,
  REACTION_EMOJIS,
  Comment,
  ReactionResult,
} from '../api/comments';
import { reportComment } from '../api/reports';
import { formatRelativeTime } from '../utils/time';
import { colors } from '../theme';

export function removeDeleted(comments: Comment[]): Comment[] {
  return comments
    .filter((c) => !c.is_deleted)
    .map((c) => ({ ...c, replies: removeDeleted(c.replies) }));
}

export function applyReaction(comments: Comment[], id: string, result: ReactionResult): Comment[] {
  return comments.map((c) =>
    c.id === id
      ? { ...c, reactions: result.reactions, my_reaction: result.my_reaction }
      : { ...c, replies: applyReaction(c.replies, id, result) }
  );
}

export function CommentRow({
  comment,
  depth,
  expanded,
  onToggle,
  onReply,
  onReact,
  onLongPress,
  pickerId,
  onPickerChange,
}: {
  comment: Comment;
  depth: number;
  expanded: boolean;
  onToggle: () => void;
  onReply: (comment: Comment) => void;
  onReact: (comment: Comment, emoji: string) => void;
  onLongPress: (comment: Comment) => void;
  pickerId: string | null;
  onPickerChange: (id: string | null) => void;
}) {
  const pickerOpen = pickerId === comment.id;
  const total = comment.reactions.reduce((n, r) => n + r.count, 0);
  const emojis = comment.reactions.map((r) => r.emoji).join(' ');
  const replyCount = comment.replies.length;
  const initial = (comment.author_username || '?').charAt(0).toUpperCase();

  return (
    <View>
      <View style={[styles.row, depth > 0 && styles.replyRow]}>
        {comment.author_avatar_url ? (
          <Image source={{ uri: comment.author_avatar_url }} style={styles.avatarPhoto} />
        ) : (
          <View style={[styles.avatar, comment.author_type === 'admin' && styles.avatarAdmin]}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
        )}
        <Pressable
          style={styles.body}
          onPress={() => onPickerChange(null)}
          onLongPress={() => onLongPress(comment)}
          delayLongPress={350}
        >
          <View style={styles.nameRow}>
            <Text style={styles.name}>{comment.author_username}</Text>
            {comment.author_verified && <Ionicons name="checkmark-circle" size={12} color={colors.accent} />}
            <Text style={styles.time}>{formatRelativeTime(comment.created_at)}</Text>
          </View>
          <Text style={styles.content}>{comment.content}</Text>
          <View style={styles.metaRow}>
            {emojis ? <Text style={styles.metaEmojis}>{emojis}</Text> : null}
            {depth === 0 && (
              <TouchableOpacity onPress={() => onReply(comment)} hitSlop={8}>
                <Text style={styles.metaAction}>Reply</Text>
              </TouchableOpacity>
            )}
          </View>
        </Pressable>
        <TouchableOpacity
          style={styles.heart}
          onPress={() => onReact(comment, comment.my_reaction ?? REACTION_EMOJIS[0])}
          onLongPress={() => onPickerChange(pickerOpen ? null : comment.id)}
          delayLongPress={300}
          accessibilityLabel="React to comment"
        >
          {comment.my_reaction ? (
            <Text style={styles.heartEmoji}>{comment.my_reaction}</Text>
          ) : (
            <Ionicons name="heart-outline" size={20} color={colors.textSecondary} />
          )}
          {total > 0 && <Text style={styles.heartCount}>{total}</Text>}
        </TouchableOpacity>
      </View>
      {pickerOpen && (
        <View style={[styles.picker, depth > 0 && styles.replyRow]}>
          {REACTION_EMOJIS.map((emoji) => (
            <TouchableOpacity
              key={emoji}
              onPress={() => {
                onPickerChange(null);
                onReact(comment, emoji);
              }}
            >
              <Text style={styles.pickerEmoji}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      {depth === 0 && replyCount > 0 && (
        <TouchableOpacity style={styles.viewReplies} onPress={onToggle}>
          <View style={styles.replyLine} />
          <Text style={styles.viewRepliesText}>
            {expanded ? 'Hide replies' : `View ${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`}
          </Text>
        </TouchableOpacity>
      )}
      {depth === 0 &&
        expanded &&
        comment.replies.map((reply) => (
          <CommentRow
            key={reply.id}
            comment={reply}
            depth={1}
            expanded={false}
            onToggle={() => {}}
            onReply={onReply}
            onReact={onReact}
            onLongPress={onLongPress}
            pickerId={pickerId}
            onPickerChange={onPickerChange}
          />
        ))}
    </View>
  );
}

export default function CommentsSheet({
  postId,
  onClose,
  onCountChange,
}: {
  postId: string | null;
  onClose: () => void;
  onCountChange: (postId: string, delta: number) => void;
}) {
  const { token, role } = useAuth();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [comments, setComments] = useState<Comment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [draft, setDraft] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [pickerId, setPickerId] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);

  const load = async (showSpinner: boolean) => {
    if (!postId) return;
    if (showSpinner) setIsLoading(true);
    try {
      const data = await getComments(postId, 50, 0, token);
      setComments(removeDeleted(data.items));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load comments.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (postId) {
      setComments([]);
      setReplyTo(null);
      setDraft('');
      setExpanded({});
      setPickerId(null);
      setError(null);
      load(true);
    }
  }, [postId]);

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  const handleReply = (comment: Comment) => {
    setReplyTo(comment);
    setExpanded((prev) => ({ ...prev, [comment.id]: true }));
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleReact = async (comment: Comment, emoji: string) => {
    setPickerId(null);
    if (!token) return;
    try {
      const result = await reactToComment(comment.id, emoji, token);
      setComments((prev) => applyReaction(prev, comment.id, result));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save your reaction.');
    }
  };

  const handleLongPress = (comment: Comment) => {
    if (!token) return;
    if (role === 'admin') {
      confirmAction({
        title: 'Delete this comment?',
        message: 'This removes the comment and its replies.',
        confirmLabel: 'Delete',
        destructive: true,
      }).then(async (ok) => {
        if (!ok) return;
        try {
          await deleteComment(comment.id, token);
          if (postId) onCountChange(postId, -(1 + comment.replies.length));
          await load(false);
        } catch (e) {
          showToast('error', friendlyError(e, 'Could not delete this comment.'));
        }
      });
      return;
    }
    confirmAction({
      title: 'Report this comment?',
      message: 'Our team will review it.',
      confirmLabel: 'Report',
      destructive: true,
    }).then(async (ok) => {
      if (!ok) return;
      try {
        await reportComment(comment.id, undefined, token);
        showToast('success', 'Thanks, we will review your report.');
      } catch (e) {
        showToast('error', friendlyError(e, 'Could not submit your report. Please try again.'));
      }
    });
  };

  const handleSubmit = async () => {
    if (!token || !postId || !draft.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await createComment(postId, draft.trim(), token, replyTo?.id);
      setDraft('');
      setReplyTo(null);
      onCountChange(postId, 1);
      await load(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not post your comment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={postId !== null} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        <Pressable style={styles.backdrop} onPress={close} />
        <View
          style={[
            styles.sheet,
            { height: Math.round(windowHeight * 0.72), paddingBottom: Math.max(insets.bottom, 8) },
          ]}
        >
          <View style={styles.handle} />
          <Text style={styles.title}>Comments</Text>
          {error ? <InlineError message={error} style={{ marginHorizontal: 14 }} /> : null}
          {isLoading ? (
            <ActivityIndicator style={{ marginTop: 32 }} />
          ) : (
            <FlatList
              style={styles.list}
              data={comments}
              keyExtractor={(item) => item.id}
              extraData={{ expanded, pickerId }}
              keyboardShouldPersistTaps="handled"
              onScrollBeginDrag={() => setPickerId(null)}
              ListEmptyComponent={<Text style={styles.empty}>No comments yet. Start the conversation.</Text>}
              renderItem={({ item }) => (
                <CommentRow
                  comment={item}
                  depth={0}
                  expanded={!!expanded[item.id]}
                  onToggle={() => setExpanded((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                  onReply={handleReply}
                  onReact={handleReact}
                  onLongPress={handleLongPress}
                  pickerId={pickerId}
                  onPickerChange={setPickerId}
                />
              )}
            />
          )}
          <View style={styles.composer}>
            {replyTo && (
              <View style={styles.replyBanner}>
                <Text style={styles.replyBannerText}>Replying to {replyTo.author_username}</Text>
                <TouchableOpacity onPress={() => setReplyTo(null)} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            )}
            <View style={styles.composerRow}>
              <TextInput
                ref={inputRef}
                style={styles.input}
                placeholder="Add a comment"
                placeholderTextColor={colors.placeholder}
                value={draft}
                onChangeText={setDraft}
                multiline
              />
              <TouchableOpacity
                style={styles.send}
                onPress={handleSubmit}
                disabled={!draft.trim() || isSubmitting}
                accessibilityLabel="Post comment"
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={colors.accent} />
                ) : (
                  <Ionicons
                    name="paper-plane"
                    size={22}
                    color={draft.trim() ? colors.accent : colors.textSecondary}
                  />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
      <ToastLayer />
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    overflow: 'hidden',
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginTop: 8,
  },
  title: {
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  error: { color: colors.danger, paddingHorizontal: 16, paddingTop: 8 },
  list: { flex: 1 },
  empty: { color: colors.placeholder, textAlign: 'center', marginTop: 32 },
  row: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  replyRow: { marginLeft: 44 },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarAdmin: { backgroundColor: colors.accent },
  avatarPhoto: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface },
  avatarText: { color: colors.white, fontSize: 13, fontWeight: '600' },
  body: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  time: { fontSize: 12, color: colors.textSecondary, marginLeft: 4 },
  content: { fontSize: 14, color: colors.textPrimary, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4 },
  metaEmojis: { fontSize: 12, color: colors.textSecondary },
  metaAction: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  heart: { alignItems: 'center', minWidth: 28, paddingTop: 4 },
  heartEmoji: { fontSize: 18 },
  heartCount: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  picker: {
    flexDirection: 'row',
    gap: 14,
    alignSelf: 'flex-start',
    marginLeft: 54,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  pickerEmoji: { fontSize: 24 },
  viewReplies: { flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 54, paddingVertical: 6 },
  replyLine: { width: 24, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.textSecondary },
  viewRepliesText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  replyBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  replyBannerText: { fontSize: 12, color: colors.textPrimary },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
    maxHeight: 100,
  },
  send: { paddingHorizontal: 6, paddingVertical: 10 },
});
