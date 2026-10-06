import { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute, RouteProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import type { HomeStackParamList } from '../navigation/HomeStack';
import { useAuth } from '../context/AuthContext';
import { getPost, reactToPost, Post } from '../api/posts';
import {
  getComments,
  createComment,
  deleteComment,
  reactToComment,
  REACTION_EMOJIS,
  Comment,
  ReactionResult,
} from '../api/comments';
import { reportPost, reportComment } from '../api/reports';
import { deletePost } from '../api/admin';
import { ApiError } from '../api/client';
import ExpandableText from '../components/ExpandableText';
import PostVideo from '../components/PostVideo';
import { colors } from '../theme';

type PostDetailRouteProp = RouteProp<HomeStackParamList, 'PostDetail'>;

function removeDeleted(comments: Comment[]): Comment[] {
  return comments
    .filter((c) => !c.is_deleted)
    .map((c) => ({ ...c, replies: removeDeleted(c.replies) }));
}

function applyReaction(comments: Comment[], id: string, result: ReactionResult): Comment[] {
  return comments.map((c) =>
    c.id === id
      ? { ...c, reactions: result.reactions, my_reaction: result.my_reaction }
      : { ...c, replies: applyReaction(c.replies, id, result) }
  );
}

function CommentItem({
  comment,
  depth,
  onReply,
  canModerate,
  onDelete,
  canReport,
  onReport,
  onReact,
  openPickerId,
  onPickerChange,
}: {
  comment: Comment;
  depth: number;
  onReply: (comment: Comment) => void;
  canModerate: boolean;
  onDelete: (comment: Comment) => void;
  canReport: boolean;
  onReport: (comment: Comment) => void;
  onReact: (comment: Comment, emoji: string) => void;
  openPickerId: string | null;
  onPickerChange: (id: string | null) => void;
}) {
  const pickerOpen = openPickerId === comment.id;

  return (
    <View style={{ marginLeft: depth * 16 }}>
      <Pressable style={styles.commentRow} onPress={() => onPickerChange(null)}>
        <View style={styles.commentAuthorRow}>
          <Text style={styles.commentAuthor}>{comment.author_username}</Text>
          {comment.author_verified && (
            <Ionicons name="checkmark-circle" size={12} color={colors.accent} />
          )}
        </View>
        <Text style={styles.commentContent}>{comment.content}</Text>
        {comment.reactions.length > 0 && (
          <View style={styles.reactionRow}>
            {comment.reactions.map((reaction) => (
              <TouchableOpacity
                key={reaction.emoji}
                style={[styles.reactionChip, comment.my_reaction === reaction.emoji && styles.reactionChipActive]}
                onPress={() => onReact(comment, reaction.emoji)}
              >
                <Text style={styles.reactionEmoji}>{reaction.emoji}</Text>
                <Text style={styles.reactionCount}>{reaction.count}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {pickerOpen && (
          <View style={styles.reactionPicker}>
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
        <View style={styles.commentActions}>
          <TouchableOpacity
            onPress={() => onReact(comment, comment.my_reaction ?? REACTION_EMOJIS[0])}
            onLongPress={() => onPickerChange(pickerOpen ? null : comment.id)}
            delayLongPress={300}
          >
            <Text style={[styles.replyLink, comment.my_reaction ? styles.reactedLink : null]}>
              {comment.my_reaction ?? 'React'}
            </Text>
          </TouchableOpacity>
          {depth === 0 && (
            <TouchableOpacity onPress={() => onReply(comment)}>
              <Text style={styles.replyLink}>Reply</Text>
            </TouchableOpacity>
          )}
          {canModerate && (
            <TouchableOpacity onPress={() => onDelete(comment)}>
              <Text style={styles.deleteLink}>Delete</Text>
            </TouchableOpacity>
          )}
          {canReport && (
            <TouchableOpacity onPress={() => onReport(comment)}>
              <Text style={styles.replyLink}>Report</Text>
            </TouchableOpacity>
          )}
        </View>
      </Pressable>
      {comment.replies.map((reply) => (
        <CommentItem
          key={reply.id}
          comment={reply}
          depth={depth + 1}
          onReply={onReply}
          canModerate={canModerate}
          onDelete={onDelete}
          canReport={canReport}
          onReport={onReport}
          onReact={onReact}
          openPickerId={openPickerId}
          onPickerChange={onPickerChange}
        />
      ))}
    </View>
  );
}

export default function PostDetailScreen() {
  const route = useRoute<PostDetailRouteProp>();
  const { postId } = route.params;
  const { token, role } = useAuth();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageAspectRatio, setImageAspectRatio] = useState(1);

  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [draft, setDraft] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [postData, commentData] = await Promise.all([
        getPost(postId),
        getComments(postId, 50, 0, token),
      ]);
      setPost(postData);
      setComments(removeDeleted(commentData.items));
      setTotal(commentData.total);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load this post.');
    } finally {
      setIsLoading(false);
    }
  }, [postId, token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleReply = (comment: Comment) => {
    setReplyTo(comment);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleDelete = async (comment: Comment) => {
    if (!token) return;
    try {
      await deleteComment(comment.id, token);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not delete this comment.');
    }
  };

  const handleReact = async (comment: Comment, emoji: string) => {
    setOpenPickerId(null);
    if (!token) return;
    try {
      const result = await reactToComment(comment.id, emoji, token);
      setComments((prev) => applyReaction(prev, comment.id, result));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save your reaction.');
    }
  };

  const handleReportComment = (comment: Comment) => {
    if (!token) return;
    Alert.alert('Report this comment?', 'Our team will review it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        style: 'destructive',
        onPress: async () => {
          try {
            await reportComment(comment.id, undefined, token);
            Alert.alert('Thanks', 'We will review your report.');
          } catch {
            Alert.alert('Error', 'Could not submit your report. Please try again.');
          }
        },
      },
    ]);
  };

  const handleDeletePost = () => {
    if (!token || !post) return;
    Alert.alert(
      'Delete this post?',
      'The post, its comments, reactions and image are removed for good. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePost(token, post.id);
              navigation.goBack();
            } catch (e) {
              setError(e instanceof ApiError ? e.message : 'Could not delete this post.');
            }
          },
        },
      ]
    );
  };

  const handleReportPost = () => {
    if (!token || !post) return;
    Alert.alert('Report this post?', 'Our team will review it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        style: 'destructive',
        onPress: async () => {
          try {
            await reportPost(post.id, undefined, token);
            Alert.alert('Thanks', 'We will review your report.');
          } catch {
            Alert.alert('Error', 'Could not submit your report. Please try again.');
          }
        },
      },
    ]);
  };

  const [openPickerId, setOpenPickerId] = useState<string | null>(null);
  const postPickerOpen = openPickerId === 'post';
  const setPostPickerOpen = (open: boolean) => setOpenPickerId(open ? 'post' : null);

  const handleReactToPost = async (emoji: string) => {
    if (!token || !post) return;
    setPostPickerOpen(false);
    try {
      const result = await reactToPost(post.id, emoji, token);
      setPost({
        ...post,
        reactions: result.reactions,
        my_reaction: result.my_reaction,
        like_count: result.like_count,
        liked: result.my_reaction !== null,
      });
    } catch {
      // Silently ignore -- consistent with the feed's like button.
    }
  };

  const handleLike = () => handleReactToPost(post?.my_reaction ?? REACTION_EMOJIS[0]);

  const handleSubmit = async () => {
    if (!token || !draft.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await createComment(postId, draft.trim(), token, replyTo?.id);
      setDraft('');
      setReplyTo(null);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not post your comment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <ActivityIndicator style={{ marginTop: 40 }} />;
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      <FlatList
        style={styles.list}
        extraData={openPickerId}
        onScrollBeginDrag={() => setOpenPickerId(null)}
        data={comments}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <Pressable onPress={() => setOpenPickerId(null)}>
            {post?.caption && (
              <ExpandableText text={post.caption} numberOfLines={3} style={styles.caption} />
            )}
            {post?.media_url && post.media_type === 'video' ? (
              <PostVideo uri={post.media_url} autoPlay style={styles.postImage} />
            ) : post?.media_url ? (
              <Image
                source={{ uri: post.media_url }}
                style={[styles.postImage, { aspectRatio: imageAspectRatio }]}
                resizeMode="cover"
                onLoad={(e) => {
                  const { width, height } = e.nativeEvent.source;
                  if (width && height) setImageAspectRatio(width / height);
                }}
              />
            ) : null}
            <View style={styles.postFooter}>
              <TouchableOpacity style={styles.footerItem} onPress={handleLike} onLongPress={() => setPostPickerOpen(true)} delayLongPress={300}>
                {post?.my_reaction ? (<Text style={{ fontSize: 18 }}>{post.my_reaction}</Text>) : (<Ionicons name="heart-outline" size={18} color={colors.textSecondary} />)}
                <Text style={styles.footerText}>{post?.like_count ?? 0}</Text>
              </TouchableOpacity>
              <View style={styles.footerItem}>
                <Ionicons name="chatbubble-outline" size={18} color={colors.textSecondary} />
                <Text style={styles.footerText}>{total}</Text>
              </View>
              {role !== 'admin' && (
                <TouchableOpacity style={styles.footerItem} onPress={handleReportPost}>
                  <Ionicons name="flag-outline" size={18} color={colors.textSecondary} />
                  <Text style={styles.footerText}>Report</Text>
                </TouchableOpacity>
              )}
              {role === 'admin' && (
                <TouchableOpacity style={styles.footerItem} onPress={handleDeletePost}>
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  <Text style={[styles.footerText, { color: colors.danger }]}>Delete</Text>
                </TouchableOpacity>
              )}
            </View>
            {(post?.reactions ?? []).length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 16, paddingBottom: 8 }}>
                {(post?.reactions ?? []).map((r) => (
                  <Text key={r.emoji} style={styles.footerText}>
                    {r.emoji} {r.count}
                  </Text>
                ))}
              </View>
            )}
            {postPickerOpen && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginHorizontal: 16, marginBottom: 8, paddingVertical: 6, borderRadius: 28, backgroundColor: colors.surface }}>
                {REACTION_EMOJIS.map((emoji) => (
                  <TouchableOpacity key={emoji} style={{ paddingHorizontal: 10, paddingVertical: 6 }} onPress={() => handleReactToPost(emoji)}>
                    <Text style={{ fontSize: 26 }}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {error && <Text style={styles.error}>{error}</Text>}
            <Text style={styles.commentsHeading}>Comments</Text>
          </Pressable>
        }
        ListEmptyComponent={<Text style={styles.placeholder}>No comments yet -- be the first.</Text>}
        renderItem={({ item }) => (
          <CommentItem
            comment={item}
            depth={0}
            onReply={handleReply}
            canModerate={role === 'admin'}
            onDelete={handleDelete}
            canReport={role !== 'admin'}
            onReport={handleReportComment}
            onReact={handleReact}
            openPickerId={openPickerId}
            onPickerChange={setOpenPickerId}
          />
        )}
      />

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {replyTo && (
          <View style={styles.replyBanner}>
            <Text style={styles.replyBannerText}>Replying to {replyTo.author_username}</Text>
            <TouchableOpacity onPress={() => setReplyTo(null)}>
              <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.composerRow}>
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder="Add a comment..."
            placeholderTextColor={colors.placeholder}
            value={draft}
            onChangeText={setDraft}
            multiline
          />
          <TouchableOpacity
            style={styles.sendButton}
            onPress={handleSubmit}
            disabled={!draft.trim() || isSubmitting}
          >
            <Text style={styles.sendButtonText}>{isSubmitting ? '...' : 'Post'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  list: { flex: 1, paddingHorizontal: 16 },
  postImage: { width: '100%', borderRadius: 12, marginTop: 8 },
  caption: { fontSize: 15, marginTop: 12, fontWeight: '600', color: colors.textPrimary },
  postFooter: { flexDirection: 'row', gap: 16, marginTop: 12, marginBottom: 8 },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { fontSize: 14, color: colors.textSecondary },
  commentsHeading: { fontSize: 16, fontWeight: '700', marginTop: 12, marginBottom: 8, color: colors.textPrimary },
  placeholder: { color: colors.placeholder, textAlign: 'center', marginTop: 24 },
  error: { color: colors.danger, marginTop: 8 },
  commentRow: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  commentAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  commentAuthor: { fontWeight: '700', fontSize: 13, color: colors.textPrimary },
  commentContent: { fontSize: 14, color: colors.textPrimary },
  replyLink: { fontSize: 12, color: colors.textSecondary, marginTop: 4, fontWeight: '600' },
  commentActions: { flexDirection: 'row', gap: 16, marginTop: 4 },
  deleteLink: { fontSize: 12, color: colors.danger, fontWeight: '600' },
  reactionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  reactionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reactionChipActive: { borderColor: colors.accent },
  reactionEmoji: { fontSize: 13 },
  reactionCount: { fontSize: 12, color: colors.textSecondary },
  reactionPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.card,
    alignSelf: 'flex-start',
  },
  pickerEmoji: { fontSize: 24 },
  reactedLink: { color: colors.accent },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.card,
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
  sendButton: {
    backgroundColor: colors.accent,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  sendButtonText: { color: colors.white, fontWeight: '600' },
});
