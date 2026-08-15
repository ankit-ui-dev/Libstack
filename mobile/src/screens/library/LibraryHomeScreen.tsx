import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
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
import { DashboardMetrics, libraryOpsService } from '../../services/library/libraryOpsService';

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryHomeScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session, switchLibrary, logout } = useAuth();

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [showLibraryPicker, setShowLibraryPicker] = useState<boolean>(false);

  const libraryId = session?.libraryId || '';
  const userUid = session?.uid || '';
  const activeLibraryName = session?.activeLibrary?.name || 'Library Center';
  const roleName = session?.role === 'library-admin' ? 'Library Admin' : 'Library Staff';
  const memberships = session?.memberships || [];

  const loadData = useCallback(async () => {
    if (!libraryId || !userUid) {
      setLoading(false);
      return;
    }

    try {
      const data = await libraryOpsService.getDashboardMetrics(libraryId, userUid);
      setMetrics(data);
    } catch (err) {
      console.error("[LibraryHomeScreen] Error loading metrics:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId, userUid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleSwitchLibrary = async (targetLibraryId: string) => {
    setShowLibraryPicker(false);
    if (targetLibraryId === libraryId) return;

    try {
      setLoading(true);
      await switchLibrary(targetLibraryId);
    } catch (err: any) {
      Alert.alert("Library Switch Error", err.message || "Failed to switch active library");
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <View style={{ flex: 1 }}>
          <TouchableOpacity 
            style={styles.librarySelectorBtn} 
            onPress={() => memberships.length > 1 && setShowLibraryPicker(true)}
            activeOpacity={memberships.length > 1 ? 0.7 : 1}
          >
            <Text style={styles.headerLibraryName} numberOfLines={1}>
              {activeLibraryName}
            </Text>
            {memberships.length > 1 && <Text style={styles.dropdownArrow}> ▾</Text>}
          </TouchableOpacity>
          <Text style={styles.headerSubtext}>{roleName.toUpperCase()}</Text>
        </View>

        <TouchableOpacity 
          style={styles.iconBadgeBtn} 
          onPress={() => navigation.navigate('LibraryNotifications')}
        >
          <Text style={styles.badgeIconText}>🔔</Text>
          {metrics?.unreadNotificationsCount ? metrics.unreadNotificationsCount > 0 ? (
            <View style={styles.redDot}>
              <Text style={styles.redDotText}>
                {metrics.unreadNotificationsCount > 9 ? '9+' : metrics.unreadNotificationsCount}
              </Text>
            </View>
          ) : null : null}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
      >
        {/* Banner */}
        <View style={styles.welcomeBanner}>
          <View style={styles.bannerHeader}>
            <Text style={styles.roleBadgeText}>{roleName.toUpperCase()}</Text>
            <Text style={styles.dateText}>{new Date().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
          </View>
          <Text style={styles.bannerTitle}>Operations Hub</Text>
          <Text style={styles.bannerSub}>
            Real-time tracking for attendance, seats, fee collection, and student directories.
          </Text>
        </View>

        {loading && !refreshing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Fetching operational metrics...</Text>
          </View>
        ) : (
          <>
            {/* Quick Metrics Grid */}
            <Text style={styles.sectionTitle}>Overview & Key Metrics</Text>
            <View style={styles.metricsGrid}>
              <TouchableOpacity 
                style={styles.metricCard} 
                onPress={() => navigation.navigate('LibraryStudents')}
              >
                <Text style={styles.metricIcon}>👥</Text>
                <Text style={styles.metricValue}>{metrics?.activeStudents || 0}</Text>
                <Text style={styles.metricLabel}>Active Students</Text>
                <Text style={styles.metricSub}>Total: {metrics?.totalStudents || 0}</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.metricCard} 
                onPress={() => navigation.navigate('LibrarySeats')}
              >
                <Text style={styles.metricIcon}>🪑</Text>
                <Text style={styles.metricValue}>
                  {metrics?.occupiedSeats || 0} / {metrics?.totalSeats || 0}
                </Text>
                <Text style={styles.metricLabel}>Seats Occupied</Text>
                <Text style={styles.metricSub}>{metrics?.availableSeats || 0} Available</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.metricCard} 
                onPress={() => navigation.navigate('LibraryAttendance')}
              >
                <Text style={styles.metricIcon}>📅</Text>
                <Text style={styles.metricValue}>{metrics?.todayAttendance || 0}</Text>
                <Text style={styles.metricLabel}>Today's Check-Ins</Text>
                <Text style={styles.metricSub}>Attendance Log</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.metricCard} 
                onPress={() => navigation.navigate('LibraryFees')}
              >
                <Text style={styles.metricIcon}>💳</Text>
                <Text style={[styles.metricValue, { color: COLORS.error }]}>
                  ₹{(metrics?.pendingDuesAmount || 0).toLocaleString()}
                </Text>
                <Text style={styles.metricLabel}>Pending Fees</Text>
                <Text style={styles.metricSub}>{metrics?.pendingBillsCount || 0} Bills Pending</Text>
              </TouchableOpacity>
            </View>

            {/* Quick Actions */}
            <Text style={styles.sectionTitle}>Quick Operational Actions</Text>
            <View style={styles.actionsContainer}>
              <TouchableOpacity 
                style={styles.actionBtn} 
                onPress={() => navigation.navigate('AddStudent')}
              >
                <Text style={styles.actionBtnIcon}>➕</Text>
                <Text style={styles.actionBtnText}>Add Student</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionBtn} 
                onPress={() => navigation.navigate('LibrarySeats')}
              >
                <Text style={styles.actionBtnIcon}>🪑</Text>
                <Text style={styles.actionBtnText}>Seat Grid</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionBtn} 
                onPress={() => navigation.navigate('LibraryAttendance')}
              >
                <Text style={styles.actionBtnIcon}>⚡</Text>
                <Text style={styles.actionBtnText}>Mark Attendance</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionBtn} 
                onPress={() => navigation.navigate('LibraryInquiries')}
              >
                <Text style={styles.actionBtnIcon}>📥</Text>
                <Text style={styles.actionBtnText}>Inquiries ({metrics?.pendingInquiriesCount || 0})</Text>
              </TouchableOpacity>
            </View>

            {/* Secondary Modules */}
            <Text style={styles.sectionTitle}>Management Modules</Text>

            <TouchableOpacity style={styles.moduleRow} onPress={() => navigation.navigate('LibraryFees')}>
              <View style={[styles.moduleIconBox, { backgroundColor: '#fee2e2' }]}>
                <Text style={{ fontSize: 20 }}>💸</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.moduleRowTitle}>Fee Collection & Invoices</Text>
                <Text style={styles.moduleRowSub}>Verify offline/online student payments</Text>
              </View>
              <Text style={styles.arrowText}>→</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.moduleRow} onPress={() => navigation.navigate('LibraryInquiries')}>
              <View style={[styles.moduleIconBox, { backgroundColor: '#e0e7ff' }]}>
                <Text style={{ fontSize: 20 }}>📋</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.moduleRowTitle}>Leads & Inquiry CRM</Text>
                <Text style={styles.moduleRowSub}>Track prospect visits and follow-ups</Text>
              </View>
              <Text style={styles.arrowText}>→</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.moduleRow} onPress={() => navigation.navigate('LibrarySettings')}>
              <View style={[styles.moduleIconBox, { backgroundColor: '#f3e8ff' }]}>
                <Text style={{ fontSize: 20 }}>⚙️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.moduleRowTitle}>Library Settings</Text>
                <Text style={styles.moduleRowSub}>Hours, contact parameters, and info</Text>
              </View>
              <Text style={styles.arrowText}>→</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* Multi-Library Switcher Modal */}
      <Modal visible={showLibraryPicker} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Active Library</Text>
            <Text style={styles.modalSub}>
              Switch between your authorized library memberships:
            </Text>

            {memberships.map(mem => (
              <TouchableOpacity
                key={mem.libraryId}
                style={[
                  styles.libraryItemBtn,
                  mem.libraryId === libraryId && styles.activeLibraryItem
                ]}
                onPress={() => handleSwitchLibrary(mem.libraryId)}
              >
                <Text style={styles.libraryItemName}>{mem.libraryName}</Text>
                <Text style={styles.libraryItemRole}>({mem.role.toUpperCase()})</Text>
                {mem.libraryId === libraryId && <Text style={styles.checkMark}> ✓</Text>}
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setShowLibraryPicker(false)}>
              <Text style={styles.closeModalBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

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
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  librarySelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  headerLibraryName: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    maxWidth: 220
  },
  dropdownArrow: {
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: 'bold'
  },
  headerSubtext: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    letterSpacing: 0.8
  },
  iconBadgeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative'
  },
  badgeIconText: {
    fontSize: 20
  },
  redDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.error,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4
  },
  redDotText: {
    color: COLORS.surface,
    fontSize: 10,
    fontWeight: 'bold'
  },
  scrollContent: {
    padding: SPACING.md
  },
  welcomeBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  bannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs
  },
  roleBadgeText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.primary,
    backgroundColor: '#e0e7ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8
  },
  dateText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted
  },
  bannerTitle: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  bannerSub: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 4
  },
  loadingContainer: {
    paddingVertical: SPACING.xl,
    alignItems: 'center'
  },
  loadingText: {
    marginTop: SPACING.sm,
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.fontSize.sm
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between'
  },
  metricCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  metricIcon: {
    fontSize: 22,
    marginBottom: SPACING.xs
  },
  metricValue: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  metricLabel: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  metricSub: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm
  },
  actionBtn: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
    marginHorizontal: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  actionBtnIcon: {
    fontSize: 18,
    marginBottom: 4
  },
  actionBtnText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    textAlign: 'center'
  },
  moduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  moduleIconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md
  },
  moduleRowTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  moduleRowSub: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  arrowText: {
    fontSize: 18,
    color: COLORS.textMuted
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.lg
  },
  modalTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: 4
  },
  modalSub: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md
  },
  libraryItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    marginBottom: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  activeLibraryItem: {
    borderColor: COLORS.primary,
    backgroundColor: '#eff6ff'
  },
  libraryItemName: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    flex: 1
  },
  libraryItemRole: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginRight: 4
  },
  checkMark: {
    color: COLORS.primary,
    fontWeight: 'bold'
  },
  closeModalBtn: {
    marginTop: SPACING.md,
    paddingVertical: SPACING.sm,
    alignItems: 'center'
  },
  closeModalBtnText: {
    color: COLORS.error,
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  }
});
