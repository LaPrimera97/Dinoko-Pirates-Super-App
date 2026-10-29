import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import InlineError from '../components/InlineError';
import { useAuth } from '../context/AuthContext';
import { draftEvent, confirmEventDraft, EventDraft } from '../api/agent';
import { formatEventDates } from '../utils/eventDates';
import { showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { colors } from '../theme';

export default function AdminAssistantScreen() {
  const { token } = useAuth();
  const [request, setRequest] = useState('');
  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDraft = async () => {
    if (!token || isDrafting || request.trim().length < 3) return;
    setIsDrafting(true);
    setError(null);
    try {
      const result = await draftEvent(token, request.trim());
      setDraft(result);
      setAnnouncement(result.announcement);
    } catch (e: any) {
      setError(e.message ?? 'Could not draft the event.');
    } finally {
      setIsDrafting(false);
    }
  };

  const handleConfirm = async () => {
    if (!token || !draft || isConfirming || !announcement.trim()) return;
    setIsConfirming(true);
    setError(null);
    try {
      await confirmEventDraft(token, { event: draft.event, announcement: announcement.trim() });
      showToast('success', 'Event published and fans notified.');
      setDraft(null);
      setRequest('');
      setAnnouncement('');
    } catch (e) {
      setError(friendlyError(e, 'Could not publish the event.'));
    } finally {
      setIsConfirming(false);
    }
  };

  const editRequest = () => {
    setDraft(null);
    setAnnouncement('');
    setError(null);
  };

  const cancelAll = () => {
    editRequest();
    setRequest('');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!draft ? (
          <>
            <Text style={styles.heading}>Describe the event</Text>
            <Text style={styles.hint}>
              Nothing is published until you review the draft and tap Confirm.
            </Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={request}
              onChangeText={setRequest}
              placeholder="Home game vs Mamelodi on Saturday 3pm at the Sports Hub"
              placeholderTextColor={colors.placeholder}
              maxLength={500}
              multiline
              accessibilityLabel="Assistant request input"
            />
            {error ? <InlineError message={error} /> : null}
            <TouchableOpacity
              style={[styles.primaryButton, (isDrafting || request.trim().length < 3) && styles.disabled]}
              onPress={handleDraft}
              disabled={isDrafting || request.trim().length < 3}
              accessibilityLabel="Draft event"
            >
              {isDrafting ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.primaryText}>Draft event</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.heading}>Review the draft</Text>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{draft.event.title}</Text>
              <Text style={styles.cardMeta}>
                {formatEventDates(draft.event.starts_on, draft.event.ends_on)}
              </Text>
              {draft.event.location ? <Text style={styles.cardMeta}>{draft.event.location}</Text> : null}
              {draft.event.description ? (
                <Text style={styles.cardBody}>{draft.event.description}</Text>
              ) : null}
            </View>

            <Text style={styles.label}>Notification fans will receive</Text>
            <TextInput
              style={styles.input}
              value={announcement}
              onChangeText={setAnnouncement}
              maxLength={150}
              multiline
              accessibilityLabel="Notification text"
            />

            {error ? <InlineError message={error} /> : null}

            <TouchableOpacity
              style={[styles.primaryButton, (isConfirming || !announcement.trim()) && styles.disabled]}
              onPress={handleConfirm}
              disabled={isConfirming || !announcement.trim()}
              accessibilityLabel="Confirm and notify fans"
            >
              {isConfirming ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.primaryText}>Confirm and notify fans</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={editRequest}>
              <Text style={styles.secondaryText}>Edit request</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={cancelAll}>
              <Text style={styles.secondaryText}>Cancel</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 48 },
  heading: { color: colors.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: 8 },
  hint: { color: colors.textSecondary, fontSize: 13, marginBottom: 16 },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginTop: 16, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    color: colors.textPrimary,
    marginBottom: 16,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  primaryButton: { backgroundColor: colors.accent, borderRadius: 8, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.6 },
  secondaryButton: { alignItems: 'center', paddingVertical: 14 },
  secondaryText: { color: colors.textSecondary, fontWeight: '600' },
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 14 },
  cardTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  cardMeta: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  cardBody: { color: colors.textPrimary, fontSize: 14, marginTop: 10 },
});
