import ErrorState from '../components/ErrorState';
import { showToast } from '../ui/FeedbackProvider';
import LoadingView from '../components/LoadingView';
import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { getReports, updateReportStatus, Report, ReportStatus } from '../api/reports';
import { ApiError } from '../api/client';
import { formatRelativeTime } from '../utils/time';
import { colors } from '../theme';

const FILTERS: { label: string; value: ReportStatus }[] = [
  { label: 'Pending', value: 'pending' },
  { label: 'Dismissed', value: 'dismissed' },
  { label: 'Resolved', value: 'resolved' },
];

function ReportCard({
  report,
  onDismiss,
  onResolve,
}: {
  report: Report;
  onDismiss: () => void;
  onResolve: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Ionicons
          name={report.target_type === 'post' ? 'image-outline' : 'chatbubble-outline'}
          size={16}
          color={colors.textSecondary}
        />
        <Text style={styles.cardType}>{report.target_type === 'post' ? 'Post' : 'Comment'}</Text>
        <Text style={styles.cardTime}>{formatRelativeTime(report.created_at)}</Text>
      </View>
      <Text style={styles.cardPreview} numberOfLines={3}>{report.preview ?? '(no content)'}</Text>
      {report.reason && <Text style={styles.cardReason}>Reason: {report.reason}</Text>}
      <Text style={styles.cardReporter}>Reported by {report.reporter_username}</Text>
      {report.status === 'pending' && (
        <View style={styles.cardActions}>
          <TouchableOpacity style={styles.actionButton} onPress={onDismiss}>
            <Text style={styles.dismissText}>Dismiss</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={onResolve}>
            <Text style={styles.resolveText}>Mark Resolved</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export default function AdminReportsScreen() {
  const { token } = useAuth();
  const [activeStatus, setActiveStatus] = useState<ReportStatus>('pending');
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (status: ReportStatus) => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getReports(status, token);
      setReports(data.items);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load reports.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load(activeStatus);
    }, [activeStatus, load])
  );

  const handleUpdateStatus = async (reportId: string, status: 'dismissed' | 'resolved') => {
    if (!token) return;
    try {
      await updateReportStatus(reportId, status, token);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
    } catch {
      showToast('error', 'Could not update this report. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.filterRow}>
        {FILTERS.map((filter) => (
          <TouchableOpacity
            key={filter.value}
            style={[styles.filterPill, activeStatus === filter.value && styles.filterPillActive]}
            onPress={() => setActiveStatus(filter.value)}
          >
            <Text style={[styles.filterText, activeStatus === filter.value && styles.filterTextActive]}>
              {filter.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <LoadingView />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(activeStatus)} />
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={reports}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={styles.placeholder}>No {activeStatus} reports.</Text>}
          renderItem={({ item }) => (
            <ReportCard
              report={item}
              onDismiss={() => handleUpdateStatus(item.id, 'dismissed')}
              onResolve={() => handleUpdateStatus(item.id, 'resolved')}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  filterRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 8, backgroundColor: colors.card },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterText: { fontWeight: '500', color: colors.textPrimary },
  filterTextActive: { color: colors.white },
  list: { padding: 16 },
  placeholder: { color: colors.placeholder, textAlign: 'center', marginTop: 40 },
  error: { color: colors.danger, textAlign: 'center', marginTop: 40 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  cardType: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  cardTime: { fontSize: 12, color: colors.textSecondary, marginLeft: 'auto' },
  cardPreview: { fontSize: 14, color: colors.textPrimary, marginBottom: 4 },
  cardReason: { fontSize: 13, color: colors.textSecondary, marginBottom: 4, fontStyle: 'italic' },
  cardReporter: { fontSize: 12, color: colors.textSecondary },
  cardActions: { flexDirection: 'row', gap: 16, marginTop: 10 },
  actionButton: { paddingVertical: 4 },
  dismissText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  resolveText: { fontSize: 13, fontWeight: '600', color: colors.like },
});
