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
import { Bill } from '../../types';

type RouteProps = RouteProp<LibraryStackParamList, 'LibraryBillDetails'>;
type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryBillDetailsScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();

  const { billId } = route.params;
  const libraryId = session?.libraryId || '';
  const userUid = session?.uid || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [bill, setBill] = useState<Bill | null>(null);

  const loadBill = useCallback(async () => {
    if (!libraryId || !billId) {
      setLoading(false);
      return;
    }

    try {
      const data = await libraryOpsService.getBillDetails(libraryId, billId);
      setBill(data);
    } catch (err) {
      console.error("[LibraryBillDetailsScreen] Error loading bill:", err);
      Alert.alert("Error", "Unable to load bill details.");
    } finally {
      setLoading(false);
    }
  }, [libraryId, billId]);

  useEffect(() => {
    loadBill();
  }, [loadBill]);

  const handleVerify = () => {
    Alert.alert(
      "Confirm Payment Verification",
      `Are you sure you want to mark this bill of ₹${bill?.amount} as PAID?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Verify & Mark Paid",
          onPress: async () => {
            try {
              setSubmitting(true);
              await libraryOpsService.verifyPayment(libraryId, billId, userUid, 'manual');
              Alert.alert("Success", "Payment verified and bill marked as paid.");
              loadBill();
            } catch (err: any) {
              Alert.alert("Verification Error", err.message || "Failed to verify payment.");
            } finally {
              setSubmitting(false);
            }
          }
        }
      ]
    );
  };

  const handleReject = () => {
    Alert.prompt(
      "Reject Payment",
      "Please enter the rejection reason for the student:",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reject",
          style: "destructive",
          onPress: async (reason?: string) => {
            if (!reason || !reason.trim()) {
              Alert.alert("Error", "Rejection reason is required.");
              return;
            }
            try {
              setSubmitting(true);
              await libraryOpsService.rejectPayment(libraryId, billId, reason.trim());
              Alert.alert("Rejected", "Payment mark rejected.");
              loadBill();
            } catch (err: any) {
              Alert.alert("Error", err.message || "Failed to reject payment.");
            } finally {
              setSubmitting(false);
            }
          }
        }
      ],
      'plain-text'
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Bill Record...</Text>
      </SafeAreaView>
    );
  }

  if (!bill) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.errorText}>Bill record not found.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>← Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isPaid = bill.status === 'paid';

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
          <Text style={styles.headerBackText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bill Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Bill Overview Card */}
        <View style={styles.overviewCard}>
          <Text style={styles.billNumber}>{bill.billNumber || 'INVOICE'}</Text>
          <Text style={styles.amountDisplay}>₹{(bill.amount || 0).toLocaleString()}</Text>
          <View style={[styles.statusTag, isPaid ? styles.paidTag : styles.unpaidTag]}>
            <Text style={[styles.statusTagText, isPaid ? styles.paidTagText : styles.unpaidTagText]}>
              {(bill.status || 'pending').toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Breakdown Card */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionHeading}>Invoice Information</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Student Name</Text>
            <Text style={styles.infoValue}>{bill.studentName || 'Student'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Billing Period</Text>
            <Text style={styles.infoValue}>{bill.billingMonth || 'Current Month'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Created Date</Text>
            <Text style={styles.infoValue}>{formatDate(bill.createdAt)}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Due Date</Text>
            <Text style={[styles.infoValue, { color: COLORS.error }]}>{formatDate(bill.dueDate)}</Text>
          </View>

          {bill.transactionId && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Txn Ref ID</Text>
              <Text style={styles.infoValue}>{bill.transactionId}</Text>
            </View>
          )}

          {bill.rejectionReason && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Rejection Reason</Text>
              <Text style={[styles.infoValue, { color: COLORS.error }]}>{bill.rejectionReason}</Text>
            </View>
          )}
        </View>

        {/* Verification Actions for Staff/Admin */}
        {!isPaid ? (
          <View style={styles.actionCard}>
            <Text style={styles.sectionHeading}>Payment Verification Actions</Text>
            <Text style={styles.actionSubtext}>
              Verify payment if received via cash, UPI, or manual bank transfer.
            </Text>

            <TouchableOpacity
              style={styles.verifyBtn}
              onPress={handleVerify}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.surface} />
              ) : (
                <Text style={styles.verifyBtnText}>✓ Verify & Collect Payment</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.rejectBtn}
              onPress={handleReject}
              disabled={submitting}
            >
              <Text style={styles.rejectBtnText}>✕ Reject / Mark Failed</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.paidConfirmationCard}>
            <Text style={styles.paidTitle}>✓ Payment Settled</Text>
            <Text style={styles.paidSub}>Paid on {formatDate(bill.paidAt || bill.createdAt)}</Text>
          </View>
        )}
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
  scrollContent: {
    padding: SPACING.md
  },
  overviewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  billNumber: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted,
    fontWeight: 'bold',
    letterSpacing: 1
  },
  amountDisplay: {
    fontSize: TYPOGRAPHY.fontSize.xxl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginVertical: SPACING.xs
  },
  statusTag: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: 12
  },
  paidTag: {
    backgroundColor: '#dcfce7'
  },
  unpaidTag: {
    backgroundColor: '#fee2e2'
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: 'bold'
  },
  paidTagText: {
    color: COLORS.success
  },
  unpaidTagText: {
    color: COLORS.error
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
  actionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  actionSubtext: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md
  },
  verifyBtn: {
    backgroundColor: COLORS.success,
    paddingVertical: SPACING.md,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: SPACING.sm
  },
  verifyBtnText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  rejectBtn: {
    backgroundColor: COLORS.background,
    paddingVertical: SPACING.md,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.error
  },
  rejectBtnText: {
    color: COLORS.error,
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  paidConfirmationCard: {
    backgroundColor: '#dcfce7',
    borderRadius: 12,
    padding: SPACING.md,
    alignItems: 'center',
    marginBottom: SPACING.xl,
    borderWidth: 1,
    borderColor: '#bbf7d0'
  },
  paidTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.success
  },
  paidSub: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2
  }
});
