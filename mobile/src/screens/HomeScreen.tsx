import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useNavigation, DrawerActions } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../navigation/HomeStack';

type HomeNavProp = NativeStackNavigationProp<HomeStackParamList, 'HomeFeed'>;

const FILTERS = ['All', 'Recent', 'Top'] as const;

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavProp>();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.dispatch(DrawerActions.openDrawer())}>
          <Text style={styles.hamburger}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dinoko Pirates</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((filter) => (
          <TouchableOpacity key={filter} style={styles.filterPill}>
            <Text style={styles.filterText}>{filter}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.feed}>
        <Text style={styles.placeholder}>Feed goes here</Text>
      </ScrollView>

      <TouchableOpacity
        style={styles.chatPill}
        onPress={() => navigation.navigate('Chat')}
      >
        <Text style={styles.chatPillText}>What's Happening?</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  hamburger: { fontSize: 24 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  filterRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 8 },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#eee',
  },
  filterText: { fontWeight: '500' },
  feed: { flex: 1, padding: 16 },
  placeholder: { color: '#888', textAlign: 'center', marginTop: 40 },
  chatPill: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: '#111',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 30,
  },
  chatPillText: { color: '#fff', fontWeight: '600' },
});
