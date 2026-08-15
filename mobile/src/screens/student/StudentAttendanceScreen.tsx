import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  SafeAreaView
} from 'react-native';
import { useAuth } from '../../store/AuthContext';
import { studentService } from '../../services/student/studentService';
import { AttendanceLog } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../../constants/theme';

export const StudentAttendanceScreen: React.FC = () => {
  const { session } = useAuth();
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceLog[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceLog | null>(null);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const libraryId = session?.libraryId || '';
  const userUid = session?.uid || '';
  const studentName = session?.userProfile?.name || 'Student';

  const loadAttendance = useCallback(async () => {
    if (!libraryId || !userUid) {
      setLoading(false);
      return;
    }

    try {
      const stRecord = await studentService.getStudentRecord(userUid, libraryId);
      const stRecordId = stRecord?.id || null;

      const todayLog = await studentService.getTodayAttendance(userUid, stRecordId, libraryId);
      setTodayAttendance(todayLog);

      const history = await studentService.getAttendanceHistory(userUid, stRecordId, libraryId, 50);
      setAttendanceHistory(history);
    } catch (error) {
      console.error('[StudentAttendanceScreen] Error loading attendance:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId, userUid]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAttendance();
  };

  const handleCheckIn = async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const stRecord = await studentService.getStudentRecord(userUid, libraryId);
      const res = await studentService.checkIn(userUid, stRecord?.id || null, libraryId, studentName);
      if (res.success) {
        Alert.alert('Check-In Successful', 'Welcome to the library!');
        await loadAttendance();
      } else {
        Alert.alert('Check-In Failed', res.message || 'Unable to check in.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    if (actionLoading || !todayAttendance?.id) return;
    setActionLoading(true);
    try {
      const res = await studentService.checkOut(todayAttendance.id, todayAttendance.loginTime);
      if (res.success) {
        Alert.alert('Check-Out Successful', 'Checked out cleanly.');
        await loadAttendance();
      } else {
        Alert.alert('Check-Out Failed', res.message || 'Unable to check out.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    } finally {
      setActionLoading(false);
    }
  };

  const isCheckedIn = !!todayAttendance && (!todayAttendance.logoutTime && (todayAttendance.status === 'active' || todayAttendance.status === 'present'));

  const renderAttendanceItem = ({ item }: { item: AttendanceLog }) => {
    const isCompleted = item.status === 'completed' || !!item.logoutTime;
    const durationText = item.durationMinutes ? `${Math.floor(item.durationMinutes / 60)}h ${item.durationMinutes % 60}m` : (isCompleted ? 'Completed' : 'Active Session');

    return (
      <View style={styles.historyCard}>
        <View style={styles.historyCardHeader}>
          <Text style={styles.historyDateText}>
            {formatDate(item.dateStr || item.dateString || item.loginTime)}
          </Text>
          <View style={[styles.statusTag, isCompleted ? styles.statusCompleted : styles.statusActiveTag]}>
            <Text style={styles.statusTagText}>
              {isCompleted ? 'Completed' : 'Active'}
            </Text>
          </View>
        </View>

        <View style={styles.timeRow}>
          <View style={styles.timeBlock}>
            <Text style={styles.timeLabel}>CHECK IN</Text>
            <Text style={styles.timeValueText}>{formatTime(item.checkInTime || item.loginTime)}</Text>
          </View>

          <Text style={styles.timeSeparator}>→</Text>

          <View style={styles.timeBlock}>
            <Text style={styles.timeLabel}>CHECK OUT</Text>
            <Text style={styles.timeValueText}>{item.checkOutTime || item.logoutTime ? formatTime(item.checkOutTime || item.logoutTime) : '—'}</Text>
          </View>

          <View style={[styles.timeBlock, { alignItems: 'flex-end' }]}>
            <Text style={styles.timeLabel}>DURATION</Text>
            <Text style={styles.durationValueText}>{durationText}</Text>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Attendance...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={attendanceHistory}
        keyExtractor={(item) => item.id}
        renderItem={renderAttendanceItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
        ListHeaderComponent={
          <>
            <View style={styles.titleBanner}>
              <Text style={styles.screenTitle}>Attendance Tracker</Text>
              <Text style={styles.screenSubtitle}>Track your study hours and daily logs</Text>
            </View>

            {/* Today's Action Card */}
            <View style={styles.todayCard}>
              <Text style={styles.todayCardTitle}>Today's Status</Text>

              {isCheckedIn ? (
                <View>
                  <Text style={styles.todayInfoText}>
                    In Time: <Text style={{ fontWeight: 'bold' }}>{formatTime(todayAttendance?.loginTime)}</Text>
                  </Text>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.checkOutBtn]}
                    onPress={handleCheckOut}
                    disabled={actionLoading}
                  >
                    {actionLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Check Out</Text>}
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <Text style={styles.todayInfoText}>
                    {todayAttendance?.status === 'completed'
                      ? `Finished today's log (${todayAttendance.durationMinutes || 0} mins logged)`
                      : 'You are currently logged out'}
                  </Text>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.checkInBtn]}
                    onPress={handleCheckIn}
                    disabled={actionLoading}
                  >
                    {actionLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Check In</Text>}
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Attendance History</Text>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📅</Text>
            <Text style={styles.emptyText}>Your attendance history will appear here.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

function formatTime(timestamp: any): string {
  if (!timestamp) return 'N/A';
  if (timestamp.toDate) {
    return timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const date = new Date(timestamp);
  return isNaN(date.getTime()) ? 'N/A' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(timestamp: any): string {
  if (!timestamp) return 'Today';
  if (typeof timestamp === 'string' && timestamp.includes('-')) return timestamp;
  if (timestamp.toDate) {
    return timestamp.toDate().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }
  const date = new Date(timestamp);
  return isNaN(date.getTime()) ? 'Today' : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    marginTop: SPACING.md,
    color: COLORS.textSecondary
  },
  listContent: {
    padding: SPACING.md
  },
  titleBanner: {
    marginBottom: SPACING.md
  },
  screenTitle: {
    fontSize: TYPOGRAPHY.fontSize.xxl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  screenSubtitle: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs
  },
  todayCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  todayCardTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs
  },
  todayInfoText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md
  },
  actionBtn: {
    paddingVertical: SPACING.md,
    borderRadius: 8,
    alignItems: 'center'
  },
  checkInBtn: {
    backgroundColor: COLORS.primary
  },
  checkOutBtn: {
    backgroundColor: COLORS.error
  },
  btnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.md
  },
  sectionHeader: {
    marginVertical: SPACING.sm
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  historyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  historyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs
  },
  historyDateText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  statusTag: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: 10
  },
  statusCompleted: {
    backgroundColor: '#dcfce7'
  },
  statusActiveTag: {
    backgroundColor: '#dbeafe'
  },
  statusTagText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.xs
  },
  timeBlock: {
    flex: 1
  },
  timeSeparator: {
    color: COLORS.textMuted,
    marginHorizontal: SPACING.xs
  },
  timeLabel: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted,
    marginBottom: 2
  },
  timeValueText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.medium,
    color: COLORS.textPrimary
  },
  durationValueText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.primary
  },
  emptyContainer: {
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: SPACING.sm
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.fontSize.md
  }
});
