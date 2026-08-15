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
import { useAuth } from '../../store/AuthContext';
import { studentService } from '../../services/student/studentService';
import { Student, Seat } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../../constants/theme';
import { useNavigation } from '@react-navigation/native';

export const SeatDetailsScreen: React.FC = () => {
  const { session } = useAuth();
  const navigation = useNavigation();

  const [loading, setLoading] = useState<boolean>(true);
  const [studentRecord, setStudentRecord] = useState<Student | null>(null);
  const [seatDetails, setSeatDetails] = useState<Seat | null>(null);

  const libraryId = session?.libraryId || '';
  const userUid = session?.uid || '';
  const libraryName = session?.activeLibrary?.name || 'Library Center';

  useEffect(() => {
    async function loadSeat() {
      if (!libraryId || !userUid) {
        setLoading(false);
        return;
      }

      try {
        const st = await studentService.getStudentRecord(userUid, libraryId);
        setStudentRecord(st);

        if (st && st.seatNumber) {
          const sDetails = await studentService.getSeatDetails(st.seatNumber, libraryId);
          setSeatDetails(sDetails);
        }
      } catch (err) {
        console.error('[SeatDetailsScreen] Error loading seat details:', err);
      } finally {
        setLoading(false);
      }
    }

    loadSeat();
  }, [libraryId, userUid]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Seat Details...</Text>
      </SafeAreaView>
    );
  }

  const seatNumber = studentRecord?.seatNumber || seatDetails?.seatNumber || 'Unassigned / Flexi';

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.topBarBack}>
          <Text style={styles.topBarBackText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Seat Assignment</Text>
        <View style={{ width: 50 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Seat Banner */}
        <View style={styles.seatCard}>
          <Text style={styles.seatBadgeLabel}>YOUR RESERVED SEAT</Text>
          <Text style={styles.seatNumberText}>#{seatNumber}</Text>
          <Text style={styles.libraryNameText}>{libraryName}</Text>
        </View>

        {/* Details List */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeaderTitle}>Seat Details</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Shift Allocation</Text>
            <Text style={styles.infoValue}>{studentRecord?.shift || 'Full Day (24/7)'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Seat Type</Text>
            <Text style={styles.infoValue}>{seatDetails?.isFlexi ? 'Flexi Seat' : 'Fixed Reserved'}</Text>
          </View>

          {seatDetails?.floor && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Floor / Wing</Text>
              <Text style={styles.infoValue}>{seatDetails.floor}</Text>
            </View>
          )}

          {seatDetails?.section && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Section</Text>
              <Text style={styles.infoValue}>{seatDetails.section}</Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Status</Text>
            <Text style={[styles.infoValue, { color: COLORS.success, fontWeight: 'bold' }]}>ACTIVE</Text>
          </View>
        </View>

        {/* Guidance Notice */}
        <View style={styles.noticeBox}>
          <Text style={styles.noticeTitle}>📌 Seat Policies</Text>
          <Text style={styles.noticeText}>
            • Please ensure your seat remains clean and free of clutter.
            {'\n'}• If you need to request a seat transfer, please contact library staff or management.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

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
  seatCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: SPACING.xl,
    alignItems: 'center',
    marginBottom: SPACING.md,
    ...SHADOWS.medium
  },
  seatBadgeLabel: {
    color: '#93c5fd',
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    letterSpacing: 1
  },
  seatNumberText: {
    color: COLORS.surface,
    fontSize: 42,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    marginVertical: SPACING.xs
  },
  libraryNameText: {
    color: '#e0e7ff',
    fontSize: TYPOGRAPHY.fontSize.sm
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
  cardHeaderTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.md
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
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
  noticeBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  noticeTitle: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: 4
  },
  noticeText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 18
  }
});
