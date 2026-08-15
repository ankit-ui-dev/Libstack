import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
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

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryFeesScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [bills, setBills] = useState<Bill[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'verifying' | 'paid' | 'all'>('pending');

  const loadBills = useCallback(async () => {
    if (!libraryId) {
      setLoading(false);
      return;
    }

    try {
      const list = await libraryOpsService.getBills(libraryId, activeTab);
      setBills(list);
    } catch (err) {
      console.error("[LibraryFeesScreen] Error loading bills:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId, activeTab]);

  useEffect(() => {
    loadBills();
  }, [loadBills]);

  const onRefresh = () => {
    setRefreshing(true);
    loadBills();
  };

  const renderBillItem = ({ item }: { item: Bill }) => {
    const isPaid = item.status === 'paid';
    const isVerifying = item.status === 'verifying';

    return (
      <TouchableOpacity
        style={styles.billCard}
        onPress={() => navigation.navigate('LibraryBillDetails', { billId: item.id })}
      >
        <View style={styles.billHeader}>
          <Text style={styles.studentNameText}>{item.studentName || 'Student'}</Text>
          <Text style={styles.amountText}>₹{(item.amount || 0).toLocaleString()}</Text>
        </View>

        <View style={styles.billFooter}>
          <Text style={styles.billNumberText}>{item.billNumber || 'INVOICE'}</Text>

          <View style={[
            styles.statusBadge,
            isPaid ? styles.paidBadge : isVerifying ? styles.verifyingBadge : styles.pendingBadge
          ]}>
            <Text style={[
              styles.statusText,
              isPaid ? styles.paidText : isVerifying ? styles.verifyingText : styles.pendingText
            ]}>
              {(item.status || 'pending').toUpperCase()}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>Fee Collection</Text>
        <TouchableOpacity
          style={styles.createBillBtn}
          onPress={() => navigation.navigate('CreateBill', {})}
        >
          <Text style={styles.createBillBtnText}>+ Issue Bill</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'pending' && styles.activeTabBtn]}
          onPress={() => setActiveTab('pending')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'pending' && styles.activeTabBtnText]}>
            Unpaid Dues
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'verifying' && styles.activeTabBtn]}
          onPress={() => setActiveTab('verifying')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'verifying' && styles.activeTabBtnText]}>
            Needs Verification
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'paid' && styles.activeTabBtn]}
          onPress={() => setActiveTab('paid')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'paid' && styles.activeTabBtnText]}>
            Paid History
          </Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Fetching Billing Records...</Text>
        </View>
      ) : (
        <FlatList
          data={bills}
          keyExtractor={item => item.id}
          renderItem={renderBillItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>💳</Text>
              <Text style={styles.emptyTitle}>No Bills Found</Text>
              <Text style={styles.emptySub}>No bills found in this billing tab.</Text>
            </View>
          }
        />
      )}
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
  createBillBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 8
  },
  createBillBtnText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  tabBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 16,
    marginRight: SPACING.xs,
    backgroundColor: COLORS.background
  },
  activeTabBtn: {
    backgroundColor: COLORS.primary
  },
  tabBtnText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    fontWeight: TYPOGRAPHY.fontWeight.medium
  },
  activeTabBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  listContent: {
    padding: SPACING.md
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
    alignItems: 'center',
    marginBottom: SPACING.xs
  },
  studentNameText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  amountText: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  billFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  billNumberText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6
  },
  paidBadge: {
    backgroundColor: '#dcfce7'
  },
  verifyingBadge: {
    backgroundColor: '#fef3c7'
  },
  pendingBadge: {
    backgroundColor: '#fee2e2'
  },
  statusText: {
    fontSize: 9,
    fontWeight: 'bold'
  },
  paidText: {
    color: COLORS.success
  },
  verifyingText: {
    color: '#d97706'
  },
  pendingText: {
    color: COLORS.error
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
  }
});
