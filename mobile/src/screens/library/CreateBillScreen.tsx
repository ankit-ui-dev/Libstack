import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';
import { libraryOpsService } from '../../services/library/libraryOpsService';
import { Student } from '../../types';

type RouteProps = RouteProp<LibraryStackParamList, 'CreateBill'>;
type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const CreateBillScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();

  const { studentUid, studentName } = route.params || {};
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentUid, setSelectedStudentUid] = useState<string>(studentUid || '');
  const [selectedStudentName, setSelectedStudentName] = useState<string>(studentName || '');
  const [amount, setAmount] = useState<string>('1000');
  const [billingMonth, setBillingMonth] = useState<string>(
    new Date().toLocaleString('default', { month: 'long', year: 'numeric' })
  );

  const loadStudents = useCallback(async () => {
    if (!libraryId) return;
    try {
      const list = await libraryOpsService.getStudents(libraryId, 'active');
      setStudents(list);
    } catch (e) {
      console.warn("Error fetching students for bill creation:", e);
    }
  }, [libraryId]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const handleSubmit = async () => {
    if (!selectedStudentUid) {
      Alert.alert("Selection Required", "Please select a student to issue bill for.");
      return;
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      Alert.alert("Validation Error", "Please enter a valid positive billing amount.");
      return;
    }

    try {
      setLoading(true);
      const billId = await libraryOpsService.createManualBill(
        libraryId,
        selectedStudentUid,
        selectedStudentName,
        numericAmount,
        undefined,
        billingMonth
      );

      Alert.alert("Bill Issued", "Bill created successfully!", [
        {
          text: "View Bill",
          onPress: () => navigation.replace('LibraryBillDetails', { billId })
        },
        {
          text: "Done",
          onPress: () => navigation.goBack()
        }
      ]);
    } catch (err: any) {
      console.error("[CreateBillScreen] Error creating bill:", err);
      Alert.alert("Creation Error", err.message || "Failed to generate bill.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
          <Text style={styles.headerBackText}>← Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Issue Student Bill</Text>
        <TouchableOpacity 
          onPress={handleSubmit} 
          disabled={loading}
          style={styles.headerSaveBtn}
        >
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Text style={styles.headerSaveText}>Create</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Select Student</Text>

          {selectedStudentUid ? (
            <View style={styles.selectedStudentCard}>
              <Text style={styles.selectedStudentName}>{selectedStudentName || 'Selected Student'}</Text>
              <TouchableOpacity onPress={() => { setSelectedStudentUid(''); setSelectedStudentName(''); }}>
                <Text style={styles.changeText}>Change Student</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={students}
              keyExtractor={s => s.id}
              style={{ maxHeight: 200 }}
              renderItem={({ item: st }) => (
                <TouchableOpacity
                  style={styles.studentItemRow}
                  onPress={() => {
                    setSelectedStudentUid(st.uid || st.id);
                    setSelectedStudentName(st.name);
                  }}
                >
                  <Text style={styles.studentItemName}>{st.name} ({st.phone})</Text>
                </TouchableOpacity>
              )}
            />
          )}
        </View>

        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Bill Parameters</Text>

          <Text style={styles.fieldLabel}>Billing Amount (₹) *</Text>
          <TextInput
            style={styles.textInput}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={styles.fieldLabel}>Billing Month / Period *</Text>
          <TextInput
            style={styles.textInput}
            value={billingMonth}
            onChangeText={setBillingMonth}
          />
        </View>

        <TouchableOpacity 
          style={styles.submitBtn} 
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.surface} />
          ) : (
            <Text style={styles.submitBtnText}>Generate Invoice</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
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
    color: COLORS.textSecondary
  },
  headerTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  headerSaveBtn: {
    paddingLeft: SPACING.sm
  },
  headerSaveText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.primary,
    fontWeight: 'bold'
  },
  scrollContent: {
    padding: SPACING.md
  },
  formSection: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm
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
  selectedStudentCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.md,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary
  },
  selectedStudentName: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: 'bold',
    color: COLORS.primary
  },
  changeText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.error,
    fontWeight: 'bold'
  },
  studentItemRow: {
    padding: SPACING.md,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  studentItemName: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textPrimary
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.xl
  },
  submitBtnText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold
  }
});
