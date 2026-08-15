import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  SafeAreaView
} from 'react-native';
import { useAuth } from '../../store/AuthContext';
import { studentService } from '../../services/student/studentService';
import { Student, AttendanceLog, Bill, NotificationItem } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../../constants/theme';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StudentStackParamList } from '../../navigation/types';

type NavigationProp = NativeStackNavigationProp<StudentStackParamList>;

export const StudentHomeScreen: React.FC = () => {
  const { session } = useAuth();
  const navigation = useNavigation<NavigationProp>();

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [studentRecord, setStudentRecord] = useState<Student | null>(null);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceLog | null>(null);
  const [pendingBills, setPendingBills] = useState<Bill[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState<NotificationItem[]>([]);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const libraryId = session?.libraryId || '';
  const userUid = session?.uid || '';
  const libraryName = session?.activeLibrary?.name || 'Library Study Center';
  const studentName = session?.userProfile?.name || 'Student';

  const loadDashboardData = useCallback(async () => {
    if (!libraryId || !userUid) {
      setLoading(false);
      return;
    }

    try {
      // 1. Fetch Student Record
      const stRecord = await studentService.getStudentRecord(userUid, libraryId);
      setStudentRecord(stRecord);

      const stRecordId = stRecord?.id || null;

      // 2. Fetch Today's Attendance
      const todayLog = await studentService.getTodayAttendance(userUid, stRecordId, libraryId);
      setTodayAttendance(todayLog);

      // 3. Fetch Pending Bills
      const bills = await studentService.getStudentBills(userUid, stRecordId, libraryId);
      const pending = bills.filter(b => b.status === 'unpaid' || b.status === 'pending' || b.status === 'overdue');
      setPendingBills(pending);

      // 4. Fetch Unread Notifications
      const notifs = await studentService.getNotifications(userUid, libraryId);
      const unread = notifs.filter(n => !n.read);
      setUnreadNotifications(unread);
    } catch (error) {
      console.error('[StudentHomeScreen] Error loading dashboard:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId, userUid]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  const handleCheckIn = async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const res = await studentService.checkIn(userUid, studentRecord?.id || null, libraryId, studentName);
      if (res.success) {
        Alert.alert('Check-In Successful', 'You have successfully checked in for today!');
        await loadDashboardData();
      } else {
        Alert.alert('Check-In Failed', res.message || 'Unable to check in right now.');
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
        Alert.alert('Check-Out Successful', 'Have a great rest of your day!');
        await loadDashboardData();
      } else {
        Alert.alert('Check-Out Failed', res.message || 'Unable to check out right now.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    } finally {
      setActionLoading(false);
    }
  };

  const isCheckedIn = !!todayAttendance && (!todayAttendance.logoutTime && (todayAttendance.status === 'active' || todayAttendance.status === 'present'));

  const totalOutstanding = pendingBills.reduce((sum, b) => sum + (b.amount || 0), 0);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Dashboard...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        {/* Header Banner */}
        <View style={styles.headerBanner}>
          <View>
            <Text style={styles.greetingText}>Welcome back,</Text>
            <Text style={styles.studentNameText}>{studentName}</Text>
            <Text style={styles.libraryNameText}>{libraryName}</Text>
          </View>
          {unreadNotifications.length > 0 && (
            <TouchableOpacity
              style={styles.notificationBadgeButton}
              onPress={() => navigation.navigate('StudentNotifications' as any)}
            >
              <Text style={styles.notificationBadgeText}>
                🔔 {unreadNotifications.length} New
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Attendance Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Today's Attendance</Text>
            <View style={[styles.statusPill, isCheckedIn ? styles.statusActive : styles.statusInactive]}>
              <Text style={styles.statusPillText}>
                {isCheckedIn ? 'CHECKED IN' : 'NOT CHECKED IN'}
              </Text>
            </View>
          </View>

          {isCheckedIn ? (
            <View style={styles.attendanceBody}>
              <Text style={styles.timeLabel}>
                In Time: <Text style={styles.timeValue}>{formatTime(todayAttendance?.loginTime)}</Text>
              </Text>
              <TouchableOpacity
                style={[styles.actionButton, styles.checkOutButton]}
                onPress={handleCheckOut}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.actionButtonText}>Check Out Now</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.attendanceBody}>
              <Text style={styles.helperText}>
                {todayAttendance?.status === 'completed'
                  ? `Completed today's session (${todayAttendance.durationMinutes || 0} mins)`
                  : 'Tap below when you arrive at your seat'}
              </Text>
              <TouchableOpacity
                style={[styles.actionButton, styles.checkInButton]}
                onPress={handleCheckIn}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.actionButtonText}>Check In Now</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Seat & Plan Quick Info */}
        <View style={styles.rowCards}>
          <TouchableOpacity
            style={[styles.card, styles.halfCard]}
            onPress={() => navigation.navigate('SeatDetails' as any)}
          >
            <Text style={styles.cardSubTitle}>ASSIGNED SEAT</Text>
            <Text style={styles.cardHighlightText}>
              {studentRecord?.seatNumber ? `Seat #${studentRecord.seatNumber}` : 'Flexi / Unassigned'}
            </Text>
            <Text style={styles.cardSecondaryText}>
              Shift: {studentRecord?.shift || 'Full Day'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.card, styles.halfCard]}
            onPress={() => navigation.navigate('StudentFees' as any)}
          >
            <Text style={styles.cardSubTitle}>FEE STATUS</Text>
            <Text style={[styles.cardHighlightText, totalOutstanding > 0 ? { color: COLORS.error } : { color: COLORS.success }]}>
              {totalOutstanding > 0 ? `₹${totalOutstanding} Due` : 'All Paid'}
            </Text>
            <Text style={styles.cardSecondaryText}>
              {pendingBills.length > 0 ? `${pendingBills.length} Bill(s) Pending` : 'Up to date'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Pending Bills Banner */}
        {pendingBills.length > 0 && (
          <View style={[styles.card, styles.dueCard]}>
            <View style={styles.dueCardHeader}>
              <View>
                <Text style={styles.dueTitle}>Payment Due Notice</Text>
                <Text style={styles.dueSubtext}>
                  {pendingBills[0].billingPeriod || 'Subscription Fee'} — ₹{pendingBills[0].amount}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.payNowButton}
                onPress={() => navigation.navigate('Payment' as any, { billId: pendingBills[0].id, amount: pendingBills[0].amount, billNumber: pendingBills[0].billNumber })}
              >
                <Text style={styles.payNowButtonText}>Pay Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Quick Navigation Grid */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
        </View>

        <View style={styles.gridContainer}>
          <TouchableOpacity
            style={styles.gridCard}
            onPress={() => navigation.navigate('StudentAttendance' as any)}
          >
            <Text style={styles.gridIcon}>📅</Text>
            <Text style={styles.gridTitle}>Attendance Logs</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.gridCard}
            onPress={() => navigation.navigate('StudentFees' as any)}
          >
            <Text style={styles.gridIcon}>💳</Text>
            <Text style={styles.gridTitle}>Fees & Invoices</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.gridCard}
            onPress={() => navigation.navigate('StudentNotifications' as any)}
          >
            <Text style={styles.gridIcon}>🔔</Text>
            <Text style={styles.gridTitle}>Notifications</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.gridCard}
            onPress={() => navigation.navigate('StudentProfile' as any)}
          >
            <Text style={styles.gridIcon}>👤</Text>
            <Text style={styles.gridTitle}>My Profile</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.fontSize.md
  },
  scrollContent: {
    padding: SPACING.md
  },
  headerBanner: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: SPACING.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
    ...SHADOWS.medium
  },
  greetingText: {
    color: '#93c5fd',
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.medium
  },
  studentNameText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.xxl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    marginTop: SPACING.xs
  },
  libraryNameText: {
    color: '#e0e7ff',
    fontSize: TYPOGRAPHY.fontSize.sm,
    marginTop: SPACING.xs
  },
  notificationBadgeButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 20
  },
  notificationBadgeText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.semibold
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm
  },
  cardTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  statusPill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 12
  },
  statusActive: {
    backgroundColor: '#dcfce7'
  },
  statusInactive: {
    backgroundColor: '#f1f5f9'
  },
  statusPillText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  attendanceBody: {
    marginTop: SPACING.xs
  },
  timeLabel: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md
  },
  timeValue: {
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  helperText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md
  },
  actionButton: {
    paddingVertical: SPACING.md,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkInButton: {
    backgroundColor: COLORS.primary
  },
  checkOutButton: {
    backgroundColor: COLORS.error
  },
  actionButtonText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  rowCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs
  },
  halfCard: {
    flex: 0.48
  },
  cardSubTitle: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textMuted,
    marginBottom: SPACING.xs
  },
  cardHighlightText: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginVertical: SPACING.xs
  },
  cardSecondaryText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary
  },
  dueCard: {
    backgroundColor: '#fef2f2',
    borderColor: '#fca5a5'
  },
  dueCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  dueTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.error
  },
  dueSubtext: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs
  },
  payNowButton: {
    backgroundColor: COLORS.error,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 8
  },
  payNowButtonText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.sm
  },
  sectionHeader: {
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between'
  },
  gridCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.small
  },
  gridIcon: {
    fontSize: 28,
    marginBottom: SPACING.xs
  },
  gridTitle: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    color: COLORS.textPrimary
  }
});
