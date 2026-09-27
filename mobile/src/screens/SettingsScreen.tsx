import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { getMyProfile, deleteMyAccount } from '../api/users';
import { colors } from '../theme';

export default function SettingsScreen() {
  const { token, signOut } = useAuth();
  const [email, setEmail] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete your account?',
      'This permanently removes your login and personal info. Your comments and messages stay visible to others but will show as "deleted_user". This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            if (!token) return;
            setIsDeleting(true);
            try {
              await deleteMyAccount(token);
              await signOut();
            } catch {
              Alert.alert('Error', 'Could not delete your account. Please try again.');
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      {email ? <Text style={styles.accountText}>Logged in as {email}</Text> : null}
      <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={handleDeleteAccount}
        disabled={isDeleting}
      >
        <Text style={styles.deleteText}>{isDeleting ? 'Deleting...' : 'Delete Account'}</Text>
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
  deleteButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  deleteText: { color: colors.danger, fontWeight: '600', fontSize: 15 },
});
