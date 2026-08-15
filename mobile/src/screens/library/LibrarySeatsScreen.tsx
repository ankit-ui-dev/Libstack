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
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';
import { libraryOpsService } from '../../services/library/libraryOpsService';
import { Seat, Student } from '../../types';

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibrarySeatsScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'available' | 'occupied'>('all');

  // Modal State
  const [selectedSeat, setSelectedSeat] = useState<Seat | null>(null);
  const [selectedStudentForAssign, setSelectedStudentForAssign] = useState<string>('');
  const [assigning, setAssigning] = useState<boolean>(false);

  const loadSeatData = useCallback(async () => {
    if (!libraryId) {
      setLoading(false);
      return;
    }

    try {
      const [seatList, studentList] = await Promise.all([
        libraryOpsService.getSeats(libraryId),
        libraryOpsService.getStudents(libraryId, 'active')
      ]);
      setSeats(seatList);
      setStudents(studentList);
    } catch (err) {
      console.error("[LibrarySeatsScreen] Error loading seats:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [libraryId]);

  useEffect(() => {
    loadSeatData();
  }, [loadSeatData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadSeatData();
  };

  const filteredSeats = seats.filter(s => {
    if (filterMode === 'available') return !s.isOccupied;
    if (filterMode === 'occupied') return s.isOccupied;
    return true;
  });

  const occupiedCount = seats.filter(s => s.isOccupied).length;
  const availableCount = seats.length - occupiedCount;

  const handleSeatPress = (seat: Seat) => {
    setSelectedSeat(seat);
    setSelectedStudentForAssign('');
  };

  const handleAssignSeatSubmit = async () => {
    if (!selectedSeat || !selectedStudentForAssign) {
      Alert.alert("Selection Required", "Please select an active student to assign to this seat.");
      return;
    }

    const st = students.find(s => s.id === selectedStudentForAssign);

    try {
      setAssigning(true);
      await libraryOpsService.assignSeat(
        libraryId,
        selectedSeat.seatNumber,
        selectedStudentForAssign,
        st?.name
      );
      Alert.alert("Success", `Seat #${selectedSeat.seatNumber} assigned to ${st?.name || 'student'}.`);
      setSelectedSeat(null);
      loadSeatData();
    } catch (err: any) {
      console.error("[LibrarySeatsScreen] Assign seat error:", err);
      Alert.alert("Assignment Error", err.message || "Failed to assign seat.");
    } finally {
      setAssigning(false);
    }
  };

  const handleReleaseSeatSubmit = async () => {
    if (!selectedSeat) return;

    Alert.alert(
      "Confirm Release",
      `Are you sure you want to release Seat #${selectedSeat.seatNumber}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Release Seat",
          style: "destructive",
          onPress: async () => {
            try {
              setAssigning(true);
              await libraryOpsService.releaseSeat(
                libraryId,
                selectedSeat.seatNumber,
                selectedSeat.assignedStudentUid
              );
              Alert.alert("Success", `Seat #${selectedSeat.seatNumber} is now available.`);
              setSelectedSeat(null);
              loadSeatData();
            } catch (err: any) {
              Alert.alert("Error", err.message || "Failed to release seat.");
            } finally {
              setAssigning(false);
            }
          }
        }
      ]
    );
  };

  const renderSeatBox = ({ item }: { item: Seat }) => {
    const isOccupied = item.isOccupied;

    return (
      <TouchableOpacity
        style={[
          styles.seatBox,
          isOccupied ? styles.occupiedSeatBox : styles.availableSeatBox
        ]}
        onPress={() => handleSeatPress(item)}
      >
        <Text style={[styles.seatNumberText, isOccupied ? styles.occupiedSeatText : styles.availableSeatText]}>
          #{item.seatNumber}
        </Text>
        <Text style={[styles.seatStatusText, isOccupied ? styles.occupiedSeatSubText : styles.availableSeatSubText]}>
          {isOccupied ? (item.assignedStudentName || 'Occupied') : 'Available'}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>Seat Allocation</Text>
        <TouchableOpacity style={styles.refreshIconBtn} onPress={onRefresh}>
          <Text style={styles.refreshIconText}>🔄</Text>
        </TouchableOpacity>
      </View>

      {/* Summary Counter Banner */}
      <View style={styles.summaryRow}>
        <TouchableOpacity 
          style={[styles.summaryBox, filterMode === 'all' && styles.activeSummaryBox]}
          onPress={() => setFilterMode('all')}
        >
          <Text style={styles.summaryValue}>{seats.length}</Text>
          <Text style={styles.summaryLabel}>Total Seats</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.summaryBox, filterMode === 'occupied' && styles.activeSummaryBox]}
          onPress={() => setFilterMode('occupied')}
        >
          <Text style={[styles.summaryValue, { color: COLORS.primary }]}>{occupiedCount}</Text>
          <Text style={styles.summaryLabel}>Occupied</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.summaryBox, filterMode === 'available' && styles.activeSummaryBox]}
          onPress={() => setFilterMode('available')}
        >
          <Text style={[styles.summaryValue, { color: COLORS.success }]}>{availableCount}</Text>
          <Text style={styles.summaryLabel}>Available</Text>
        </TouchableOpacity>
      </View>

      {/* Seat Grid */}
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading Seat Layout...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredSeats}
          keyExtractor={item => item.id}
          renderItem={renderSeatBox}
          numColumns={4}
          contentContainerStyle={styles.gridContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No Seats Found</Text>
              <Text style={styles.emptySub}>No seats match the selected filter.</Text>
            </View>
          }
        />
      )}

      {/* Seat Management Modal */}
      <Modal visible={!!selectedSeat} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seat #{selectedSeat?.seatNumber}</Text>
              <TouchableOpacity onPress={() => setSelectedSeat(null)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.modalStatusLabel}>
                Current Status:{' '}
                <Text style={{ fontWeight: 'bold', color: selectedSeat?.isOccupied ? COLORS.primary : COLORS.success }}>
                  {selectedSeat?.isOccupied ? 'OCCUPIED' : 'AVAILABLE'}
                </Text>
              </Text>

              {selectedSeat?.isOccupied ? (
                <View style={styles.occupiedInfoCard}>
                  <Text style={styles.occupiedStudentLabel}>Assigned Student:</Text>
                  <Text style={styles.occupiedStudentName}>
                    {selectedSeat.assignedStudentName || 'Assigned Student'}
                  </Text>
                  <TouchableOpacity
                    style={styles.releaseBtn}
                    onPress={handleReleaseSeatSubmit}
                    disabled={assigning}
                  >
                    {assigning ? (
                      <ActivityIndicator color={COLORS.surface} />
                    ) : (
                      <Text style={styles.releaseBtnText}>Release Seat Allocation</Text>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.assignFormCard}>
                  <Text style={styles.assignFormTitle}>Assign to Active Student</Text>
                  
                  {students.filter(s => !s.seatNumber).length === 0 ? (
                    <Text style={styles.noUnassignedText}>
                      All active students already have assigned seats.
                    </Text>
                  ) : (
                    <FlatList
                      data={students.filter(s => !s.seatNumber)}
                      keyExtractor={s => s.id}
                      style={{ maxHeight: 180, marginVertical: 8 }}
                      renderItem={({ item: st }) => (
                        <TouchableOpacity
                          style={[
                            styles.studentOptionRow,
                            selectedStudentForAssign === st.id && styles.selectedStudentRow
                          ]}
                          onPress={() => setSelectedStudentForAssign(st.id)}
                        >
                          <Text style={[styles.studentOptionName, selectedStudentForAssign === st.id && styles.selectedStudentName]}>
                            {st.name} ({st.phone})
                          </Text>
                          {selectedStudentForAssign === st.id && <Text style={styles.selectedCheck}>✓</Text>}
                        </TouchableOpacity>
                      )}
                    />
                  )}

                  <TouchableOpacity
                    style={[
                      styles.assignBtn,
                      !selectedStudentForAssign && styles.disabledBtn
                    ]}
                    onPress={handleAssignSeatSubmit}
                    disabled={!selectedStudentForAssign || assigning}
                  >
                    {assigning ? (
                      <ActivityIndicator color={COLORS.surface} />
                    ) : (
                      <Text style={styles.assignBtnText}>Confirm Seat Assignment</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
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
  headerTitle: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  refreshIconBtn: {
    padding: SPACING.xs
  },
  refreshIconText: {
    fontSize: 18
  },
  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  summaryBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.xs,
    borderRadius: 8,
    marginHorizontal: 3
  },
  activeSummaryBox: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.primary
  },
  summaryValue: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  summaryLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    marginTop: 2
  },
  gridContent: {
    padding: SPACING.md
  },
  seatBox: {
    flex: 1,
    aspectRatio: 1,
    margin: 4,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
    borderWidth: 1,
    ...SHADOWS.small
  },
  availableSeatBox: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0'
  },
  occupiedSeatBox: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe'
  },
  seatNumberText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  },
  availableSeatText: {
    color: COLORS.success
  },
  occupiedSeatText: {
    color: COLORS.primary
  },
  seatStatusText: {
    fontSize: 8,
    textAlign: 'center',
    marginTop: 2,
    fontWeight: 'bold'
  },
  availableSeatSubText: {
    color: COLORS.success
  },
  occupiedSeatSubText: {
    color: COLORS.primary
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
  emptyTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  emptySub: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 4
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
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  modalCloseText: {
    fontSize: 20,
    color: COLORS.textMuted
  },
  modalBody: {
    marginBottom: SPACING.lg
  },
  modalStatusLabel: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md
  },
  occupiedInfoCard: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  occupiedStudentLabel: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted
  },
  occupiedStudentName: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginTop: 2,
    marginBottom: SPACING.md
  },
  releaseBtn: {
    backgroundColor: COLORS.error,
    paddingVertical: SPACING.sm,
    borderRadius: 8,
    alignItems: 'center'
  },
  releaseBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.sm
  },
  assignFormCard: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  assignFormTitle: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs
  },
  noUnassignedText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted,
    marginVertical: SPACING.md,
    textAlign: 'center'
  },
  studentOptionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  selectedStudentRow: {
    borderColor: COLORS.primary,
    backgroundColor: '#eff6ff'
  },
  studentOptionName: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textPrimary
  },
  selectedStudentName: {
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.primary
  },
  selectedCheck: {
    color: COLORS.primary,
    fontWeight: 'bold'
  },
  assignBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: SPACING.sm
  },
  disabledBtn: {
    opacity: 0.5
  },
  assignBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.sm
  }
});
