import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

type ToastKind = 'success' | 'error' | 'info';
type ToastState = { kind: ToastKind; message: string };

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
};
type ConfirmState = ConfirmOptions & { resolve: (value: boolean) => void };

type FeedbackContextType = {
  toast: (kind: ToastKind, message: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  toastState: ToastState | null;
  translateY: Animated.Value;
  hideToast: () => void;
};

const FeedbackContext = createContext<FeedbackContextType | undefined>(undefined);

let current: FeedbackContextType | null = null;

export function showToast(kind: ToastKind, message: string) {
  if (current) current.toast(kind, message);
  else Alert.alert(message);
}

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  if (current) return current.confirm(options);
  return Promise.resolve(false);
}

const HIDDEN_Y = -140;

const KIND_META: Record<ToastKind, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  success: { icon: 'checkmark-circle', color: '#22c55e' },
  error: { icon: 'alert-circle', color: '#ef4444' },
  info: { icon: 'information-circle', color: colors.accent },
};

export function ToastLayer() {
  const ctx = useContext(FeedbackContext);
  const insets = useSafeAreaInsets();
  if (!ctx || !ctx.toastState) return null;
  const { toastState, translateY, hideToast } = ctx;
  const meta = KIND_META[toastState.kind];
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.toastWrap, { top: insets.top + 8, transform: [{ translateY }] }]}
    >
      <Pressable onPress={hideToast} style={[styles.toast, { borderLeftColor: meta.color }]}>
        <Ionicons name={meta.icon} size={22} color={meta.color} />
        <Text style={styles.toastText} numberOfLines={3}>
          {toastState.message}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toastState, setToastState] = useState<ToastState | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const translateY = useRef(new Animated.Value(HIDDEN_Y)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    Animated.timing(translateY, { toValue: HIDDEN_Y, duration: 200, useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished) setToastState(null);
      }
    );
  }, [translateY]);

  const toast = useCallback(
    (kind: ToastKind, message: string) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setToastState({ kind, message });
      translateY.setValue(HIDDEN_Y);
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
      hideTimer.current = setTimeout(hideToast, kind === 'error' ? 4500 : 3000);
    },
    [hideToast, translateY]
  );

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setConfirmState((prev) => {
          prev?.resolve(false);
          return { ...options, resolve };
        });
      }),
    []
  );

  const settle = (value: boolean) => {
    confirmState?.resolve(value);
    setConfirmState(null);
  };

  const value = useMemo(
    () => ({ toast, confirm, toastState, translateY, hideToast }),
    [toast, confirm, toastState, translateY, hideToast]
  );

  useEffect(() => {
    current = value;
    return () => {
      current = null;
    };
  }, [value]);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    []
  );

  return (
    <FeedbackContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        <ToastLayer />
      </View>
      {confirmState ? (
        <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => settle(false)}>
          <View style={styles.confirmRoot}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => settle(false)} />
            <View style={styles.card}>
              <Text style={styles.title}>{confirmState.title}</Text>
              {confirmState.message ? <Text style={styles.message}>{confirmState.message}</Text> : null}
              <View style={styles.buttons}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => settle(false)}>
                  <Text style={styles.cancelText}>{confirmState.cancelLabel ?? 'Cancel'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmBtn, { backgroundColor: confirmState.destructive ? colors.danger : colors.accent }]}
                  onPress={() => settle(true)}
                >
                  <Text style={styles.confirmText}>{confirmState.confirmLabel ?? 'OK'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </FeedbackContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  toastWrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 1000, elevation: 10 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 520,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderLeftWidth: 4,
    backgroundColor: colors.card,
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  toastText: { flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: '500', lineHeight: 20 },
  confirmRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  card: {
    width: '100%',
    maxWidth: 380,
    padding: 22,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  title: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  message: { marginTop: 8, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 22 },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  cancelText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  confirmBtn: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10 },
  confirmText: { fontSize: 15, fontWeight: '600', color: colors.white },
});
