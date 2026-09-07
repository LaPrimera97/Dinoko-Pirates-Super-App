import { ScrollView, View, Text, StyleSheet } from 'react-native';

const groundName = 'Dinoko Pirates Sports Hub';
const groundAddress = 'Atok, Ga Selepe, Boselakgaka Section, 0749';
const contactPhone = '071 446 9504';
const contactEmail = 'briankagisokingsley@gmail.com';

const upcomingEvents: { title: string; date: string; location: string }[] = [
  {
    title: 'Zebra Fest - Top 32 Soccer Tournament',
    date: '24 - 31 December',
    location: 'Dinoko Pirates Sports Hub',
  },
];

export default function ServicesScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.sectionTitle}>Upcoming Events</Text>
      {upcomingEvents.length === 0 ? (
        <Text style={styles.emptyText}>No upcoming events yet.</Text>
      ) : (
        upcomingEvents.map((event, index) => (
          <View key={index} style={styles.eventCard}>
            <Text style={styles.eventTitle}>{event.title}</Text>
            <Text style={styles.eventMeta}>{event.date}</Text>
            <Text style={styles.eventMeta}>{event.location}</Text>
          </View>
        ))
      )}

      <Text style={styles.sectionTitle}>Home Ground</Text>
      <Text style={styles.infoText}>{groundName}</Text>
      <Text style={styles.infoText}>{groundAddress}</Text>

      <Text style={styles.sectionTitle}>Contact</Text>
      <Text style={styles.infoText}>{contactPhone || 'Not set'}</Text>
      <Text style={styles.infoText}>{contactEmail || 'Not set'}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 24, marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#999' },
  eventCard: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  eventTitle: { fontSize: 15, fontWeight: '600' },
  eventMeta: { fontSize: 13, color: '#666', marginTop: 2 },
  infoText: { fontSize: 14, color: '#333', marginBottom: 4 },
});
