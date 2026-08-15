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
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';
import { libraryOpsService } from '../../services/library/libraryOpsService';
import { Student } from '../../types';

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryStudentsScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'inactive'>('active');

  const libraryId = session?.libraryId || '';

  const loadStudents = useCallback(async () => {
    if (!libraryId) {
      setLoading(false);
      return;
    }

    try {
      const data = await libraryOpsService.getStudents(libraryId, filterTab, searchQuery);
      setStudents(data);
    } catch (err) {
      console.error("[LibraryStudentsScreen] Error loading students:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId, filterTab, searchQuery]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const onRefresh = () => {
    setRefreshing(true);
    loadStudents();
  };

  const renderStudentItem = ({ item }: { item: Student }) => {
    const isStudentActive = item.status === 'active';
    const seatText = item.seatNumber ? `#${item.seatNumber}` : 'No Seat';

    return (
      <TouchableOpacity
        style={styles.studentCard}
        onPress={() => navigation.navigate('LibraryStudentDetails', { studentId: item.id })}
      >
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{(item.name || 'S').charAt(0).toUpperCase()}</Text>
        </View>

        <View style={styles.studentInfoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.studentName}>{item.name}</Text>
            <View style={[styles.statusBadge, isStudentActive ? styles.activeBadge : styles.inactiveBadge]}>
              <Text style={[styles.statusText, isStudentActive ? styles.activeText : styles.inactiveText]}>
                {item.status ? item.status.toUpperCase() : 'ACTIVE'}
              </Text>
            </View>
          </View>

          <Text style={styles.phoneText}>📞 {item.phone || 'No phone'}</Text>
          <Text style={styles.planText}>
            Plan: {item.planName || 'Full Day'} • {seatText}
          </Text>
        </View>

        <Text style={styles.arrowText}>→</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>Student Directory</Text>
        <TouchableOpacity
          style={styles.addStudentBtn}
          onPress={() => navigation.navigate('AddStudent')}
        >
          <Text style={styles.addStudentBtnText}>+ Add Student</Text>
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, phone, seat number..."
          placeholderTextColor={COLORS.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
            <Text style={styles.clearSearchText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterTabsContainer}>
        <TouchableOpacity
          style={[styles.tabBtn, filterTab === 'active' && styles.activeTabBtn]}
          onPress={() => setFilterTab('active')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'active' && styles.activeTabBtnText]}>
            Active
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, filterTab === 'all' && styles.activeTabBtn]}
          onPress={() => setFilterTab('all')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'all' && styles.activeTabBtnText]}>
            All Students
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, filterTab === 'inactive' && styles.activeTabBtn]}
          onPress={() => setFilterTab('inactive')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'inactive' && styles.activeTabBtnText]}>
            Inactive / Left
          </Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading Student Directory...</Text>
        </View>
      ) : (
        <FlatList
          data={students}
          keyExtractor={item => item.id}
          renderItem={renderStudentItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🔍</Text>
              <Text style={styles.emptyTitle}>No Students Found</Text>
              <Text style={styles.emptySub}>
                {searchQuery ? `No results for "${searchQuery}"` : 'No registered students match this filter.'}
              </Text>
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
  addStudentBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 8
  },
  addStudentBtnText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  searchContainer: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
    position: 'relative'
  },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  clearSearchBtn: {
    position: 'absolute',
    right: 24,
    top: 18
  },
  clearSearchText: {
    color: COLORS.textMuted,
    fontSize: 16
  },
  filterTabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    backgroundColor: COLORS.background
  },
  tabBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    marginRight: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  activeTabBtn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary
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
  studentCard: {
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
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md
  },
  avatarText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  studentInfoCol: {
    flex: 1
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginRight: SPACING.xs
  },
  studentName: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    maxWidth: 160
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  activeBadge: {
    backgroundColor: '#dcfce7'
  },
  inactiveBadge: {
    backgroundColor: '#fee2e2'
  },
  statusText: {
    fontSize: 9,
    fontWeight: 'bold'
  },
  activeText: {
    color: COLORS.success
  },
  inactiveText: {
    color: COLORS.error
  },
  phoneText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  planText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted,
    marginTop: 2
  },
  arrowText: {
    fontSize: 18,
    color: COLORS.textMuted
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl
  },
  loadingText: {
    marginTop: SPACING.sm,
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.fontSize.sm
  },
  emptyContainer: {
    paddingVertical: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: SPACING.xs
  },
  emptyTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  emptySub: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center'
  }
});
