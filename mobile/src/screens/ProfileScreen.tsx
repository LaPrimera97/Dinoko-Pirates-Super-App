import InlineError from '../components/InlineError';
import LoadingView from '../components/LoadingView';
import { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, RefreshControl, ScrollView } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { getMyProfile, UserProfile } from '../api/users';
import { colors } from '../theme';

export default function ProfileScreen() {
  const { token } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setError(null);
      const data = await getMyProfile(token);
      setProfile(data);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load profile');
    }
  }, [token]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await load();
      setLoading(false);
    })();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) return <LoadingView />;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.avatarCircle}>
        <Text style={styles.avatarInitial}>
          {profile?.username?.charAt(0).toUpperCase() ?? '?'}
        </Text>
      </View>
      {error ? (
        <InlineError message={error} style={{ marginHorizontal: 24 }} />
      ) : (
        <>
          <Text style={styles.username}>{profile?.username}</Text>
          <Text style={styles.email}>{profile?.email}</Text>
          {profile?.created_at ? (
            <Text style={styles.joined}>
              Member since {new Date(profile.created_at).toLocaleDateString()}
            </Text>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', paddingTop: 48, paddingHorizontal: 24, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  avatarCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarInitial: { color: colors.white, fontSize: 32, fontWeight: '700' },
  username: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  email: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
  joined: { fontSize: 12, color: colors.textSecondary, marginTop: 12 },
  error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
});
