import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';
import { reportPost } from '../api/reports';
import { deletePost } from '../api/admin';
import type { Post } from '../api/posts';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { buildShareMessage } from '../utils/share';
import { colors } from '../theme';
import { track } from '../utils/analytics';

export default function PostMenuButton({
  postId,
  caption,
  top,
  bottom,
  right,
  left,
  beforeReport,
  onDeleted,
}: {
  postId: string;
  caption?: string | null;
  top?: number;
  bottom?: number;
  right?: number;
  left?: number;
  beforeReport?: () => void;
  onDeleted?: (postId: string) => void;
}) {
  const { token, role } = useAuth();
  const { name: brandName } = useBrand();
  const [open, setOpen] = useState(false);
  const canReport = !!token && role !== 'admin';
  const canDelete = !!token && role === 'admin' && !!onDeleted;
  const anchor = left !== undefined ? { left } : { right: right ?? 14 };
  const buttonVertical = bottom !== undefined ? { bottom } : { top: top ?? 0 };
  const menuVertical = bottom !== undefined ? { bottom: bottom + 44 } : { top: (top ?? 0) + 44 };

  const handleShare = async () => {
    setOpen(false);
    track('share', { target_id: postId });
    try {
      await Share.share({
        message: buildShareMessage(postId, caption as Post['caption'], brandName),
      });
    } catch {
      return;
    }
  };

  const handleReport = () => {
    setOpen(false);
    beforeReport?.();
    setTimeout(() => {
      confirmAction({
        title: 'Report this post?',
        message: 'Our team will review it.',
        confirmLabel: 'Report',
        destructive: true,
      }).then(async (ok) => {
        if (!ok) return;
        try {
          await reportPost(postId, undefined, token as string);
          showToast('success', 'Thanks, we will review your report.');
        } catch (e) {
          showToast('error', friendlyError(e, 'Could not submit your report. Please try again.'));
        }
      });
    }, beforeReport ? 350 : 0);
  };

  const handleDelete = () => {
    setOpen(false);
    beforeReport?.();
    setTimeout(() => {
      confirmAction({
        title: 'Delete this post?',
        message: 'This permanently removes the post and its media.',
        confirmLabel: 'Delete',
        destructive: true,
      }).then(async (ok) => {
        if (!ok) return;
        try {
          await deletePost(token as string, postId);
          showToast('success', 'Post deleted.');
          onDeleted?.(postId);
        } catch (e) {
          showToast('error', friendlyError(e, 'Could not delete the post. Please try again.'));
        }
      });
    }, beforeReport ? 350 : 0);
  };

  return (
    <>
      {open ? <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} /> : null}
      <TouchableOpacity
        style={[styles.button, buttonVertical, anchor]}
        onPress={() => setOpen((o) => !o)}
        hitSlop={10}
        accessibilityLabel="More options"
      >
        <Ionicons name="ellipsis-vertical" size={20} color="#ffffff" />
      </TouchableOpacity>
      {open ? (
        <View style={[styles.menu, menuVertical, anchor]}>
          <TouchableOpacity style={styles.item} onPress={handleShare} accessibilityLabel="Share post">
            <Text style={styles.itemText}>Share</Text>
          </TouchableOpacity>
          {canReport ? (
            <TouchableOpacity style={styles.item} onPress={handleReport} accessibilityLabel="Report post">
              <Text style={[styles.itemText, { color: colors.danger }]}>Report</Text>
            </TouchableOpacity>
          ) : null}
          {canDelete ? (
            <TouchableOpacity style={styles.item} onPress={handleDelete} accessibilityLabel="Delete post">
              <Text style={[styles.itemText, { color: colors.danger }]}>Delete</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: {
    position: 'absolute',
    minWidth: 130,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    elevation: 8,
  },
  item: { paddingHorizontal: 16, paddingVertical: 12 },
  itemText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
});
