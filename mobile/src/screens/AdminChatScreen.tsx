import InlineError from '../components/InlineError';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import LoadingView from '../components/LoadingView';
import { useBrand } from '../context/BrandContext';
import RecorderBar from '../components/RecorderBar';
import ChatImage from '../components/ChatImage';
import ChatPhotoGrid from '../components/ChatPhotoGrid';
import { useCallback, useState, useEffect } from 'react';
import {
  Linking,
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
} from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRoute, RouteProp } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { isVideoAsset, makeVideoThumb, MAX_CHAT_VIDEO_BYTES, MAX_CHAT_PHOTOS } from '../utils/media';
import * as FileSystem from 'expo-file-system/legacy';
import AttachSheet from '../components/AttachSheet';
import ComposerRow from '../components/ComposerRow';
import GalleryPicker, { requestGalleryPermission } from '../components/GalleryPicker';
import MediaPreview from '../components/MediaPreview';
import MessageActions from '../components/MessageActions';
import ChatHeaderMenu from '../components/ChatHeaderMenu';
import { REACTION_EMOJIS } from '../api/comments';
import { deleteMessage, clearChat, reactToMessage } from '../api/messages';
import { useNavigation } from '@react-navigation/native';
import { Alert } from 'react-native';
import PdfBubble from '../components/PdfBubble';
import FanAvatar from '../components/FanAvatar';
import PostVideo from '../components/PostVideo';
import {
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { useAuth } from '../context/AuthContext';
import { getThread, sendMessage, sendMessageWithPhotos, sameThread, Message, Attachment } from '../api/messages';
import { usePolling } from '../utils/usePolling';
import type { AdminMessagesStackParamList } from '../navigation/AdminMessagesStack';
import { colors } from '../theme';

type Route = RouteProp<AdminMessagesStackParamList, 'AdminChat'>;

function formatDuration(totalSeconds: number) {
  const safeSeconds = Number.isFinite(totalSeconds) && totalSeconds > 0 ? totalSeconds : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = Math.floor(safeSeconds % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function VoiceBubble({ uri, isMine }: { uri: string; isMine: boolean }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const togglePlay = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.duration > 0 && status.currentTime >= status.duration) {
      player.seekTo(0);
    }
    player.play();
  };

  const progress = status.duration > 0 ? status.currentTime / status.duration : 0;
  const displaySeconds = status.playing ? status.currentTime : status.duration;

  return (
    <View style={styles.voiceBubbleInner}>
      <TouchableOpacity style={styles.voicePlayButton} onPress={togglePlay}>
        <Ionicons name={status.playing ? 'pause' : 'play'} size={16} color={colors.white} />
      </TouchableOpacity>
      <View style={styles.voiceProgressTrack}>
        <View style={[styles.voiceProgressFill, { width: `${Math.min(progress * 100, 100)}%` }]} />
      </View>
      <Text style={[styles.voiceDuration, isMine ? styles.textMine : styles.textTheirs]}>
        {formatDuration(displaySeconds)}
      </Text>
    </View>
  );
}

function MessageBubble({
  message,
  onDelete,
  fanAvatarUrl,
  fanName,
}: {
  message: Message;
  onDelete?: (m: Message) => void;
  fanAvatarUrl?: string | null;
  fanName?: string | null;
}) {
  const isMine = message.sender === 'admin';
  return (
    <View style={[styles.bubbleRow, isMine ? styles.bubbleRowMine : styles.bubbleRowTheirs]}>
      {!isMine ? <FanAvatar url={fanAvatarUrl} name={fanName} /> : null}
      <TouchableOpacity
        activeOpacity={1}
        delayLongPress={350}
        onLongPress={onDelete ? () => onDelete(message) : undefined}
        style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}
      >
        {message.media_type === 'image' && message.media_urls && message.media_urls.length > 1 && (
          <ChatPhotoGrid urls={message.media_urls} />
        )}
        {message.media_type === 'image' && message.media_url && !(message.media_urls && message.media_urls.length > 1) && (
          <ChatImage uri={message.media_url} style={styles.imageAttachment} />
        )}
        {message.media_type === 'voice' && message.media_url && (
          <VoiceBubble uri={message.media_url} isMine={isMine} />
        )}
        {message.media_type === 'pdf' && message.media_url && (
          <PdfBubble url={message.media_url} isMine={isMine} />
        )}
        {message.media_type === 'video' && message.media_url && (
          <PostVideo uri={message.media_url} posterUri={message.thumbnail_url} style={styles.chatVideo} />
        )}
        {message.content && (
          <Text style={isMine ? styles.textMine : styles.textTheirs}>{message.content}</Text>
        )}
        {(message.user_reaction || message.admin_reaction) && (
          <View style={styles.reactionPill}>
            <Text style={styles.reactionPillText}>
              {[message.user_reaction, message.admin_reaction].filter(Boolean).join(' ')}
            </Text>
          </View>
        )}
        {onDelete && message.media_type && message.media_type !== 'voice' && (
          <TouchableOpacity style={styles.bubbleMenu} onPress={() => onDelete(message)} hitSlop={8}>
            <Ionicons name="ellipsis-horizontal" size={16} color="#ffffff" />
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    </View>
  );
}

export default function AdminChatScreen() {
  const { params } = useRoute<Route>();
  const { userId, username, avatarUrl } = params;
  const { token } = useAuth();
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<Attachment | null>(null);
  const [attachMenuVisible, setAttachMenuVisible] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [pendingExtras, setPendingExtras] = useState<Attachment[]>([]);

  const removePhoto = (index: number) => {
    if (!pendingAttachment) return;
    const all = [pendingAttachment, ...pendingExtras].filter((_, i) => i !== index);
    if (all.length === 0) {
      setPreviewVisible(false);
      setPendingAttachment(null);
      setPendingExtras([]);
      return;
    }
    setPendingAttachment(all[0]);
    setPendingExtras(all.slice(1));
  };

  const { name: brandName } = useBrand();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(recorder, 100);
  const [recordingActive, setRecordingActive] = useState(false);
  const [recordingPaused, setRecordingPaused] = useState(false);
  const [sendAfterRecording, setSendAfterRecording] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getThread(token, userId);
      setMessages(data.items);
    } catch (e: any) {
      setError(e.message ?? 'Could not load messages.');
    } finally {
      setIsLoading(false);
    }
  }, [token, userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const refreshQuietly = useCallback(async () => {
    if (!token) return;
    try {
      const data = await getThread(token, userId);
      setMessages((prev) => (sameThread(prev, data.items) ? prev : data.items));
    } catch {
      return;
    }
  }, [token, userId]);

  usePolling(refreshQuietly, 4000, !isLoading && !isSending);

  const navigation = useNavigation();
  const [menuOpen, setMenuOpen] = useState(false);

  const confirmDelete = async (message: Message) => {
    const ok = await confirmAction({
      title: 'Delete message?',
      message: 'This removes it for everyone in this chat.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok || !token) return;
    try {
      await deleteMessage(token, message.id);
      setMessages((prev) => prev.filter((m) => m.id !== message.id));
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not delete that message.'));
    }
  };

  const confirmClear = async () => {
    const ok = await confirmAction({
      title: 'Clear this chat?',
      message: 'The messages are removed from your view only. The other person keeps their copy.',
      confirmLabel: 'Clear chat',
      destructive: true,
    });
    if (!ok || !token) return;
    try {
      await clearChat(token, userId);
      setMessages([]);
      setError(null);
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not clear the chat.'));
    }
  };

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => setMenuOpen((o) => !o)}
          hitSlop={12}
          style={{ marginRight: 4 }}
          accessibilityLabel="More options"
        >
          <Ionicons name="ellipsis-vertical" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, token]);

  const [actionsFor, setActionsFor] = useState<Message | null>(null);

  const openActions = (message: Message) => setActionsFor(message);

  const handleReaction = async (message: Message, emoji: string) => {
    setActionsFor(null);
    if (!token) return;
    const mine = message.admin_reaction ?? null;
    try {
      const updated = await reactToMessage(token, message.id, mine === emoji ? '' : emoji);
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    } catch (e: any) {
      showToast('error', friendlyError(e, 'Could not save your reaction.'));
    }
  };

  const handleSend = async () => {
    if (!token || isSending) return;
    if (!draft.trim() && !pendingAttachment) return;
    setIsSending(true);
    try {
      if (pendingAttachment && pendingExtras.length > 0) {
        const outcome = await sendMessageWithPhotos(
          token,
          draft.trim() || null,
          [pendingAttachment, ...pendingExtras],
          userId
        );
        if (outcome.failed > 0) {
          showToast(
            'error',
            `${outcome.sent} of ${outcome.total} photos were sent. ${outcome.failed} could not be uploaded.`
          );
        }
      } else {
        await sendMessage(token, draft.trim() || null, pendingAttachment ?? undefined, userId);
      }
      setDraft('');
      setPendingAttachment(null);
      setPendingExtras([]);
      await load();
    } catch (e: any) {
      showToast('error', friendlyError(e, 'Could not send your message.'));
    } finally {
      setIsSending(false);
    }
  };

  const pickImage = async () => {
    setAttachMenuVisible(false);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library access is needed to attach an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_CHAT_PHOTOS,
      quality: 0.8,
    });
    if (result.canceled || result.assets.length === 0) return;
    const assets = result.assets;
    if (assets.length > 1 && assets.some((a) => isVideoAsset(a))) {
      setError('A video has to be sent on its own. Choose up to 10 photos, or a single video.');
      return;
    }
    const firstAsset = assets[0];
    if (isVideoAsset(firstAsset) && firstAsset.fileSize && firstAsset.fileSize > MAX_CHAT_VIDEO_BYTES) {
      setError(`That video is ${(firstAsset.fileSize / 1024 / 1024).toFixed(1)} MB. Chat videos can be up to 25 MB.`);
      return;
    }
    const attachments: Attachment[] = [];
    for (let i = 0; i < assets.length; i++) {
      const asset = assets[i];
      const video = isVideoAsset(asset);
      attachments.push({
        uri: asset.uri,
        name: asset.fileName || (video ? `video-${Date.now()}.mp4` : `photo-${Date.now()}-${i}.jpg`),
        mimeType: asset.mimeType || (video ? 'video/mp4' : 'image/jpeg'),
        thumbUri: video ? await makeVideoThumb(asset.uri) : null,
      });
    }
    setPendingAttachment(attachments[0]);
    setPendingExtras(attachments.slice(1));
    setPreviewVisible(true);
  };

  const [sendAfterCaption, setSendAfterCaption] = useState(false);

  useEffect(() => {
    if (sendAfterCaption) {
      setSendAfterCaption(false);
      handleSend();
    }
  }, [sendAfterCaption]);

  const openGallery = async () => {
    try {
      if (await requestGalleryPermission()) {
        setGalleryVisible(true);
        return;
      }
    } catch {
    }
    setAttachMenuVisible(true);
  };

  const onGalleryDone = (items: Attachment[]) => {
    setGalleryVisible(false);
    setPendingAttachment(items[0]);
    setPendingExtras(items.slice(1));
    setTimeout(() => setPreviewVisible(true), 250);
  };

  const onGalleryDocument = () => {
    setGalleryVisible(false);
    setTimeout(() => pickPdf(), 250);
  };

  const pickPdf = async () => {
    setAttachMenuVisible(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > 15 * 1024 * 1024) {
        setError('That PDF is larger than 15 MB.');
        return;
      }
      let uri = asset.uri;
      if (Platform.OS !== 'web') {
        const blob = await (await fetch(asset.uri)).blob();
        const dataUrl: string = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        uri = `${FileSystem.cacheDirectory}doc-${Date.now()}.pdf`;
        await FileSystem.writeAsStringAsync(uri, dataUrl.split(',')[1], {
          encoding: FileSystem.EncodingType.Base64,
        });
      }
      setError(null);
      setPendingAttachment({
        uri,
        name: asset.name || `document-${Date.now()}.pdf`,
        mimeType: 'application/pdf',
      });
      setPreviewVisible(true);
    } catch (e: any) {
      showToast('error', 'Could not attach that PDF. Please try a different file.');
    }
  };

  const startRecording = async () => {
    setAttachMenuVisible(false);
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setError('Microphone access is needed to record a voice message.');
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setRecordingPaused(false);
    setRecordingActive(true);
  };

  const toggleRecordingPause = async () => {
    if (recordingPaused) {
      recorder.record();
      setRecordingPaused(false);
    } else {
      recorder.pause();
      setRecordingPaused(true);
    }
  };

  const stopRecording = async () => {
    await recorder.stop();
    setRecordingActive(false);
    setRecordingPaused(false);
    const uri = recorder.uri;
    if (uri) {
      setPendingAttachment({
        uri,
        name: `voice-${Date.now()}.m4a`,
        mimeType: 'audio/mp4',
      });
    }
  };

  const sendRecording = async () => {
    await stopRecording();
    if (recorder.uri) setSendAfterRecording(true);
  };

  useEffect(() => {
    if (sendAfterRecording && pendingAttachment) {
      setSendAfterRecording(false);
      handleSend();
    }
  }, [sendAfterRecording, pendingAttachment]);

  const cancelRecording = async () => {
    await recorder.stop();
    setRecordingActive(false);
    setRecordingPaused(false);
  };

  if (isLoading) return <LoadingView />;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      <FlatList
        style={styles.list}
        data={messages}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<Text style={styles.placeholder}>No messages in this thread yet.</Text>}
        ListHeaderComponent={error ? <InlineError message={error} style={{ marginHorizontal: 12 }} /> : null}
        renderItem={({ item }) => (
          <MessageBubble
            message={item}
            onDelete={openActions}
            fanAvatarUrl={avatarUrl}
            fanName={username}
          />
        )}
      />

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {pendingAttachment && !previewVisible && !isSending && !sendAfterCaption && !((isSending || sendAfterRecording) && pendingAttachment.mimeType.startsWith('audio/')) && (
          <View style={styles.attachmentPreview}>
            {pendingAttachment.mimeType.startsWith('image/') ? (
              <Image source={{ uri: pendingAttachment.uri }} style={styles.attachmentThumb} />
            ) : (
              <View style={styles.attachmentPreviewLabelRow}>
                <Ionicons name="mic" size={16} color={colors.textSecondary} />
                <Text style={styles.attachmentPreviewLabel}>{pendingAttachment.name}</Text>
              </View>
            )}
            <TouchableOpacity
              onPress={() => {
                setPendingAttachment(null);
                setPendingExtras([]);
              }}
            >
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        )}

        {recordingActive ? (
          <RecorderBar
            durationMillis={recorderState.durationMillis}
            metering={recorderState.metering}
            paused={recordingPaused}
            onCancel={cancelRecording}
            onTogglePause={toggleRecordingPause}
            onSend={sendRecording}
          />
        ) : (
          <ComposerRow
            value={draft}
            onChangeText={setDraft}
            placeholder={`Reply as ${brandName}...`}
            onAttach={openGallery}
            onSend={() => handleSend()}
            onRecord={startRecording}
            sending={isSending}
            canSend={!!draft.trim() || !!pendingAttachment}
          />
        )}
      </View>

      <GalleryPicker
        visible={galleryVisible}
        onClose={() => setGalleryVisible(false)}
        onDocument={onGalleryDocument}
        onDone={onGalleryDone}
      />
      <AttachSheet
        visible={attachMenuVisible}
        onClose={() => setAttachMenuVisible(false)}
        bottomOffset={insets.bottom + 80}
        items={[
          { key: 'gallery', label: 'Gallery', icon: 'images', color: '#C13FB5', onPress: pickImage },
          { key: 'pdf', label: 'Document', icon: 'document-text', color: '#5B5FEF', onPress: pickPdf },
        ]}
      />
      <ChatHeaderMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onClearChat={() => {
          setMenuOpen(false);
          confirmClear();
        }}
      />
      <MessageActions
        visible={actionsFor !== null}
        emojis={REACTION_EMOJIS}
        current={actionsFor ? actionsFor.admin_reaction ?? null : null}
        canDelete={true}
        onReact={(emoji) => actionsFor && handleReaction(actionsFor, emoji)}
        onDelete={() => {
          const target = actionsFor;
          setActionsFor(null);
          if (target) confirmDelete(target);
        }}
        onClose={() => setActionsFor(null)}
      />
      <MediaPreview
        visible={previewVisible}
        media={pendingAttachment}
        photos={pendingAttachment && pendingExtras.length > 0 ? [pendingAttachment, ...pendingExtras] : undefined}
        onRemovePhoto={removePhoto}
        sending={isSending}
        onSend={(caption) => {
          setDraft(caption);
          setPreviewVisible(false);
          setSendAfterCaption(true);
        }}
        onCancel={() => {
          setPreviewVisible(false);
          setPendingAttachment(null);
          setPendingExtras([]);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  reactionPill: {
    alignSelf: 'flex-end',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  reactionPillText: { fontSize: 14 },
  bubbleMenu: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatVideo: { width: 220, aspectRatio: 1, borderRadius: 12, overflow: 'hidden' },
  pdfBubbleInner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  pdfLabel: { fontSize: 14, textDecorationLine: 'underline' },
  container: { flex: 1, backgroundColor: colors.chatBackground },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chatBackground },
  list: { flex: 1, paddingHorizontal: 16, backgroundColor: colors.chatBackground },
  placeholder: { color: colors.placeholder, textAlign: 'center', marginTop: 40 },
  error: { color: colors.danger, textAlign: 'center', marginTop: 8, marginBottom: 8 },
  bubbleRow: { flexDirection: 'row', marginVertical: 4 },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubbleRowTheirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '78%', borderRadius: 16, padding: 10 },
  bubbleMine: { backgroundColor: colors.bubbleSent, borderBottomRightRadius: 4 },
  bubbleTheirs: {
    backgroundColor: colors.bubbleReceived,
    borderBottomLeftRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  textMine: { color: colors.bubbleSentText, fontSize: 15 },
  textTheirs: { color: colors.textPrimary, fontSize: 15 },
  imageAttachment: { width: 160, maxHeight: 220, borderRadius: 10, marginBottom: 4 },
  voiceBubbleInner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, minWidth: 180 },
  voicePlayButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.voiceAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceProgressTrack: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.15)',
    overflow: 'hidden',
  },
  voiceProgressFill: { height: '100%', backgroundColor: colors.voiceAccentDark },
  voiceDuration: { fontSize: 12 },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.card,
  },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  attachButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.voiceAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: { backgroundColor: colors.border },
  attachmentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
  attachmentThumb: { width: 40, height: 40, borderRadius: 6 },
  attachmentPreviewLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  attachmentPreviewLabel: { fontSize: 13, color: colors.textSecondary },
  recordingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  recordingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  recordingText: { flex: 1, fontSize: 14, color: colors.textSecondary },
  recordingCancel: { paddingHorizontal: 12, paddingVertical: 8 },
  recordingCancelText: { color: colors.textSecondary, fontWeight: '600' },
  recordingStop: {
    backgroundColor: colors.danger,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  recordingStopText: { color: colors.white, fontWeight: '600' },
  modalOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  attachMenu: { backgroundColor: colors.card, marginHorizontal: 16, borderRadius: 16, overflow: 'hidden' },
  attachMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surface,
  },
  attachMenuLabel: { fontSize: 15, fontWeight: '500', color: colors.textPrimary },
});
