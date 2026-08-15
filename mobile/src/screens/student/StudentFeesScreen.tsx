import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  SafeAreaView
} from 'react-native';
import { useAuth } from '../../store/AuthContext';
import { studentService } from '../../services/student/studentService';
import { Bill } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../../constants/theme';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StudentStackParamList } from '../../navigation/types';

type NavigationProp = NativeStackNavigationProp<StudentStackParamList>;

export const StudentFeesScreen: React.FC = () => {
  const { session } = useAuth();
  const navigation = useNavigation<NavigationProp>();

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [bills, setBills] = useState<Bill[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'paid'>('pending');

  const libraryId = session?.libraryId || '';
  const userUid = session?.uid || '';

  const loadFeesData = useCallback(async () => {
    if (!libraryId || !userUid) {
      setLoading(false);
      return;
    }

    try {
      const stRecord = await studentService.getStudentRecord(userUid, libraryId);
      const stRecordId = stRecord?.id || null;

      const fetchedBills = await studentService.getStudentBills(userUid, stRecordId, libraryId);
      setBills(fetchedBills);
    } catch (error) {
      console.error('[StudentFeesScreen] Error loading bills:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId, userUid]);

  useEffect(() => {
    loadFeesData();
  }, [loadFeesData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadFeesData();
  };

  const pendingBills = bills.filter(b => b.status === 'unpaid' || b.status === 'pending' || b.status === 'overdue' || b.status === 'verifying' || b.status === 'rejected');
  const paidBills = bills.filter(b => b.status === 'paid');

  const totalOutstanding = pendingBills.reduce((sum, b) => sum + (b.amount || 0), 0);

  const displayedBills = activeTab === 'pending' ? pendingBills : paidBills;

  const renderBillItem = ({ item }: { item: Bill }) => {
    const isPending = item.status === 'unpaid' || item.status === 'pending' || item.status === 'overdue';
    const isVerifying = item.status === 'verifying';

    return (
      <TouchableOpacity
        style={styles.billCard}
        onPress={() => navigation.navigate('BillDetails', { billId: item.id })}
      >
        <View style={styles.billHeader}>
          <View>
            <Text style={styles.billNumberText}>{item.billNumber || `BILL-${item.id.substring(0, 6).toUpperCase()}`}</Text>
            <Text style={styles.billingPeriodText}>{item.billingMonth || item.billingPeriod || 'Library Membership Fee'}</Text>
          </View>

          <View style={[styles.statusBadge, getStatusBadgeStyle(item.status)]}>
            <Text style={[styles.statusBadgeText, getStatusTextStyle(item.status)]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.billFooter}>
          <View>
            <Text style={styles.amountLabel}>AMOUNT</Text>
            <Text style={styles.amountValue}>₹{item.amount}</Text>
          </View>

          {isPending ? (
            <TouchableOpacity
              style={styles.payButton}
              onPress={() => navigation.navigate('Payment', { billId: item.id, amount: item.amount, billNumber: item.billNumber })}
            >
              <Text style={styles.payButtonText}>Pay Now</Text>
            </TouchableOpacity>
          ) : isVerifying ? (
            <Text style={styles.verifyingText}>Verification Pending</Text>
          ) : (
            <TouchableOpacity
              style={styles.viewDetailsBtn}
              onPress={() => navigation.navigate('BillDetails', { billId: item.id })}
            >
              <Text style={styles.viewDetailsBtnText}>Receipt & Details →</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Dues & Invoices...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={displayedBills}
        keyExtractor={(item) => item.id}
        renderItem={renderBillItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
        ListHeaderComponent={
          <>
            <View style={styles.titleBanner}>
              <Text style={styles.screenTitle}>Fees & Invoices</Text>
              <Text style={styles.screenSubtitle}>Manage your library dues and payment history</Text>
            </View>

            {/* Total Outstanding Card */}
            <View style={styles.summaryCard}>
              <View>
                <Text style={styles.summaryLabel}>TOTAL OUTSTANDING DUES</Text>
                <Text style={styles.summaryAmount}>₹{totalOutstanding}</Text>
              </View>
              <TouchableOpacity
                style={styles.historyBtn}
                onPress={() => navigation.navigate('PaymentHistory')}
              >
                <Text style={styles.historyBtnText}>Payment Log</Text>
              </TouchableOpacity>
            </View>

            {/* Tab Selector */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tabButton, activeTab === 'pending' && styles.activeTabButton]}
                onPress={() => setActiveTab('pending')}
              >
                <Text style={[styles.tabText, activeTab === 'pending' && styles.activeTabText]}>
                  Pending ({pendingBills.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabButton, activeTab === 'paid' && styles.activeTabButton]}
                onPress={() => setActiveTab('paid')}
              >
                <Text style={[styles.tabText, activeTab === 'paid' && styles.activeTabText]}>
                  Paid History ({paidBills.length})
                </Text>
              </TouchableOpacity>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>💳</Text>
            <Text style={styles.emptyText}>
              {activeTab === 'pending'
                ? 'No pending dues! You are all caught up.'
                : 'No paid invoices recorded yet.'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

function getStatusBadgeStyle(status: string) {
  switch (status) {
    case 'paid':
      return { backgroundColor: '#dcfce7' };
    case 'overdue':
    case 'rejected':
    case 'failed':
      return { backgroundColor: '#fee2e2' };
    case 'verifying':
    case 'processing':
      return { backgroundColor: '#fef3c7' };
    default:
      return { backgroundColor: '#e0e7ff' };
  }
}

function getStatusTextStyle(status: string) {
  switch (status) {
    case 'paid':
      return { color: COLORS.success };
    case 'overdue':
    case 'rejected':
    case 'failed':
      return { color: COLORS.error };
    case 'verifying':
    case 'processing':
      return { color: COLORS.warning };
    default:
      return { color: COLORS.primary };
  }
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
  summaryCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: SPACING.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
    ...SHADOWS.medium
  },
  summaryLabel: {
    color: '#93c5fd',
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  summaryAmount: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.title,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    marginTop: SPACING.xs
  },
  historyBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 8
  },
  historyBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    fontSize: TYPOGRAPHY.fontSize.sm
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    padding: 3,
    marginBottom: SPACING.md
  },
  tabButton: {
    flex: 1,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    borderRadius: 6
  },
  activeTabButton: {
    backgroundColor: COLORS.surface,
    ...SHADOWS.small
  },
  tabText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.medium,
    color: COLORS.textSecondary
  },
  activeTabText: {
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  billCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  billHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md
  },
  billNumberText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  billingPeriodText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: 12
  },
  statusBadgeText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  billFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    marginTop: SPACING.xs
  },
  amountLabel: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted
  },
  amountValue: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  payButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 8
  },
  payButtonText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.sm
  },
  verifyingText: {
    color: COLORS.warning,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    fontSize: TYPOGRAPHY.fontSize.sm
  },
  viewDetailsBtn: {
    paddingVertical: SPACING.xs
  },
  viewDetailsBtnText: {
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    fontSize: TYPOGRAPHY.fontSize.sm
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
    fontSize: TYPOGRAPHY.fontSize.md,
    textAlign: 'center'
  }
});
