import InlineError from '../components/InlineError';
import { showToast } from '../ui/FeedbackProvider';
import LoadingView from '../components/LoadingView';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';
import { getBrand, updateBrand, BrandImage } from '../api/brand';
import { colors } from '../theme';

const NAME_MAX = 60;
const BIO_MAX = 500;

export default function AdminBrandScreen() {
  const { token } = useAuth();
  const { setBrand } = useBrand();
  const scrollRef = useRef<ScrollView>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [groundName, setGroundName] = useState('');
  const [groundAddress, setGroundAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [newImage, setNewImage] = useState<BrandImage | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const brand = await getBrand();
          if (!active) return;
          setName(brand.display_name ?? '');
          setBio(brand.bio ?? '');
          setGroundName(brand.ground_name ?? '');
          setGroundAddress(brand.ground_address ?? '');
          setContactPhone(brand.contact_phone ?? '');
          setContactEmail(brand.contact_email ?? '');
          setPhotoUrl(brand.photo_url);
          setNewImage(null);
          setError(null);
        } catch (e: any) {
          if (active) setError(e.message ?? 'Could not load the brand profile.');
        } finally {
          if (active) setIsLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library access is needed to choose a brand photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setNewImage({
        uri: asset.uri,
        name: asset.fileName || `brand-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    }
  };

  const handleSave = async () => {
    if (!token || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const brand = await updateBrand(token, {
        displayName: name,
        bio,
        groundName,
        groundAddress,
        contactPhone,
        contactEmail,
        image: newImage,
      });
      setPhotoUrl(brand.photo_url);
      setNewImage(null);
      setBrand(brand);
      showToast('success', 'Brand profile saved.');
    } catch (e: any) {
      setError(e.message ?? 'Could not save the brand profile.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <LoadingView />;

  const previewUri = newImage?.uri ?? photoUrl;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity style={styles.avatarWrap} onPress={pickImage}>
          {previewUri ? (
            <Image source={{ uri: previewUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Ionicons name="person" size={56} color={colors.white} />
            </View>
          )}
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={16} color={colors.white} />
          </View>
        </TouchableOpacity>
        <Text style={styles.hint}>Tap the photo to change it</Text>

        <Text style={styles.label}>Name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Brand name"
          placeholderTextColor={colors.placeholder}
          maxLength={NAME_MAX}
        />

        <Text style={styles.label}>Bio</Text>
        <TextInput
          style={[styles.input, styles.bioInput]}
          value={bio}
          onChangeText={setBio}
          placeholder="Tell fans who you are"
          placeholderTextColor={colors.placeholder}
          maxLength={BIO_MAX}
          multiline
        />
        <Text style={styles.counter}>
          {bio.length}/{BIO_MAX}
        </Text>

        <Text style={styles.sectionTitle}>Events page</Text>
        <Text style={styles.sectionHint}>Shown to fans on the Events screen. Leave a field empty to hide it.</Text>

        <Text style={styles.label}>Home ground name</Text>
        <TextInput
          style={styles.input}
          value={groundName}
          onChangeText={setGroundName}
          placeholder="e.g. Sports Hub"
          placeholderTextColor={colors.placeholder}
          maxLength={120}
        />

        <Text style={styles.label}>Home ground address</Text>
        <TextInput
          style={styles.input}
          value={groundAddress}
          onChangeText={setGroundAddress}
          placeholder="Street, area, postal code"
          placeholderTextColor={colors.placeholder}
          maxLength={250}
        />

        <Text style={styles.label}>Contact phone</Text>
        <TextInput
          style={styles.input}
          value={contactPhone}
          onChangeText={setContactPhone}
          placeholder="Phone number"
          placeholderTextColor={colors.placeholder}
          keyboardType="phone-pad"
          maxLength={40}
        />

        <Text style={styles.label}>Contact email</Text>
        <TextInput
          style={styles.input}
          value={contactEmail}
          onChangeText={setContactEmail}
          placeholder="Email address"
          placeholderTextColor={colors.placeholder}
          keyboardType="email-address"
          autoCapitalize="none"
          maxLength={120}
        />

        {error ? <InlineError message={error} /> : null}

        <TouchableOpacity
          style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={isSaving}
        >
          {isSaving ? <ActivityIndicator color={colors.white} /> : <Text style={styles.saveText}>Save</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 48 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  avatarWrap: { alignSelf: 'center', marginTop: 8 },
  avatar: { width: 120, height: 120, borderRadius: 60 },
  avatarPlaceholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  hint: { textAlign: 'center', color: colors.textSecondary, fontSize: 13, marginTop: 10, marginBottom: 24 },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    color: colors.textPrimary,
    marginBottom: 16,
  },
  bioInput: { minHeight: 110, textAlignVertical: 'top', marginBottom: 4 },
  counter: { alignSelf: 'flex-end', color: colors.textSecondary, fontSize: 12, marginBottom: 16 },
  sectionTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: 12 },
  sectionHint: { color: colors.textSecondary, fontSize: 13, marginTop: 4, marginBottom: 16 },
  error: { color: colors.danger, marginBottom: 12 },
  saveButton: { backgroundColor: colors.accent, borderRadius: 8, paddingVertical: 14, alignItems: 'center' },
  saveButtonDisabled: { opacity: 0.6 },
  saveText: { color: colors.white, fontWeight: '700', fontSize: 16 },
});
