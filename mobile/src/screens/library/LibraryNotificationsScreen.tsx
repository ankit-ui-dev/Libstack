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
import { COLORS, SHADOWS, SPACING, TYPOGRAPHY, ROUNDNESS } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';
import { libraryOpsService } from '../../services/library/libraryOpsService';
import { LibraryNotification } from '../../types';
import { AppHeader } from '../../components/common/AppHeader';

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryNotificationsScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<LibraryNotification[]>([]);

  // Send Notice Modal
  const [showSendModal, setShowSendModal] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadNotices = useCallback(async () => {
    if (!libraryId) {
      setLoading(false);
      return;
    }

    try {
      const list = await libraryOpsService.getLibraryNotifications(libraryId);
      setNotifications(list);
    } catch (err) {
      console.error("[LibraryNotificationsScreen] Error loading notifications:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  const onRefresh = () => {
    setRefreshing(true);
    loadNotices();
  };

  const handleSendBroadcast = async () => {
    if (!title.trim() || !message.trim()) {
      Alert.alert("Validation Error", "Please fill in title and message.");
      return;
    }

    try {
      setSubmitting(true);
      await libraryOpsService.sendBroadcastNotification(libraryId, title.trim(), message.trim());
      Alert.alert("Success", "Notice broadcasted to all active library students!");
      setShowSendModal(false);
      setTitle('');
      setMessage('');
      loadNotices();
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to broadcast notice.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderNoticeItem = ({ item }: { item: LibraryNotification }) => {
    return (
      <View style={styles.noticeCard}>
        <View style={styles.noticeHeader}>
          <Text style={styles.noticeTitle}>{item.title}</Text>
          <Text style={styles.noticeTime}>{formatDate(item.createdAt)}</Text>
        </View>
        <Text style={styles.noticeBody}>{item.message}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
          <Text style={styles.headerBackText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notices & Alerts</Text>
        <TouchableOpacity style={styles.sendBtn} onPress={() => setShowSendModal(true)}>
          <Text style={styles.sendBtnText}>+ New</Text>
        </TouchableOpacity>
      </View>

      {/* Notice List */}
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Fetching Notices...</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={item => item.id}
          renderItem={renderNoticeItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📢</Text>
              <Text style={styles.emptyTitle}>No Notices Published</Text>
              <Text style={styles.emptySub}>No library announcements have been published yet.</Text>
            </View>
          }
        />
      )}

      {/* Broadcast Modal */}
      <Modal visible={showSendModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Broadcast Notice</Text>
              <TouchableOpacity onPress={() => setShowSendModal(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Notice Title *</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Holiday Announcement"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.fieldLabel}>Message Content *</Text>
            <TextInput
              style={[styles.textInput, { height: 90 }]}
              placeholder="e.g. The library will remain closed tomorrow..."
              multiline
              value={message}
              onChangeText={setMessage}
            />

            <TouchableOpacity
              style={styles.submitModalBtn}
              onPress={handleSendBroadcast}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.surface} />
              ) : (
                <Text style={styles.submitModalBtnText}>Broadcast Notice</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

function formatDate(timestamp: any): string {
  if (!timestamp) return 'Just now';
  if (timestamp.toDate) {
    return timestamp.toDate().toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  const date = new Date(timestamp);
  return isNaN(date.getTime()) ? 'Just now' : date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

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
  sendBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: ROUNDNESS.sm
  },
  sendBtnText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  listContent: {
    padding: SPACING.md
  },
  noticeCard: {
    backgroundColor: COLORS.surface,
    borderRadius: ROUNDNESS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  noticeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs
  },
  noticeTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs
  },
  noticeTime: {
    fontSize: 10,
    color: COLORS.textMuted
  },
  noticeBody: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    lineHeight: 18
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
    borderTopLeftRadius: ROUNDNESS.lg,
    borderTopRightRadius: ROUNDNESS.lg,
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
    borderRadius: ROUNDNESS.sm,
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
    borderRadius: ROUNDNESS.sm,
    alignItems: 'center',
    marginTop: SPACING.md
  },
  submitModalBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.sm
  }
});
