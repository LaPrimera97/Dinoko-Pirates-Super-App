import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { deleteMyAccount } from '../api/users';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { colors } from '../theme';

export default function AccountActions() {
  const { token, signOut } = useAuth();
  const navigation = useNavigation<any>();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    const ok = await confirmAction({
      title: 'Delete your account?',
      message:
        'This permanently removes your login and personal info. Your comments and messages stay visible to others but will show as "deleted_user". This cannot be undone.',
      confirmLabel: 'Delete account',
      destructive: true,
    });
    if (!ok || !token) return;
    setIsDeleting(true);
    try {
      await deleteMyAccount(token);
      await signOut();
    } catch (e) {
      showToast('error', friendlyError(e, 'Could not delete your account. Please try again.'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.privacyButton} onPress={() => navigation.navigate('PrivacyPolicy')}>
        <Text style={styles.privacyText}>Privacy Policy</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAccount} disabled={isDeleting}>
        <Text style={styles.deleteText}>{isDeleting ? 'Deleting...' : 'Delete Account'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24, gap: 12, backgroundColor: colors.surface },
  logoutButton: {
    backgroundColor: colors.danger,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  logoutText: { color: colors.white, fontWeight: '600', fontSize: 15 },
  privacyButton: {
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  privacyText: { color: colors.textPrimary, fontWeight: '600', fontSize: 15 },
  deleteButton: {
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.danger,
    alignItems: 'center',
  },
  deleteText: { color: colors.danger, fontWeight: '600', fontSize: 15 },
});
