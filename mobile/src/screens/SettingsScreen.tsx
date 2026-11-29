import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import Constants from 'expo-constants';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon as Ionicons } from '../ui/Icon';
import type { MainStackParamList } from '../navigation/MainStack';
import { useAuth } from '../context/AuthContext';
import { deleteMyAccount } from '../api/users';
import { getNotificationSettings, updateNotificationSettings } from '../api/notificationSettings';
import type { NotificationSettings } from '../api/notificationSettings';
import { confirmAction, showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { colors, getSavedThemeMode, saveThemeMode } from '../theme';
import type { ThemeMode } from '../theme';

const TOGGLES: { key: keyof NotificationSettings; label: string; hint: string }[] = [
  { key: 'messages', label: 'Messages', hint: 'When the club sends you a message' },
  { key: 'comment_replies', label: 'Comment replies', hint: 'When the club replies to your comment' },
  { key: 'events', label: 'Events', hint: 'When a new event is announced' },
  { key: 'orders', label: 'Order updates', hint: 'Packing, shipping and refund updates' },
];

const THEME_OPTIONS: { mode: ThemeMode; label: string; hint: string }[] = [
  { mode: 'dark', label: 'Dark', hint: 'Easy on the eyes at night' },
  { mode: 'light', label: 'Light', hint: 'Bright and clear in daylight' },
  { mode: 'system', label: 'System', hint: 'Match your phone setting' },
];

export default function SettingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { token, role, signOut } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>(getSavedThemeMode());
  const version = Constants.expoConfig?.version ?? '1.0.0';

  useEffect(() => {
    if (!token) return;
    let active = true;
    getNotificationSettings(token)
      .then((data) => {
        if (active) setSettings(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const toggle = async (key: keyof NotificationSettings, value: boolean) => {
    if (!token || !settings) return;
    const previous = settings;
    setSettings({ ...settings, [key]: value });
    const patch: Partial<NotificationSettings> = {};
    patch[key] = value;
    try {
      setSettings(await updateNotificationSettings(patch, token));
    } catch (e) {
      setSettings(previous);
      showToast('error', friendlyError(e, 'Could not save that setting. Please try again.'));
    }
  };

  const chooseTheme = (mode: ThemeMode) => {
    if (mode === themeMode) return;
    saveThemeMode(mode);
    setThemeMode(mode);
    if (Platform.OS === 'web') {
      window.location.reload();
      return;
    }
    showToast('success', 'Theme saved. Restart the app to apply it.');
  };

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
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {role === 'user' ? (
        <>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.row}
              onPress={() => navigation.navigate('ChangePassword')}
              accessibilityLabel="Change password"
            >
              <Text style={[styles.label, styles.rowText]}>Change password</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </>
      ) : null}

      <Text style={styles.sectionTitle}>Appearance</Text>
      <View style={styles.card}>
        {THEME_OPTIONS.map((item, i) => {
          const selected = themeMode === item.mode;
          return (
            <TouchableOpacity
              key={item.mode}
              style={[styles.row, i > 0 && styles.rowBorder]}
              onPress={() => chooseTheme(item.mode)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${item.label} theme`}
            >
              <View style={styles.rowText}>
                <Text style={styles.label}>{item.label}</Text>
                <Text style={styles.hint}>{item.hint}</Text>
              </View>
              <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                {selected ? <View style={styles.radioInner} /> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {settings ? (
        <>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <View style={styles.card}>
            {TOGGLES.map((item, i) => (
              <View key={item.key} style={[styles.row, i > 0 && styles.rowBorder]}>
                <View style={styles.rowText}>
                  <Text style={styles.label}>{item.label}</Text>
                  <Text style={styles.hint}>{item.hint}</Text>
                </View>
                <Switch
                  value={settings[item.key]}
                  onValueChange={(value) => toggle(item.key, value)}
                  trackColor={{ false: colors.border, true: colors.accent }}
                  thumbColor={colors.white}
                  accessibilityLabel={item.label}
                />
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.sectionTitle}>About</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={[styles.label, styles.rowText]}>App version</Text>
          <Text style={styles.value}>{version}</Text>
        </View>
      </View>

      <View style={styles.actions}>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, paddingBottom: 40 },
  sectionTitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 8,
    marginBottom: 8,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: { backgroundColor: colors.card, borderRadius: 12, overflow: 'hidden', marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowText: { flex: 1 },
  label: { fontSize: 16, color: colors.textPrimary },
  hint: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  value: { fontSize: 15, color: colors.textSecondary },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: { borderColor: colors.accent },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  actions: { alignItems: 'center', marginTop: 16 },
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
