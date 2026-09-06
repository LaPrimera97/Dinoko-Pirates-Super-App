import { useCallback, useState } from 'react';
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
  Modal,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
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
import { getMyThread, sendMessage, Message, Attachment } from '../api/messages';
import { ApiError } from '../api/client';

function VoiceBubble({ uri, isMine }: { uri: string; isMine: boolean }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const togglePlay = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    // expo-audio doesn't auto-reset position on finish (unlike expo-av) --
    // if we're at the end, seek back to the start before replaying.
    if (status.duration > 0 && status.currentTime >= status.duration) {
      player.seekTo(0);
    }
    player.play();
  };

  return (
    <TouchableOpacity style={styles.voiceBubbleInner} onPress={togglePlay}>
      <Text style={styles.voiceIcon}>{status.playing ? '⏸' : '▶️'}</Text>
      <Text style={[styles.voiceLabel, isMine ? styles.textMine : styles.textTheirs]}>
        Voice message
      </Text>
    </TouchableOpacity>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isMine = message.sender === 'user';

  return (
    <View style={[styles.bubbleRow, isMine ? styles.bubbleRowMine : styles.bubbleRowTheirs]}>
      <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
        {message.media_type === 'image' && message.media_url && (
          <Image source={{ uri: message.media_url }} style={styles.imageAttachment} />
        )}
        {message.media_type === 'voice' && message.media_url && (
          <VoiceBubble uri={message.media_url} isMine={isMine} />
        )}
        {message.media_type === 'pdf' && message.media_url && (
          <TouchableOpacity
            style={styles.pdfBubbleInner}
            onPress={() => Linking.openURL(message.media_url!)}
          >
            <Text style={styles.pdfIcon}>📄</Text>
            <Text style={[styles.pdfLabel, isMine && styles.textMine]}>Open PDF</Text>
          </TouchableOpacity>
        )}
        {message.content && (
          <Text style={isMine ? styles.textMine : styles.textTheirs}>{message.content}</Text>
        )}
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<Attachment | null>(null);
  const [attachMenuVisible, setAttachMenuVisible] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const load = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getMyThread(token);
      setMessages(data.items);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load messages.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleSend = async () => {
    if (!token || isSending) return;
    if (!draft.trim() && !pendingAttachment) return;
    setIsSending(true);
    try {
      await sendMessage(token, draft.trim() || null, pendingAttachment ?? undefined);
      setDraft('');
      setPendingAttachment(null);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not send your message.');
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
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPendingAttachment({
        uri: asset.uri,
        name: asset.fileName || `photo-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    }
  };

  const pickPdf = async () => {
    setAttachMenuVisible(false);
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const info = await FileSystem.getInfoAsync(asset.uri);
      setError(`Debug info: exists=${info.exists} size=${(info as any).size} uri=${asset.uri}`);
      return;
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
  };

  const stopRecording = async () => {
    await recorder.stop();
    const uri = recorder.uri;
    if (uri) {
      setPendingAttachment({
        uri,
        name: `voice-${Date.now()}.m4a`,
        mimeType: 'audio/mp4',
      });
    }
  };

  const cancelRecording = async () => {
    await recorder.stop();
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          style={styles.list}
          data={messages}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <Text style={styles.placeholder}>Say hello to Dinoko Pirates!</Text>
          }
          ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : null}
          renderItem={({ item }) => <MessageBubble message={item} />}
        />
      )}

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {pendingAttachment && (
          <View style={styles.attachmentPreview}>
            {pendingAttachment.mimeType.startsWith('image/') ? (
              <Image source={{ uri: pendingAttachment.uri }} style={styles.attachmentThumb} />
            ) : (
              <Text style={styles.attachmentPreviewLabel}>
                {pendingAttachment.mimeType === 'application/pdf' ? '📄 ' : '🎤 '}
                {pendingAttachment.name}
              </Text>
            )}
            <TouchableOpacity onPress={() => setPendingAttachment(null)}>
              <Text style={styles.attachmentRemove}>✕</Text>
            </TouchableOpacity>
          </View>
        )}

        {recorderState.isRecording ? (
          <View style={styles.recordingRow}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>
              Recording... {Math.round(recorderState.durationMillis / 1000)}s
            </Text>
            <TouchableOpacity onPress={cancelRecording} style={styles.recordingCancel}>
              <Text style={styles.recordingCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={stopRecording} style={styles.recordingStop}>
              <Text style={styles.recordingStopText}>Stop</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.composerRow}>
            <TouchableOpacity
              style={styles.attachButton}
              onPress={() => setAttachMenuVisible(true)}
            >
              <Text style={styles.attachButtonText}>+</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.input}
              placeholder="Message..."
              placeholderTextColor="#888"
              value={draft}
              onChangeText={setDraft}
              multiline
            />
            <TouchableOpacity
              style={styles.sendButton}
              onPress={handleSend}
              disabled={isSending || (!draft.trim() && !pendingAttachment)}
            >
              <Text style={styles.sendButtonText}>{isSending ? '...' : 'Send'}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Modal
        visible={attachMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAttachMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setAttachMenuVisible(false)}
        >
          <View style={[styles.attachMenu, { marginBottom: insets.bottom + 80 }]}>
            <TouchableOpacity style={styles.attachMenuItem} onPress={pickImage}>
              <Text style={styles.attachMenuIcon}>🖼️</Text>
              <Text style={styles.attachMenuLabel}>Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.attachMenuItem} onPress={startRecording}>
              <Text style={styles.attachMenuIcon}>🎤</Text>
              <Text style={styles.attachMenuLabel}>Voice note</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.attachMenuItem} onPress={pickPdf}>
              <Text style={styles.attachMenuIcon}>📄</Text>
              <Text style={styles.attachMenuLabel}>PDF</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { flex: 1, paddingHorizontal: 16 },
  placeholder: { color: '#888', textAlign: 'center', marginTop: 40 },
  error: { color: '#c0392b', textAlign: 'center', marginTop: 8, marginBottom: 8 },
  bubbleRow: { flexDirection: 'row', marginVertical: 4 },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubbleRowTheirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '78%', borderRadius: 16, padding: 10 },
  bubbleMine: { backgroundColor: '#111', borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#f0f0f0', borderBottomLeftRadius: 4 },
  textMine: { color: '#fff', fontSize: 15 },
  textTheirs: { color: '#111', fontSize: 15 },
  imageAttachment: { width: 200, height: 200, borderRadius: 10, marginBottom: 4 },
  voiceBubbleInner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  voiceIcon: { fontSize: 20 },
  voiceLabel: { fontSize: 14 },
  pdfBubbleInner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  pdfIcon: { fontSize: 20 },
  pdfLabel: { fontSize: 14, color: '#111', textDecorationLine: 'underline' },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#ddd',
    paddingTop: 10,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
  },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  attachButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachButtonText: { fontSize: 20, color: '#333', fontWeight: '600', marginTop: -2 },
  input: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: '#000',
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: '#111',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  sendButtonText: { color: '#fff', fontWeight: '600' },
  attachmentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#eee',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
  attachmentThumb: { width: 40, height: 40, borderRadius: 6 },
  attachmentPreviewLabel: { fontSize: 13, color: '#333', flex: 1 },
  attachmentRemove: { fontSize: 16, color: '#666', paddingHorizontal: 8 },
  recordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  recordingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#c0392b' },
  recordingText: { flex: 1, fontSize: 14, color: '#333' },
  recordingCancel: { paddingHorizontal: 12, paddingVertical: 8 },
  recordingCancelText: { color: '#666', fontWeight: '600' },
  recordingStop: {
    backgroundColor: '#c0392b',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  recordingStopText: { color: '#fff', fontWeight: '600' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  attachMenu: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  attachMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
  attachMenuIcon: { fontSize: 20 },
  attachMenuLabel: { fontSize: 15, fontWeight: '500' },
});
