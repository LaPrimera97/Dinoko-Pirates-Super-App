import InlineError from '../components/InlineError';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import LoadingView from '../components/LoadingView';
import { useCallback, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import {
  getEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  uploadEventPoster,
  removeEventPoster,
  EventItem,
  EventPosterFile,
} from '../api/events';
import DateField from '../components/DateField';
import { formatEventDates, toIso } from '../utils/eventDates';
import { colors } from '../theme';

export default function AdminEventsScreen() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EventItem | 'new' | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startsOn, setStartsOn] = useState<string | null>(null);
  const [endsOn, setEndsOn] = useState<string | null>(null);
  const [currentPosterUrl, setCurrentPosterUrl] = useState<string | null>(null);
  const [pendingPoster, setPendingPoster] = useState<EventPosterFile | null>(null);
  const [removePoster, setRemovePoster] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setEvents(await getEvents(true));
      setError(null);
    } catch (e: any) {
      setError(e.message ?? 'Could not load events.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openForm = (target: EventItem | 'new') => {
    setError(null);
    setPendingPoster(null);
    setRemovePoster(false);
    if (target === 'new') {
      setTitle('');
      setDescription('');
      setLocation('');
      setStartsOn(null);
      setEndsOn(null);
      setCurrentPosterUrl(null);
    } else {
      setTitle(target.title);
      setDescription(target.description ?? '');
      setLocation(target.location ?? '');
      setStartsOn(target.starts_on);
      setEndsOn(target.ends_on);
      setCurrentPosterUrl(target.poster_url ?? null);
    }
    setEditing(target);
  };

  const pickPoster = async () => {
    if (isSaving) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showToast('error', 'Photo library access is needed to choose a poster.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 5],
        quality: 0.85,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      setPendingPoster({
        uri: asset.uri,
        name: asset.fileName || `poster-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
      setRemovePoster(false);
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not open your photos.'));
    }
  };

  const clearPoster = () => {
    setPendingPoster(null);
    if (currentPosterUrl) setRemovePoster(true);
  };

  const handleSave = async () => {
    const target = editing;
    if (!token || !target || isSaving) return;
    if (!title.trim()) {
      setError('Please enter a title.');
      return;
    }
    if (!startsOn) {
      setError('Please choose a start date.');
      return;
    }
    if (endsOn && endsOn < startsOn) {
      setError('The end date cannot be before the start date.');
      return;
    }
    setIsSaving(true);
    setError(null);
    const input = {
      title: title.trim(),
      description: description.trim() || null,
      location: location.trim() || null,
      starts_on: startsOn,
      ends_on: endsOn,
    };
    try {
      const saved =
        target === 'new' ? await createEvent(token, input) : await updateEvent(token, target.id, input);

      let posterError: string | null = null;
      if (target !== 'new' && removePoster && !pendingPoster) {
        try {
          await removeEventPoster(token, saved.id);
        } catch (err) {
          posterError = friendlyError(err, 'Could not remove the poster.');
        }
      }
      if (pendingPoster) {
        try {
          await uploadEventPoster(token, saved.id, pendingPoster);
        } catch (err) {
          posterError = friendlyError(err, 'Could not upload the poster.');
        }
      }

      setEditing(null);
      await load();
      if (posterError) {
        showToast('error', `Event saved, but the poster failed: ${posterError}`);
      }
    } catch (e: any) {
      setError(e.message ?? 'Could not save the event.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !editing || editing === 'new') return;
    const target = editing;
    const ok = await confirmAction({
      title: 'Delete this event?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteEvent(token, target.id);
      setEditing(null);
      await load();
      showToast('success', 'Event deleted.');
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not delete the event.'));
    }
  };

  if (isLoading) return <LoadingView />;

  if (editing) {
    const previewUri = pendingPoster?.uri ?? (removePoster ? null : currentPosterUrl);
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={90}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>{editing === 'new' ? 'New event' : 'Edit event'}</Text>

          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Event title"
            placeholderTextColor={colors.placeholder}
            maxLength={120}
          />

          <DateField label="Starts" value={startsOn} onChange={setStartsOn} />
          <DateField label="Ends (optional)" value={endsOn} onChange={setEndsOn} optional />

          <Text style={styles.label}>Location</Text>
          <TextInput
            style={styles.input}
            value={location}
            onChangeText={setLocation}
            placeholder="Where is it happening?"
            placeholderTextColor={colors.placeholder}
            maxLength={120}
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={description}
            onChangeText={setDescription}
            placeholder="Anything fans should know"
            placeholderTextColor={colors.placeholder}
            maxLength={1000}
            multiline
          />

          <Text style={styles.label}>Poster (optional)</Text>
          {previewUri ? <Image source={{ uri: previewUri }} style={styles.posterPreview} resizeMode="cover" /> : null}
          <View style={styles.posterRow}>
            <TouchableOpacity style={styles.posterButton} onPress={pickPoster} disabled={isSaving}>
              <Text style={styles.posterButtonText}>{previewUri ? 'Change poster' : 'Choose poster'}</Text>
            </TouchableOpacity>
            {previewUri ? (
              <TouchableOpacity style={styles.posterButton} onPress={clearPoster} disabled={isSaving}>
                <Text style={[styles.posterButtonText, { color: colors.danger }]}>Remove poster</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {error ? <InlineError message={error} /> : null}

          <TouchableOpacity
            style={[styles.primaryButton, isSaving && styles.disabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Save</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => setEditing(null)}>
            <Text style={styles.secondaryText}>Cancel</Text>
          </TouchableOpacity>
          {editing !== 'new' ? (
            <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
              <Text style={styles.deleteText}>Delete event</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  const todayIso = toIso(new Date());
  const isPast = (event: EventItem) => (event.ends_on ?? event.starts_on) < todayIso;
  const upcoming = events
    .filter((event) => !isPast(event))
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  const past = events
    .filter(isPast)
    .sort((a, b) => b.starts_on.localeCompare(a.starts_on));

  const renderCard = (event: EventItem, dimmed: boolean) => (
    <TouchableOpacity
      key={event.id}
      style={[styles.card, styles.cardRow, dimmed && styles.cardDimmed]}
      onPress={() => openForm(event)}
    >
      {event.poster_url ? <Image source={{ uri: event.poster_url }} style={styles.cardThumb} resizeMode="cover" /> : null}
      <View style={styles.cardText}>
        <Text style={styles.cardTitle}>{event.title}</Text>
        <Text style={styles.cardMeta}>{formatEventDates(event.starts_on, event.ends_on)}</Text>
        {event.location ? <Text style={styles.cardMeta}>{event.location}</Text> : null}
      </View>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.primaryButton} onPress={() => openForm('new')}>
        <Text style={styles.primaryText}>Add event</Text>
      </TouchableOpacity>

      {error ? <InlineError message={error} /> : null}

      <Text style={styles.sectionTitle}>Upcoming</Text>
      {upcoming.length === 0 ? <Text style={styles.empty}>No upcoming events.</Text> : upcoming.map((event) => renderCard(event, false))}

      {past.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Past</Text>
          {past.map((event) => renderCard(event, true))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 48 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  heading: { color: colors.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: 20 },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    color: colors.textPrimary,
    marginBottom: 16,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  posterPreview: {
    width: '100%',
    maxWidth: 260,
    aspectRatio: 4 / 5,
    borderRadius: 8,
    backgroundColor: colors.card,
    marginBottom: 12,
  },
  posterRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  posterButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  posterButtonText: { color: colors.textPrimary, fontWeight: '600', fontSize: 14 },
  error: { color: colors.danger, marginBottom: 12, marginTop: 4 },
  primaryButton: { backgroundColor: colors.accent, borderRadius: 8, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.6 },
  secondaryButton: { alignItems: 'center', paddingVertical: 14 },
  secondaryText: { color: colors.textSecondary, fontWeight: '600' },
  deleteButton: { alignItems: 'center', paddingVertical: 12 },
  deleteText: { color: colors.danger, fontWeight: '600' },
  sectionTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: 24, marginBottom: 8 },
  empty: { color: colors.textSecondary },
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 14, marginBottom: 8 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardThumb: { width: 48, height: 60, borderRadius: 6, backgroundColor: colors.border },
  cardText: { flex: 1 },
  cardDimmed: { opacity: 0.6 },
  cardTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  cardMeta: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
});
