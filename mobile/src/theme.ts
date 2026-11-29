import { Appearance, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type ThemeMode = 'dark' | 'light' | 'system';

const THEME_KEY = 'dinoko_theme_mode';

const darkColors = {
  black: '#000000',
  white: '#FFFFFF',
  background: '#000000',
  surface: '#000000',
  card: '#161616',
  border: '#2A2A2A',
  textPrimary: '#D1D5DB',
  textSecondary: '#A0A0A0',
  placeholder: '#7A7A7A',
  like: '#ED4956',
  danger: '#E74C3C',
  success: '#2ECC71',
  accent: '#3B82F6',
  chatBackground: '#0B0B0B',
  bubbleSent: '#2563EB',
  bubbleSentText: '#D1D5DB',
  bubbleReceived: '#1E3A5F',
  voiceAccent: '#3B82F6',
  voiceAccentDark: '#1D4ED8',
};

const lightColors: typeof darkColors = {
  black: '#000000',
  white: '#FFFFFF',
  background: '#F3F4F6',
  surface: '#F3F4F6',
  card: '#FFFFFF',
  border: '#E5E7EB',
  textPrimary: '#111827',
  textSecondary: '#6B7280',
  placeholder: '#9CA3AF',
  like: '#ED4956',
  danger: '#DC2626',
  success: '#16A34A',
  accent: '#2563EB',
  chatBackground: '#E5E7EB',
  bubbleSent: '#2563EB',
  bubbleSentText: '#FFFFFF',
  bubbleReceived: '#FFFFFF',
  voiceAccent: '#2563EB',
  voiceAccentDark: '#1D4ED8',
};

function readSavedMode(): ThemeMode {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(THEME_KEY)
          : null
        : SecureStore.getItem(THEME_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  } catch {
    return 'dark';
  }
  return 'dark';
}

let savedMode: ThemeMode = readSavedMode();

function resolveIsLight(mode: ThemeMode): boolean {
  if (mode === 'light') return true;
  if (mode === 'system') return Appearance.getColorScheme() === 'light';
  return false;
}

export const isLight = resolveIsLight(savedMode);

export const colors: typeof darkColors = isLight ? lightColors : darkColors;

export function getSavedThemeMode(): ThemeMode {
  return savedMode;
}

export function saveThemeMode(mode: ThemeMode): void {
  savedMode = mode;
  try {
    if (Platform.OS === 'web') {
      window.localStorage.setItem(THEME_KEY, mode);
    } else {
      SecureStore.setItem(THEME_KEY, mode);
    }
  } catch {
    return;
  }
}

export const iconSizes = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
};
