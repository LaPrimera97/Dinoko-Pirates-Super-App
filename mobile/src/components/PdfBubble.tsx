import { useState } from 'react';
import { ActivityIndicator, Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

export default function PdfBubble({ url, isMine }: { url: string; isMine: boolean }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const insets = useSafeAreaInsets();
  const viewerUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
  const textColor = isMine ? colors.white : colors.textPrimary;

  return (
    <>
      <TouchableOpacity
        style={styles.bubble}
        onPress={() => {
          setFailed(false);
          setOpen(true);
        }}
      >
        <View style={styles.iconBox}>
          <Ionicons name="document-text" size={26} color="#ffffff" />
        </View>
        <View style={styles.texts}>
          <Text style={[styles.title, { color: textColor }]}>PDF document</Text>
          <Text style={[styles.hint, { color: textColor }]}>Tap to preview</Text>
        </View>
      </TouchableOpacity>

      {open && (
        <Modal visible animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
          <View style={styles.root}>
            <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
              <TouchableOpacity onPress={() => setOpen(false)} hitSlop={12}>
                <Ionicons name="close" size={28} color="#ffffff" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>PDF document</Text>
              <TouchableOpacity onPress={() => Linking.openURL(url)} hitSlop={12}>
                <Ionicons name="open-outline" size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>
            {failed ? (
              <View style={styles.center}>
                <Text style={styles.failText}>The preview could not load.</Text>
                <TouchableOpacity style={styles.failButton} onPress={() => Linking.openURL(url)}>
                  <Text style={styles.failButtonText}>Open in browser</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <WebView
                source={{ uri: viewerUrl }}
                style={styles.web}
                originWhitelist={['*']}
                javaScriptEnabled
                startInLoadingState
                renderLoading={() => (
                  <View style={styles.center}>
                    <ActivityIndicator size="large" color="#ffffff" />
                  </View>
                )}
                onError={() => setFailed(true)}
                onHttpError={() => setFailed(true)}
              />
            )}
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  bubble: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4, minWidth: 180 },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#5B5FEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { gap: 2 },
  title: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 12, opacity: 0.75 },
  root: { flex: 1, backgroundColor: '#000000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerTitle: { color: '#ffffff', fontSize: 18, fontWeight: '600', flex: 1, marginLeft: 16 },
  web: { flex: 1, backgroundColor: '#ffffff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000000', gap: 16 },
  failText: { color: '#ffffff', fontSize: 15 },
  failButton: { backgroundColor: colors.accent, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  failButtonText: { color: '#ffffff', fontWeight: '600' },
});
