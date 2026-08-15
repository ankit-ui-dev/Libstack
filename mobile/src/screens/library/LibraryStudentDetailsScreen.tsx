import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';
import { libraryOpsService } from '../../services/library/libraryOpsService';
import { Student } from '../../types';

type RouteProps = RouteProp<LibraryStackParamList, 'LibraryStudentDetails'>;
type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryStudentDetailsScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();

  const { studentId } = route.params;
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [student, setStudent] = useState<Student | null>(null);

  const loadDetails = useCallback(async () => {
    if (!libraryId || !studentId) {
      setLoading(false);
      return;
    }

    try {
      const data = await libraryOpsService.getStudentDetails(libraryId, studentId);
      setStudent(data);
    } catch (err) {
      console.error("[LibraryStudentDetailsScreen] Error loading student:", err);
      Alert.alert("Error", "Unable to fetch student details.");
    } finally {
      setLoading(false);
    }
  }, [libraryId, studentId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleToggleStatus = (newStatus: 'active' | 'inactive' | 'left') => {
    Alert.alert(
      "Confirm Status Change",
      `Are you sure you want to set ${student?.name}'s status to ${newStatus.toUpperCase()}?${
        newStatus !== 'active' ? ' Their assigned seat will be released.' : ''
      }`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          style: newStatus === 'left' ? "destructive" : "default",
          onPress: async () => {
            try {
              setLoading(true);
              await libraryOpsService.setStudentStatus(libraryId, studentId, newStatus);
              await loadDetails();
              Alert.alert("Success", `Student status updated to ${newStatus}.`);
            } catch (err: any) {
              Alert.alert("Error", err.message || "Failed to update status.");
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleMarkAttendance = async (action: 'check_in' | 'check_out') => {
    if (!student) return;
    try {
      setLoading(true);
      await libraryOpsService.markAttendanceOnBehalf(
        libraryId,
        student.id,
        student.name,
        action
      );
      Alert.alert("Attendance Marked", `${student.name} marked as ${action === 'check_in' ? 'Checked In' : 'Checked Out'}.`);
    } catch (err: any) {
      Alert.alert("Attendance Error", err.message || "Operation failed.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Student Record...</Text>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.errorText}>Student record not found.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>← Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isStudentActive = student.status === 'active';
  const seatText = student.seatNumber ? `#${student.seatNumber}` : 'Unassigned';

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
          <Text style={styles.headerBackText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Student Details</Text>
        <TouchableOpacity 
          onPress={() => navigation.navigate('EditStudent', { studentId: student.id })} 
          style={styles.headerEditBtn}
        >
          <Text style={styles.headerEditText}>Edit</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Card Header */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{(student.name || 'S').charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.studentNameText}>{student.name}</Text>
          <View style={[styles.statusBadge, isStudentActive ? styles.activeBadge : styles.inactiveBadge]}>
            <Text style={[styles.statusBadgeText, isStudentActive ? styles.activeBadgeText : styles.inactiveBadgeText]}>
              {(student.status || 'active').toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Quick Actions Bar */}
        <View style={styles.quickActionsRow}>
          <TouchableOpacity 
            style={styles.actionPill} 
            onPress={() => handleMarkAttendance('check_in')}
          >
            <Text style={styles.actionPillIcon}>🟢</Text>
            <Text style={styles.actionPillText}>Check In</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionPill} 
            onPress={() => handleMarkAttendance('check_out')}
          >
            <Text style={styles.actionPillIcon}>🔴</Text>
            <Text style={styles.actionPillText}>Check Out</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionPill} 
            onPress={() => navigation.navigate('CreateBill', { studentUid: student.uid || student.id, studentName: student.name })}
          >
            <Text style={styles.actionPillIcon}>🧾</Text>
            <Text style={styles.actionPillText}>New Bill</Text>
          </TouchableOpacity>
        </View>

        {/* Information Card */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionHeading}>Contact Details</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>📞 {student.phone || 'N/A'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>✉️ {student.email || 'N/A'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Student UID</Text>
            <Text style={styles.infoValue}>{student.studentCustomId || student.id.slice(0, 10)}</Text>
          </View>
        </View>

        {/* Membership Details Card */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionHeading}>Subscription & Seat</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Assigned Seat</Text>
            <TouchableOpacity onPress={() => navigation.navigate('LibrarySeats')}>
              <Text style={[styles.infoValue, { color: COLORS.primary, fontWeight: 'bold' }]}>
                {seatText} →
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Plan Name</Text>
            <Text style={styles.infoValue}>{student.planName || 'Full Day'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Monthly Charge</Text>
            <Text style={styles.infoValue}>₹{(student.amount || 0).toLocaleString()}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Joining Date</Text>
            <Text style={styles.infoValue}>{formatDate(student.joiningDate)}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Expiry Date</Text>
            <Text style={[styles.infoValue, { color: COLORS.error }]}>{formatDate(student.expiryDate)}</Text>
          </View>
        </View>

        {/* Management Actions */}
        <View style={styles.managementCard}>
          <Text style={styles.sectionHeading}>Account Status Controls</Text>

          {isStudentActive ? (
            <>
              <TouchableOpacity
                style={styles.statusActionBtn}
                onPress={() => handleToggleStatus('inactive')}
              >
                <Text style={styles.statusActionBtnText}>Deactivate Student</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.statusActionBtn, { backgroundColor: '#fee2e2' }]}
                onPress={() => handleToggleStatus('left')}
              >
                <Text style={[styles.statusActionBtnText, { color: COLORS.error }]}>Mark as Left Library</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={[styles.statusActionBtn, { backgroundColor: '#dcfce7' }]}
              onPress={() => handleToggleStatus('active')}
            >
              <Text style={[styles.statusActionBtnText, { color: COLORS.success }]}>Reactivate Student</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

function formatDate(timestamp: any): string {
  if (!timestamp) return 'N/A';
  if (timestamp.toDate) {
    return timestamp.toDate().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }
  const date = new Date(timestamp);
  return isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background
  },
  loadingText: {
    marginTop: SPACING.md,
    color: COLORS.textSecondary
  },
  errorText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    color: COLORS.error,
    marginBottom: SPACING.md
  },
  backBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  backBtnText: {
    color: COLORS.primary,
    fontWeight: 'bold'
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
  headerBackBtn: {
    paddingRight: SPACING.sm
  },
  headerBackText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.primary,
    fontWeight: 'bold'
  },
  headerTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  headerEditBtn: {
    paddingLeft: SPACING.sm
  },
  headerEditText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.primary,
    fontWeight: 'bold'
  },
  scrollContent: {
    padding: SPACING.md
  },
  profileHeaderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xs
  },
  avatarText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  studentNameText: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: 4
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: 10
  },
  activeBadge: {
    backgroundColor: '#dcfce7'
  },
  inactiveBadge: {
    backgroundColor: '#fee2e2'
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: 'bold'
  },
  activeBadgeText: {
    color: COLORS.success
  },
  inactiveBadgeText: {
    color: COLORS.error
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md
  },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingVertical: SPACING.sm,
    marginHorizontal: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  actionPillIcon: {
    fontSize: 14,
    marginRight: 4
  },
  actionPillText: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  sectionHeading: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  infoLabel: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary
  },
  infoValue: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    color: COLORS.textPrimary
  },
  managementCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  statusActionBtn: {
    backgroundColor: COLORS.background,
    paddingVertical: SPACING.md,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  statusActionBtnText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  }
});
