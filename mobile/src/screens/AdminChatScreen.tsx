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
} from 'react-native';
import { useFocusEffect, useRoute, RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { getThread, sendMessage, Message } from '../api/messages';
import type { AdminMessagesStackParamList } from '../navigation/AdminMessagesStack';

type Route = RouteProp<AdminMessagesStackParamList, 'AdminChat'>;

export default function AdminChatScreen() {
  const { params } = useRoute<Route>();
  const insets = useSafeAreaInsets();
  const { userId } = params;
  const { token } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [pendingImage, setPendingImage] = useState<{ uri: string; name: string; mimeType: string } | null>(
    null
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    const data = await getThread(token, userId);
    setMessages(data.items);
  }, [token, userId]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        setLoading(true);
        await load();
        setLoading(false);
      })();
    }, [load])
  );

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library access is needed to attach an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPendingImage({
        uri: asset.uri,
        name: asset.fileName || `photo-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    }
  };

  const send = async () => {
    if (!token) return;
    if (!text.trim() && !pendingImage) return;
    setSending(true);
    setError(null);
    try {
      await sendMessage(token, text.trim() || null, pendingImage ?? undefined, userId);
      setText('');
      setPendingImage(null);
      await load();
    } catch (e: any) {
      setError(e.message ?? 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={80}
    >
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const isMine = item.sender === 'admin';
          return (
            <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
              {item.media_type === 'image' && item.media_url ? (
                <Image source={{ uri: item.media_url }} style={styles.messageImage} />
              ) : null}
              {item.content ? (
                <Text style={isMine ? styles.textMine : styles.textTheirs}>{item.content}</Text>
              ) : null}
            </View>
          );
        }}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {pendingImage ? (
        <View style={styles.pendingRow}>
          <Image source={{ uri: pendingImage.uri }} style={styles.pendingThumb} />
          <TouchableOpacity onPress={() => setPendingImage(null)}>
            <Text style={styles.removePending}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={[styles.inputRow, { paddingBottom: insets.bottom || 8 }]}>
        <TouchableOpacity style={styles.attachButton} onPress={pickImage}>
          <Text style={styles.attachIcon}>📎</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Reply as Dinoko Pirates..."
          multiline
        />
        <TouchableOpacity style={styles.sendButton} onPress={send} disabled={sending}>
          {sending ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.sendText}>Send</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 12 },
  bubble: { maxWidth: '78%', borderRadius: 12, padding: 10, marginBottom: 8 },
  bubbleMine: { backgroundColor: '#000', alignSelf: 'flex-end' },
  bubbleTheirs: { backgroundColor: '#eee', alignSelf: 'flex-start' },
  textMine: { color: '#fff' },
  textTheirs: { color: '#000' },
  messageImage: { width: 180, height: 180, borderRadius: 8, marginBottom: 6 },
  error: { color: '#c0392b', textAlign: 'center', marginBottom: 4 },
  pendingRow: { flexDirection: 'row', alignItems: 'center', padding: 8, gap: 8 },
  pendingThumb: { width: 44, height: 44, borderRadius: 6 },
  removePending: { color: '#c0392b' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#eee',
    gap: 8,
  },
  attachButton: { padding: 8 },
  attachIcon: { fontSize: 20 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: '#000',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  sendText: { color: '#fff', fontWeight: '700' },
});
