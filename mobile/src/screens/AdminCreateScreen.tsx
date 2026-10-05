import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { createPost, createStatus } from '../api/admin';
import { colors } from '../theme';

type Target = 'post' | 'status';

export default function AdminCreateScreen() {
  const { token } = useAuth();
  const [target, setTarget] = useState<Target>('post');
  const [caption, setCaption] = useState('');
  const [image, setImage] = useState<{ uri: string; name: string; mimeType: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setImage({
        uri: asset.uri,
        name: asset.fileName || `photo-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    }
  };

  const submit = async () => {
    if (!token) return;
    if (!image) {
      setError('An image is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const trimmedCaption = caption.trim() || null;
      if (target === 'post') {
        await createPost(token, trimmedCaption, image);
      } else {
        await createStatus(token, trimmedCaption, image);
      }
      setCaption('');
      setImage(null);
      Alert.alert('Success', target === 'post' ? 'Post published.' : 'Status published.');
    } catch (e: any) {
      setError(e.message ?? 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleButton, target === 'post' && styles.toggleButtonActive]}
            onPress={() => setTarget('post')}
          >
            <Text style={[styles.toggleText, target === 'post' && styles.toggleTextActive]}>Post</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleButton, target === 'status' && styles.toggleButtonActive]}
            onPress={() => setTarget('status')}
          >
            <Text style={[styles.toggleText, target === 'status' && styles.toggleTextActive]}>
              Status (24h)
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
          {image ? (
            <Image source={{ uri: image.uri }} style={styles.imagePreview} />
          ) : (
            <Text style={styles.imagePickerText}>Tap to choose an image</Text>
          )}
        </TouchableOpacity>

        <TextInput
          style={styles.captionInput}
          placeholder="Write a caption (optional)"
          placeholderTextColor={colors.placeholder}
          value={caption}
          onChangeText={setCaption}
          multiline
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity style={styles.submitButton} onPress={submit} disabled={submitting}>
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.submitText}>
              {target === 'post' ? 'Publish Post' : 'Publish Status'}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.surface },
  container: { padding: 24, backgroundColor: colors.surface, flexGrow: 1 },
  toggleRow: { flexDirection: 'row', marginBottom: 20, gap: 8 },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  toggleButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  toggleText: { fontWeight: '600', color: colors.textPrimary },
  toggleTextActive: { color: colors.white },
  imagePicker: {
    height: 220,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    overflow: 'hidden',
  },
  imagePickerText: { color: colors.textSecondary },
  imagePreview: { width: '100%', height: '100%' },
  captionInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    minHeight: 60,
    marginBottom: 16,
    textAlignVertical: 'top',
    backgroundColor: colors.card,
    color: colors.textPrimary,
  },
  error: { color: colors.danger, marginBottom: 12 },
  submitButton: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitText: { color: colors.white, fontWeight: '700', fontSize: 15 },
});
