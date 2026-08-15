import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  SafeAreaView
} from 'react-native';
import { useAuth } from '../../store/AuthContext';
import { studentService } from '../../services/student/studentService';
import { Student } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../../constants/theme';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StudentStackParamList } from '../../navigation/types';

type NavigationProp = NativeStackNavigationProp<StudentStackParamList>;

export const StudentProfileScreen: React.FC = () => {
  const { session, logout } = useAuth();
  const navigation = useNavigation<NavigationProp>();

  const [loading, setLoading] = useState<boolean>(true);
  const [studentRecord, setStudentRecord] = useState<Student | null>(null);

  const libraryId = session?.libraryId || '';
  const userUid = session?.uid || '';
  const userProfile = session?.userProfile;
  const activeLibrary = session?.activeLibrary;

  useEffect(() => {
    async function loadProfile() {
      if (!libraryId || !userUid) {
        setLoading(false);
        return;
      }

      try {
        const st = await studentService.getStudentRecord(userUid, libraryId);
        setStudentRecord(st);
      } catch (err) {
        console.error('[StudentProfileScreen] Error loading profile:', err);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [libraryId, userUid]);

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out of LibStack?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
            } catch (err: any) {
              Alert.alert('Logout Error', err.message || 'Unable to log out');
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Profile...</Text>
      </SafeAreaView>
    );
  }

  const name = userProfile?.name || studentRecord?.name || 'Student';
  const email = userProfile?.email || studentRecord?.email || 'N/A';
  const phone = userProfile?.phone || studentRecord?.phone || 'N/A';
  const seatNum = studentRecord?.seatNumber ? `#${studentRecord.seatNumber}` : 'Unassigned';
  const libraryName = activeLibrary?.name || 'Library Study Center';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Card Header */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.userNameText}>{name}</Text>
          <Text style={styles.roleBadgeText}>STUDENT MEMBER</Text>
        </View>

        {/* Library Info Card */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionHeading}>Library Info</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Library Name</Text>
            <Text style={styles.infoValue}>{libraryName}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Assigned Seat</Text>
            <TouchableOpacity onPress={() => navigation.navigate('SeatDetails' as any)}>
              <Text style={[styles.infoValue, { color: COLORS.primary, fontWeight: 'bold' }]}>
                {seatNum} →
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Shift / Plan</Text>
            <Text style={styles.infoValue}>{studentRecord?.shift || studentRecord?.planName || 'Full Day'}</Text>
          </View>

          {studentRecord?.expiryDate && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Membership Expiry</Text>
              <Text style={styles.infoValue}>{formatDate(studentRecord.expiryDate)}</Text>
            </View>
          )}
        </View>

        {/* Personal Details Card */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionHeading}>Personal Details</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>{phone}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{email}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Account Status</Text>
            <Text style={[styles.infoValue, { color: COLORS.success, fontWeight: 'bold' }]}>ACTIVE</Text>
          </View>
        </View>

        {/* Action Links */}
        <View style={styles.actionMenu}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('PaymentHistory' as any)}
          >
            <Text style={styles.menuItemText}>💳 Transaction Log</Text>
            <Text style={styles.menuArrow}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('StudentNotifications' as any)}
          >
            <Text style={styles.menuItemText}>🔔 In-App Notifications</Text>
            <Text style={styles.menuArrow}>→</Text>
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutBtnText}>Log Out</Text>
        </TouchableOpacity>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background
  },
  loadingText: {
    marginTop: SPACING.md,
    color: COLORS.textSecondary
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
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm
  },
  avatarText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.xxl,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  userNameText: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  roleBadgeText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.primary,
    backgroundColor: '#e0e7ff',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: 10,
    marginTop: SPACING.xs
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
    marginBottom: SPACING.sm
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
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
  actionMenu: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden'
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  menuItemText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    color: COLORS.textPrimary
  },
  menuArrow: {
    fontSize: TYPOGRAPHY.fontSize.md,
    color: COLORS.textMuted
  },
  logoutBtn: {
    backgroundColor: '#fee2e2',
    paddingVertical: SPACING.md,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: SPACING.lg
  },
  logoutBtnText: {
    color: COLORS.error,
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  }
});
