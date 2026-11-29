import { useEffect } from 'react';
import ErrorState from '../components/ErrorState';
import { showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import LoadingView from '../components/LoadingView';
import { useCallback, useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Icon as Ionicons } from '../ui/Icon';
import { useFocusEffect } from '@react-navigation/native';
import { getEvents, EventItem } from '../api/events';
import { useBrand } from '../context/BrandContext';
import { formatEventDates } from '../utils/eventDates';
import { colors } from '../theme';

export default function EventsScreen() {
  const { brand, refreshBrand } = useBrand();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<{ message: string } | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setEvents(await getEvents());
      setError(null);
    } catch (e) {
      setError({ message: friendlyError(e, "Couldn't load events.") });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      refreshBrand();
    }, [load, refreshBrand])
  );

  useEffect(() => {
    if (error && events.length > 0) showToast('error', error.message);
  }, [error]);

  const onRefresh = () => {
    setIsRefreshing(true);
    load();
    refreshBrand();
  };

  if (isLoading) return <LoadingView />;

  if (error && events.length === 0) {
    return (
      <ErrorState
        message={error.message}
        onRetry={() => {
          setIsLoading(true);
          load();
        }}
      />
    );
  }

  const groundName = brand?.ground_name ?? null;
  const groundAddress = brand?.ground_address ?? null;
  const phone = brand?.contact_phone ?? null;
  const email = brand?.contact_email ?? null;

  const openMaps = () => {
    const query = groundAddress ?? groundName ?? '';
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
  };

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.sectionTitle}>Upcoming Events</Text>
        {events.length === 0 ? (
          <Text style={styles.emptyText}>No upcoming events yet.</Text>
        ) : (
          events.map((event) => (
            <View key={event.id} style={styles.eventCard}>
              {event.poster_url ? (
                <Pressable
                  onPress={() => setViewerUrl(event.poster_url)}
                  accessibilityLabel={`View poster for ${event.title}`}
                >
                  <Image source={{ uri: event.poster_url }} style={styles.poster} resizeMode="cover" />
                </Pressable>
              ) : null}
              <View style={styles.eventBody}>
                <Text style={styles.eventTitle}>{event.title}</Text>
                <View style={styles.metaRow}>
                  <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                  <Text style={styles.eventMeta}>{formatEventDates(event.starts_on, event.ends_on)}</Text>
                </View>
                {event.location ? (
                  <View style={styles.metaRow}>
                    <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                    <Text style={styles.eventMeta}>{event.location}</Text>
                  </View>
                ) : null}
                {event.description ? <Text style={styles.eventDescription}>{event.description}</Text> : null}
              </View>
            </View>
          ))
        )}

        {groundName || groundAddress ? (
          <>
            <Text style={styles.sectionTitle}>Home Ground</Text>
            <TouchableOpacity style={styles.infoCard} onPress={openMaps}>
              {groundName ? <Text style={styles.infoTitle}>{groundName}</Text> : null}
              {groundAddress ? <Text style={styles.infoText}>{groundAddress}</Text> : null}
              <Text style={styles.linkText}>Open in Maps</Text>
            </TouchableOpacity>
          </>
        ) : null}

        {phone || email ? (
          <>
            <Text style={styles.sectionTitle}>Contact</Text>
            {phone ? (
              <TouchableOpacity
                style={styles.contactRow}
                onPress={() => Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`)}
              >
                <Ionicons name="call-outline" size={18} color={colors.accent} />
                <Text style={styles.contactText}>{phone}</Text>
              </TouchableOpacity>
            ) : null}
            {email ? (
              <TouchableOpacity style={styles.contactRow} onPress={() => Linking.openURL(`mailto:${email}`)}>
                <Ionicons name="mail-outline" size={18} color={colors.accent} />
                <Text style={styles.contactText}>{email}</Text>
              </TouchableOpacity>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <Modal
        visible={viewerUrl !== null}
        animationType="fade"
        onRequestClose={() => setViewerUrl(null)}
        statusBarTranslucent
      >
        <View style={styles.viewer}>
          {viewerUrl ? <Image source={{ uri: viewerUrl }} style={styles.viewerImage} resizeMode="contain" /> : null}
          <TouchableOpacity
            style={styles.viewerClose}
            onPress={() => setViewerUrl(null)}
            accessibilityLabel="Close poster"
          >
            <Ionicons name="close" size={30} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, backgroundColor: colors.surface, flexGrow: 1 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surface },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 24, marginBottom: 8, color: colors.textPrimary },
  emptyText: { fontSize: 14, color: colors.textSecondary },
  eventCard: { backgroundColor: colors.card, borderRadius: 8, marginBottom: 8, overflow: 'hidden' },
  poster: { width: '100%', aspectRatio: 4 / 5, backgroundColor: colors.border },
  eventBody: { padding: 14 },
  eventTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  eventMeta: { fontSize: 13, color: colors.textSecondary },
  eventDescription: { fontSize: 14, color: colors.textPrimary, marginTop: 8, lineHeight: 20 },
  infoCard: { backgroundColor: colors.card, borderRadius: 8, padding: 14 },
  infoTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, marginBottom: 4 },
  infoText: { fontSize: 14, color: colors.textPrimary, marginBottom: 4 },
  linkText: { fontSize: 13, color: colors.accent, marginTop: 4, fontWeight: '600' },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  contactText: { fontSize: 14, color: colors.textPrimary },
  viewer: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
  viewerImage: { width: '100%', height: '100%' },
  viewerClose: { position: 'absolute', top: 48, right: 20, padding: 8 },
});
