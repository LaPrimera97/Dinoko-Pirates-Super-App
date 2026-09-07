import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { getMyProfile } from '../api/users';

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
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '600', marginBottom: 8 },
  accountText: { fontSize: 13, color: '#666', marginBottom: 24 },
  logoutButton: {
    backgroundColor: '#c0392b',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  logoutText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
