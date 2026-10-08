import LoadingView from '../components/LoadingView';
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
  Share,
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
} from '../api/comments';
import { reportPost, reportComment } from '../api/reports';
import { deletePost } from '../api/admin';
import { ApiError } from '../api/client';
import ExpandableText from '../components/ExpandableText';
import PostVideo from '../components/PostVideo';
import PhotoCarousel from '../components/PhotoCarousel';
import { CommentRow, removeDeleted, applyReaction } from '../components/CommentsSheet';
import { useBrand } from '../context/BrandContext';
import BrandName from '../components/BrandName';
import { formatRelativeTime } from '../utils/time';
import { buildShareMessage } from '../utils/share';
import { colors } from '../theme';

type PostDetailRouteProp = RouteProp<HomeStackParamList, 'PostDetail'>;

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
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [openPickerId, setOpenPickerId] = useState<string | null>(null);

  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [draft, setDraft] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const postPickerOpen = openPickerId === 'post';

  const load = useCallback(
    async (showSpinner: boolean) => {
      if (showSpinner) setIsLoading(true);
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
    },
    [postId, token]
  );

  useFocusEffect(
    useCallback(() => {
      load(true);
    }, [load])
  );

  const handleReply = (comment: Comment) => {
    setReplyTo(comment);
    setExpanded((prev) => ({ ...prev, [comment.id]: true }));
    requestAnimationFrame(() => inputRef.current?.focus());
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

  const handleCommentLongPress = (comment: Comment) => {
    if (!token) return;
    if (role === 'admin') {
      Alert.alert('Delete this comment?', 'This removes the comment and its replies.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteComment(comment.id, token);
              await load(false);
            } catch (e) {
              setError(e instanceof ApiError ? e.message : 'Could not delete this comment.');
            }
          },
        },
      ]);
      return;
    }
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
      'The post, its comments, reactions and media are removed for good. This cannot be undone.',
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

  const { name: brandName } = useBrand();

  const handleShare = async () => {
    if (!post) return;
    try {
      await Share.share({
        message: buildShareMessage(post.id, post.caption, brandName),
      });
    } catch {
      return;
    }
  };

  const handleReactToPost = async (emoji: string) => {
    if (!token || !post) return;
    setOpenPickerId(null);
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
      return;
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
      await load(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not post your comment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <LoadingView />;

  const reactions = post?.reactions ?? [];

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      <FlatList
        style={styles.list}
        extraData={{ openPickerId, expanded }}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={() => setOpenPickerId(null)}
        data={comments}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <Pressable onPress={() => setOpenPickerId(null)}>
            {post && (
              <View style={styles.postHeader}>
                {post.admin_avatar_url ? (
                  <Image source={{ uri: post.admin_avatar_url }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarPlaceholder]}>
                    <Ionicons name="person" size={18} color={colors.white} />
                  </View>
                )}
                <View>
                  <View style={styles.postAuthorRow}>
                    <Text style={styles.postAuthor}>{post.admin_username ?? <BrandName />}</Text>
                    {post.admin_verified && (
                      <Ionicons name="checkmark-circle" size={14} color={colors.accent} style={styles.verifiedBadge} />
                    )}
                  </View>
                  <Text style={styles.postTime}>{formatRelativeTime(post.created_at)}</Text>
                </View>
              </View>
            )}
            {post?.media_url && post.media_type === 'video' ? (
              <PostVideo uri={post.media_url} posterUri={post.thumbnail_url} autoPlay style={styles.media} />
            ) : post?.media_urls && post.media_urls.length > 1 ? (
              <PhotoCarousel urls={post.media_urls} />
            ) : post?.media_url ? (
              <Image
                source={{ uri: post.media_url }}
                style={[styles.media, { aspectRatio: imageAspectRatio }]}
                resizeMode="cover"
                onLoad={(e) => {
                  const { width, height } = e.nativeEvent.source;
                  if (width && height) setImageAspectRatio(width / height);
                }}
              />
            ) : null}

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.action}
                onPress={handleLike}
                onLongPress={() => setOpenPickerId('post')}
                delayLongPress={300}
                accessibilityLabel="React to post"
              >
                {post?.my_reaction ? (
                  <Text style={styles.actionEmoji}>{post.my_reaction}</Text>
                ) : (
                  <Ionicons name="heart-outline" size={26} color={colors.textPrimary} />
                )}
                <Text style={styles.actionCount}>{post?.like_count ?? 0}</Text>
              </TouchableOpacity>
              <View style={styles.action}>
                <Ionicons name="chatbubble-outline" size={24} color={colors.textPrimary} />
                <Text style={styles.actionCount}>{total}</Text>
              </View>
              <TouchableOpacity style={styles.action} onPress={handleShare} accessibilityLabel="Share post">
                <Ionicons name="paper-plane-outline" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
              <View style={{ flex: 1 }} />
              {role === 'admin' ? (
                <TouchableOpacity onPress={handleDeletePost} hitSlop={8} accessibilityLabel="Delete post">
                  <Ionicons name="trash-outline" size={22} color={colors.danger} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={handleReportPost} hitSlop={8} accessibilityLabel="Report post">
                  <Ionicons name="flag-outline" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            {postPickerOpen && (
              <View style={styles.picker}>
                {REACTION_EMOJIS.map((emoji) => (
                  <TouchableOpacity key={emoji} style={styles.pickerItem} onPress={() => handleReactToPost(emoji)}>
                    <Text style={styles.pickerEmoji}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {reactions.length > 0 && (
              <View style={styles.summaryRow}>
                {reactions.map((r) => (
                  <Text key={r.emoji} style={styles.summaryText}>
                    {r.emoji} {r.count}
                  </Text>
                ))}
              </View>
            )}

            {post?.caption ? (
              <View style={styles.captionWrap}>
                <ExpandableText text={post.caption} numberOfLines={3} style={styles.caption} />
              </View>
            ) : null}

            {error && <Text style={styles.error}>{error}</Text>}
            <Text style={styles.commentsHeading}>
              {total === 1 ? '1 comment' : `${total} comments`}
            </Text>
          </Pressable>
        }
        ListEmptyComponent={<Text style={styles.placeholder}>No comments yet. Start the conversation.</Text>}
        renderItem={({ item }) => (
          <CommentRow
            comment={item}
            depth={0}
            expanded={!!expanded[item.id]}
            onToggle={() => setExpanded((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
            onReply={handleReply}
            onReact={handleReact}
            onLongPress={handleCommentLongPress}
            pickerId={openPickerId}
            onPickerChange={setOpenPickerId}
          />
        )}
      />

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  list: { flex: 1 },
  media: { width: '100%' },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
  },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarPlaceholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  postAuthorRow: { flexDirection: 'row', alignItems: 'center' },
  postAuthor: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  verifiedBadge: { marginLeft: 4 },
  postTime: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionEmoji: { fontSize: 24 },
  actionCount: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  picker: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 14,
    marginBottom: 8,
    paddingVertical: 6,
    borderRadius: 28,
    backgroundColor: colors.card,
  },
  pickerItem: { paddingHorizontal: 10, paddingVertical: 6 },
  pickerEmoji: { fontSize: 26 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 14, paddingBottom: 6 },
  summaryText: { fontSize: 13, color: colors.textSecondary },
  captionWrap: { paddingHorizontal: 14, paddingBottom: 8 },
  caption: { fontSize: 14, color: colors.textPrimary },
  commentsHeading: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  placeholder: { color: colors.placeholder, textAlign: 'center', marginTop: 24, marginBottom: 24 },
  error: { color: colors.danger, paddingHorizontal: 14, paddingTop: 8 },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 10,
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
  send: { paddingHorizontal: 6, paddingVertical: 10 },
});
