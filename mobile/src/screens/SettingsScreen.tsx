import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { getMyProfile } from '../api/users';
import { colors } from '../theme';

export default function SettingsScreen() {
  const { token, signOut } = useAuth();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!token) return;
      try {
        const data = await getMyProfile(token);
        setEmail(data.email);
      } catch {
        setEmail(null);
      }
    })();
  }, [token]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      {email ? <Text style={styles.accountText}>Logged in as {email}</Text> : null}
      <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  title: { fontSize: 18, fontWeight: '600', marginBottom: 8, color: colors.textPrimary },
  accountText: { fontSize: 13, color: colors.textSecondary, marginBottom: 24 },
  logoutButton: {
    backgroundColor: colors.danger,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  logoutText: { color: colors.white, fontWeight: '600', fontSize: 15 },
});
