import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon as Ionicons } from '../ui/Icon';
import InlineError from '../components/InlineError';
import { friendlyError } from '../utils/friendlyError';
import { useAuth } from '../context/AuthContext';
import { searchUsers, UserHit } from '../api/admin';
import type { AdminStackParamList } from '../navigation/AdminStack';
import { colors } from '../theme';

type Nav = NativeStackNavigationProp<AdminStackParamList, 'AdminNewChat'>;

export default function AdminNewChatScreen() {
  const { token } = useAuth();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const q = query.trim().replace(/^@/, '');

  useEffect(() => {
    if (!q || !token) {
      setResults([]);
      setError(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await searchUsers(token, q);
        if (!cancelled) {
          setResults(data);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(friendlyError(e, 'Could not search fans.'));
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, token]);

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        <Ionicons name="search" size={20} color={colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Type a username"
          placeholderTextColor={colors.placeholder}
          value={query}
          onChangeText={setQuery}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searching ? <ActivityIndicator size="small" color={colors.accent} /> : null}
      </View>
      {error ? <InlineError message={error} style={{ marginHorizontal: 16 }} /> : null}
      <FlatList
        data={results}
        keyExtractor={(item) => item.user_id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.hint}>
            {!q ? 'Type a username to find a fan.' : searching || error ? '' : 'No fan found with that username.'}
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() =>
              navigation.replace('AdminChat', {
                userId: item.user_id,
                username: item.username,
                avatarUrl: item.avatar_url ?? null,
              })
            }
          >
            {item.avatar_url ? (
              <Image source={{ uri: item.avatar_url }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarInitial}>{item.username.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <Text style={styles.username}>{item.username}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    margin: 16,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.textPrimary, paddingVertical: 12 },
  hint: { color: colors.placeholder, textAlign: 'center', marginTop: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarInitial: { color: colors.white, fontWeight: '700' },
  avatarImage: { width: 44, height: 44, borderRadius: 22, marginRight: 12, backgroundColor: colors.card },
  username: { fontWeight: '600', fontSize: 15, color: colors.textPrimary },
});
