import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView
} from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { studentService } from '../../services/student/studentService';
import { Bill } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../../constants/theme';
import { StudentStackParamList } from '../../navigation/types';

type RouteProps = RouteProp<StudentStackParamList, 'BillDetails'>;
type NavigationProps = NativeStackNavigationProp<StudentStackParamList>;

export const BillDetailsScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProps>();
  const { billId } = route.params;

  const [loading, setLoading] = useState<boolean>(true);
  const [bill, setBill] = useState<Bill | null>(null);

  useEffect(() => {
    async function loadBill() {
      if (!billId) return;
      try {
        const fetched = await studentService.getBillById(billId);
        setBill(fetched);
      } catch (err) {
        console.error('[BillDetailsScreen] Error loading bill:', err);
      } finally {
        setLoading(false);
      }
    }
    loadBill();
  }, [billId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Bill Details...</Text>
      </SafeAreaView>
    );
  }

  if (!bill) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text style={styles.errorText}>Bill not found or has been removed.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isPending = bill.status === 'unpaid' || bill.status === 'pending' || bill.status === 'overdue';

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.topBarBack}>
          <Text style={styles.topBarBackText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Invoice Details</Text>
        <View style={{ width: 50 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Invoice Card */}
        <View style={styles.invoiceCard}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.billNumber}>{bill.billNumber || `INV-${bill.id.substring(0, 8).toUpperCase()}`}</Text>
              <Text style={styles.billSubtitle}>{bill.billingMonth || bill.billingPeriod || 'Library Dues'}</Text>
            </View>
            <View style={[styles.statusTag, getStatusTagStyle(bill.status)]}>
              <Text style={styles.statusTagText}>{bill.status.toUpperCase()}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Details Table */}
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Student Name</Text>
            <Text style={styles.infoValue}>{bill.studentName || 'Library Member'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Issue Date</Text>
            <Text style={styles.infoValue}>{formatDate(bill.createdAt)}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Due Date</Text>
            <Text style={styles.infoValue}>{bill.dueDate ? formatDate(bill.dueDate) : 'Immediate'}</Text>
          </View>

          {bill.paidAt && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Paid At</Text>
              <Text style={styles.infoValue}>{formatDate(bill.paidAt)}</Text>
            </View>
          )}

          {bill.rejectionReason && (
            <View style={styles.rejectionBox}>
              <Text style={styles.rejectionTitle}>Note / Reason:</Text>
              <Text style={styles.rejectionText}>{bill.rejectionReason}</Text>
            </View>
          )}

          <View style={styles.divider} />

          {/* Summary Row */}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Payable</Text>
            <Text style={styles.totalValue}>₹{bill.amount}</Text>
          </View>

          {isPending && (
            <TouchableOpacity
              style={styles.payBtn}
              onPress={() => navigation.navigate('Payment', { billId: bill.id, amount: bill.amount, billNumber: bill.billNumber })}
            >
              <Text style={styles.payBtnText}>Proceed to Secure Payment</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

function getStatusTagStyle(status: string) {
  switch (status) {
    case 'paid':
      return { backgroundColor: '#dcfce7' };
    case 'overdue':
    case 'rejected':
    case 'failed':
      return { backgroundColor: '#fee2e2' };
    default:
      return { backgroundColor: '#fef3c7' };
  }
}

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
  errorText: {
    color: COLORS.error,
    fontSize: TYPOGRAPHY.fontSize.md,
    marginBottom: SPACING.md
  },
  backBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: 8
  },
  backBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  topBarBack: {
    paddingVertical: SPACING.xs
  },
  topBarBackText: {
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.md
  },
  topBarTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  scrollContent: {
    padding: SPACING.md
  },
  invoiceCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.medium
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start'
  },
  billNumber: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  billSubtitle: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  statusTag: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: 12
  },
  statusTagText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.md
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm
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
  rejectionBox: {
    backgroundColor: '#fff1f2',
    padding: SPACING.sm,
    borderRadius: 8,
    marginTop: SPACING.xs,
    borderColor: '#fecdd3',
    borderWidth: 1
  },
  rejectionTitle: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.error
  },
  rejectionText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textPrimary,
    marginTop: 2
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg
  },
  totalLabel: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  totalValue: {
    fontSize: TYPOGRAPHY.fontSize.xxl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.primary
  },
  payBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: 10,
    alignItems: 'center'
  },
  payBtnText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  }
});
