import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';
import { libraryOpsService } from '../../services/library/libraryOpsService';
import { AttendanceLog, Student } from '../../types';

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryAttendanceScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Attendance Modal
  const [showMarkModal, setShowMarkModal] = useState<boolean>(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadAttendance = useCallback(async () => {
    if (!libraryId) {
      setLoading(false);
      return;
    }

    try {
      const [logList, activeStudents] = await Promise.all([
        libraryOpsService.getAttendanceLogs(libraryId),
        libraryOpsService.getStudents(libraryId, 'active')
      ]);
      setLogs(logList);
      setStudents(activeStudents);
    } catch (err) {
      console.error("[LibraryAttendanceScreen] Error loading attendance:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAttendance();
  };

  const handleMarkAttendance = async (action: 'check_in' | 'check_out') => {
    if (!selectedStudentId) {
      Alert.alert("Select Student", "Please select a student first.");
      return;
    }

    const st = students.find(s => s.id === selectedStudentId);
    if (!st) return;

    try {
      setSubmitting(true);
      await libraryOpsService.markAttendanceOnBehalf(libraryId, st.id, st.name, action);
      Alert.alert("Success", `${st.name} marked as ${action === 'check_in' ? 'Checked In' : 'Checked Out'}.`);
      setShowMarkModal(false);
      setSelectedStudentId('');
      loadAttendance();
    } catch (err: any) {
      Alert.alert("Attendance Error", err.message || "Failed to mark attendance.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredLogs = logs.filter(l => 
    !searchQuery || 
    (l.studentName && l.studentName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const activeCount = logs.filter(l => l.status === 'active').length;
  const completedCount = logs.filter(l => l.status === 'completed').length;

  const renderLogItem = ({ item }: { item: AttendanceLog }) => {
    const isActive = item.status === 'active';
    const loginStr = formatTime(item.loginTime);
    const logoutStr = formatTime(item.logoutTime);

    return (
      <View style={styles.logCard}>
        <View style={styles.logHeader}>
          <Text style={styles.studentNameText}>{item.studentName || 'Student'}</Text>
          <View style={[styles.statusBadge, isActive ? styles.activeBadge : styles.completedBadge]}>
            <Text style={[styles.statusText, isActive ? styles.activeText : styles.completedText]}>
              {isActive ? 'PRESENT' : 'COMPLETED'}
            </Text>
          </View>
        </View>

        <View style={styles.timeRow}>
          <Text style={styles.timeLabel}>In: <Text style={styles.timeValue}>{loginStr}</Text></Text>

          <Text style={styles.timeLabel}>
            Out: <Text style={styles.timeValue}>{logoutStr || 'Active Now'}</Text>
          </Text>

          {item.durationMinutes ? (
            <Text style={styles.durationTag}>{item.durationMinutes} mins</Text>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>Daily Attendance</Text>
        <TouchableOpacity
          style={styles.markBtn}
          onPress={() => setShowMarkModal(true)}
        >
          <Text style={styles.markBtnText}>+ Check-In / Out</Text>
        </TouchableOpacity>
      </View>

      {/* Summary Banner */}
      <View style={styles.summaryBanner}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryValue}>{logs.length}</Text>
          <Text style={styles.summaryLabel}>Total Logs Today</Text>
        </View>

        <View style={styles.summaryBox}>
          <Text style={[styles.summaryValue, { color: COLORS.success }]}>{activeCount}</Text>
          <Text style={styles.summaryLabel}>Currently Inside</Text>
        </View>

        <View style={styles.summaryBox}>
          <Text style={[styles.summaryValue, { color: COLORS.primary }]}>{completedCount}</Text>
          <Text style={styles.summaryLabel}>Checked Out</Text>
        </View>
      </View>

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Filter attendance by student name..."
          placeholderTextColor={COLORS.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Attendance Log List */}
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Fetching Attendance Records...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredLogs}
          keyExtractor={item => item.id}
          renderItem={renderLogItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📅</Text>
              <Text style={styles.emptyTitle}>No Attendance Records</Text>
              <Text style={styles.emptySub}>No attendance logs found for today.</Text>
            </View>
          }
        />
      )}

      {/* Mark Attendance Modal */}
      <Modal visible={showMarkModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Mark Student Attendance</Text>
              <TouchableOpacity onPress={() => setShowMarkModal(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>Select Student:</Text>
            <FlatList
              data={students}
              keyExtractor={s => s.id}
              style={{ maxHeight: 200, marginVertical: SPACING.xs }}
              renderItem={({ item: st }) => (
                <TouchableOpacity
                  style={[
                    styles.studentOption,
                    selectedStudentId === st.id && styles.selectedOption
                  ]}
                  onPress={() => setSelectedStudentId(st.id)}
                >
                  <Text style={[styles.optionName, selectedStudentId === st.id && styles.selectedOptionText]}>
                    {st.name} ({st.phone})
                  </Text>
                </TouchableOpacity>
              )}
            />

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: COLORS.success }]}
                onPress={() => handleMarkAttendance('check_in')}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.actionBtnText}>Check In</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: COLORS.error }]}
                onPress={() => handleMarkAttendance('check_out')}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.actionBtnText}>Check Out</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

function formatTime(timestamp: any): string {
  if (!timestamp) return '';
  if (timestamp.toDate) {
    return timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const date = new Date(timestamp);
  return isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  headerTitle: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  markBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 8
  },
  markBtnText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  summaryBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  summaryBox: {
    flex: 1,
    alignItems: 'center'
  },
  summaryValue: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  summaryLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    marginTop: 2
  },
  searchContainer: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm
  },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  listContent: {
    padding: SPACING.md
  },
  logCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs
  },
  studentNameText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6
  },
  activeBadge: {
    backgroundColor: '#dcfce7'
  },
  completedBadge: {
    backgroundColor: '#eff6ff'
  },
  statusText: {
    fontSize: 9,
    fontWeight: 'bold'
  },
  activeText: {
    color: COLORS.success
  },
  completedText: {
    color: COLORS.primary
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  timeLabel: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary
  },
  timeValue: {
    fontWeight: 'bold',
    color: COLORS.textPrimary
  },
  durationTag: {
    fontSize: 10,
    color: COLORS.textMuted,
    backgroundColor: COLORS.background,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    marginTop: SPACING.sm,
    color: COLORS.textSecondary
  },
  emptyContainer: {
    paddingVertical: SPACING.xxl,
    alignItems: 'center'
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 4
  },
  emptyTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  emptySub: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end'
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: SPACING.lg
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm
  },
  modalTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  modalCloseText: {
    fontSize: 18,
    color: COLORS.textMuted
  },
  modalSubtitle: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs
  },
  studentOption: {
    padding: SPACING.md,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  selectedOption: {
    backgroundColor: '#eff6ff',
    borderColor: COLORS.primary
  },
  optionName: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textPrimary
  },
  selectedOptionText: {
    fontWeight: 'bold',
    color: COLORS.primary
  },
  modalActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.md
  },
  actionBtn: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4
  },
  actionBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.sm
  }
});
