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
import { Inquiry } from '../../types';

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryInquiriesScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'converted' | 'closed' | 'all'>('pending');

  // Add Inquiry Modal
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadInquiries = useCallback(async () => {
    if (!libraryId) {
      setLoading(false);
      return;
    }

    try {
      const list = await libraryOpsService.getInquiries(libraryId, activeTab);
      setInquiries(list);
    } catch (err) {
      console.error("[LibraryInquiriesScreen] Error loading inquiries:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId, activeTab]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const onRefresh = () => {
    setRefreshing(true);
    loadInquiries();
  };

  const handleCreateInquiry = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert("Validation Error", "Please provide lead name and phone number.");
      return;
    }

    try {
      setSubmitting(true);
      await libraryOpsService.addInquiry(libraryId, {
        name: name.trim(),
        phone: phone.trim(),
        notes: notes.trim()
      });
      Alert.alert("Success", "Inquiry registered.");
      setShowAddModal(false);
      setName('');
      setPhone('');
      setNotes('');
      loadInquiries();
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to create inquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = (inquiry: Inquiry, newStatus: 'pending' | 'converted' | 'closed') => {
    Alert.alert(
      "Update Lead Status",
      `Mark ${inquiry.name}'s inquiry as ${newStatus.toUpperCase()}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setLoading(true);
              await libraryOpsService.updateInquiryStatus(libraryId, inquiry.id, newStatus);
              loadInquiries();
            } catch (err: any) {
              Alert.alert("Error", err.message || "Unable to update status.");
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const renderInquiryItem = ({ item }: { item: Inquiry }) => {
    return (
      <View style={styles.inquiryCard}>
        <View style={styles.inquiryHeader}>
          <Text style={styles.leadName}>{item.name}</Text>
          <View style={[
            styles.statusBadge,
            item.status === 'converted' ? styles.convertedBadge : item.status === 'closed' ? styles.closedBadge : styles.pendingBadge
          ]}>
            <Text style={[
              styles.statusText,
              item.status === 'converted' ? styles.convertedText : item.status === 'closed' ? styles.closedText : styles.pendingText
            ]}>
              {(item.status || 'pending').toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={styles.phoneText}>📞 {item.phone}</Text>
        {item.notes ? <Text style={styles.notesText}>Note: {item.notes}</Text> : null}

        {item.status === 'pending' || item.status === 'new' ? (
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.statusBtn, { backgroundColor: '#dcfce7' }]}
              onPress={() => handleUpdateStatus(item, 'converted')}
            >
              <Text style={[styles.statusBtnText, { color: COLORS.success }]}>Convert</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.statusBtn, { backgroundColor: '#fee2e2' }]}
              onPress={() => handleUpdateStatus(item, 'closed')}
            >
              <Text style={[styles.statusBtnText, { color: COLORS.error }]}>Close</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
          <Text style={styles.headerBackText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Leads & Inquiries</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setShowAddModal(true)}
        >
          <Text style={styles.addBtnText}>+ New Lead</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'pending' && styles.activeTabBtn]}
          onPress={() => setActiveTab('pending')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'pending' && styles.activeTabBtnText]}>
            Pending
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'converted' && styles.activeTabBtn]}
          onPress={() => setActiveTab('converted')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'converted' && styles.activeTabBtnText]}>
            Converted
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'closed' && styles.activeTabBtn]}
          onPress={() => setActiveTab('closed')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'closed' && styles.activeTabBtnText]}>
            Closed
          </Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Fetching Inquiry Records...</Text>
        </View>
      ) : (
        <FlatList
          data={inquiries}
          keyExtractor={item => item.id}
          renderItem={renderInquiryItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyTitle}>No Inquiries Found</Text>
              <Text style={styles.emptySub}>No prospect inquiries in this category.</Text>
            </View>
          }
        />
      )}

      {/* Add Lead Modal */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Prospect Inquiry</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Lead Name *</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Ankit Verma"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.fieldLabel}>Phone Number *</Text>
            <TextInput
              style={styles.textInput}
              placeholder="10-digit mobile"
              keyboardType="phone-pad"
              maxLength={10}
              value={phone}
              onChangeText={setPhone}
            />

            <Text style={styles.fieldLabel}>Notes / Requirements</Text>
            <TextInput
              style={[styles.textInput, { height: 60 }]}
              placeholder="e.g. Asking for Evening slot pricing"
              multiline
              value={notes}
              onChangeText={setNotes}
            />

            <TouchableOpacity
              style={styles.submitModalBtn}
              onPress={handleCreateInquiry}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.surface} />
              ) : (
                <Text style={styles.submitModalBtnText}>Save Lead</Text>
              )}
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
  addBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 8
  },
  addBtnText: {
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
  inquiryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  inquiryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  leadName: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  phoneText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: 4
  },
  notesText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted,
    marginBottom: SPACING.xs
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6
  },
  convertedBadge: {
    backgroundColor: '#dcfce7'
  },
  closedBadge: {
    backgroundColor: '#fee2e2'
  },
  pendingBadge: {
    backgroundColor: '#eff6ff'
  },
  statusText: {
    fontSize: 9,
    fontWeight: 'bold'
  },
  convertedText: {
    color: COLORS.success
  },
  closedText: {
    color: COLORS.error
  },
  pendingText: {
    color: COLORS.primary
  },
  actionsRow: {
    flexDirection: 'row',
    marginTop: SPACING.xs
  },
  statusBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 6,
    marginRight: SPACING.xs
  },
  statusBtnText: {
    fontSize: 10,
    fontWeight: 'bold'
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
    marginBottom: SPACING.md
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
  fieldLabel: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textSecondary,
    marginBottom: 4,
    marginTop: SPACING.xs
  },
  textInput: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.xs
  },
  submitModalBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: SPACING.md
  },
  submitModalBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.sm
  }
});
