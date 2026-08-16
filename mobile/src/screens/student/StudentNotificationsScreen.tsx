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
import { NotificationItem } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS, ROUNDNESS } from '../../constants/theme';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StudentStackParamList } from '../../navigation/types';

type NavigationProp = NativeStackNavigationProp<StudentStackParamList>;

export const StudentNotificationsScreen: React.FC = () => {
  const { session } = useAuth();
  const navigation = useNavigation<NavigationProp>();

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const libraryId = session?.libraryId || '';
  const userUid = session?.uid || '';

  const loadNotifications = useCallback(async () => {
    if (!libraryId || !userUid) {
      setLoading(false);
      return;
    }

    try {
      const list = await studentService.getNotifications(userUid, libraryId);
      setNotifications(list);
    } catch (err) {
      console.error('[StudentNotificationsScreen] Error loading notifications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId, userUid]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const onRefresh = () => {
    setRefreshing(true);
    loadNotifications();
  };

  const handleMarkAllRead = async () => {
    await studentService.markAllNotificationsAsRead(notifications);
    await loadNotifications();
  };

  const handleNotificationPress = async (item: NotificationItem) => {
    if (!item.read) {
      await studentService.markNotificationAsRead(item.id);
      setNotifications(prev => prev.map(n => n.id === item.id ? { ...n, read: true } : n));
    }

    if (item.targetId || item.link) {
      const targetId = item.targetId || item.link;
      if (item.type === 'bill' || item.type === 'fee_due') {
        navigation.navigate('BillDetails', { billId: targetId! });
      } else {
        navigation.navigate('NotificationDetails', { notificationId: item.id });
      }
    } else {
      navigation.navigate('NotificationDetails', { notificationId: item.id });
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const renderNotificationItem = ({ item }: { item: NotificationItem }) => {
    return (
      <TouchableOpacity
        style={[styles.card, !item.read && styles.unreadCard]}
        onPress={() => handleNotificationPress(item)}
      >
        <View style={styles.cardRow}>
          <Text style={styles.typeIcon}>{getIconForType(item.type)}</Text>
          <View style={styles.contentBlock}>
            <View style={styles.titleRow}>
              <Text style={[styles.titleText, !item.read && styles.unreadTitle]}>{item.title}</Text>
              {!item.read && <View style={styles.unreadDot} />}
            </View>
            <Text style={styles.messageText}>{item.message}</Text>
            <Text style={styles.timeText}>{formatDate(item.createdAt || item.created_at)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Notifications...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerBar}>
        <TouchableOpacity
          onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('StudentHomeTab' as any);
            }
          }}
          style={styles.headerBackBtn}
        >
          <Text style={styles.headerBackText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={{ width: 60 }} />
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        renderItem={renderNotificationItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
        ListHeaderComponent={
          <>
            <View style={styles.headerRow}>
              <View>
                <Text style={styles.screenSubtitle}>
                  {unreadCount > 0 ? `${unreadCount} unread update(s)` : 'All caught up!'}
                </Text>
              </View>

              {unreadCount > 0 && (
                <TouchableOpacity style={styles.markReadBtn} onPress={handleMarkAllRead}>
                  <Text style={styles.markReadBtnText}>Mark all read</Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🔔</Text>
            <Text style={styles.emptyText}>No notifications yet.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

function getIconForType(type: string): string {
  switch (type) {
    case 'bill':
    case 'fee_due':
    case 'payment':
      return '💳';
    case 'attendance':
      return '📅';
    case 'seat_assigned':
      return '🪑';
    default:
      return '📢';
  }
}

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
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  headerBackBtn: {
    paddingVertical: SPACING.xs,
    paddingRight: SPACING.sm
  },
  headerBackText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.fontWeight.medium
  },
  headerTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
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
  listContent: {
    padding: SPACING.md
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    marginTop: 2
  },
  markReadBtn: {
    backgroundColor: '#e0e7ff',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: ROUNDNESS.sm
  },
  markReadBtnText: {
    color: COLORS.primary,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: ROUNDNESS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  unreadCard: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe'
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start'
  },
  typeIcon: {
    fontSize: 24,
    marginRight: SPACING.md
  },
  contentBlock: {
    flex: 1
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  titleText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    color: COLORS.textPrimary
  },
  unreadTitle: {
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.primary
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary
  },
  messageText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    marginVertical: 4
  },
  timeText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted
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
    fontSize: TYPOGRAPHY.fontSize.md
  }
});
