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
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';
import { libraryOpsService } from '../../services/library/libraryOpsService';

type RouteProps = RouteProp<LibraryStackParamList, 'EditStudent'>;
type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const EditStudentScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();

  const { studentId } = route.params;
  const libraryId = session?.libraryId || '';

  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [seatNumber, setSeatNumber] = useState<string>('');
  const [planName, setPlanName] = useState<string>('Full Day');
  const [amount, setAmount] = useState<string>('1000');

  const loadData = useCallback(async () => {
    if (!libraryId || !studentId) {
      setInitialLoading(false);
      return;
    }

    try {
      const student = await libraryOpsService.getStudentDetails(libraryId, studentId);
      if (student) {
        setName(student.name || '');
        setPhone(student.phone || '');
        setEmail(student.email || '');
        setSeatNumber(student.seatNumber ? String(student.seatNumber) : '');
        setPlanName(student.planName || 'Full Day');
        setAmount(student.amount ? String(student.amount) : '1000');
      }
    } catch (err) {
      console.error("[EditStudentScreen] Error loading student:", err);
      Alert.alert("Error", "Could not load student profile.");
    } finally {
      setInitialLoading(false);
    }
  }, [libraryId, studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert("Validation Error", "Please enter full name.");
      return;
    }

    try {
      setLoading(true);
      await libraryOpsService.updateStudent(libraryId, studentId, {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        seatNumber: seatNumber ? parseInt(seatNumber, 10) : undefined,
        planName,
        amount: parseFloat(amount) || 0
      });

      Alert.alert("Success", "Student details updated successfully!", [
        { text: "OK", onPress: () => navigation.goBack() }
      ]);
    } catch (err: any) {
      console.error("[EditStudentScreen] Update error:", err);
      Alert.alert("Update Error", err.message || "Failed to update record.");
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Student Data...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
          <Text style={styles.headerBackText}>← Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Student</Text>
        <TouchableOpacity 
          onPress={handleSubmit} 
          disabled={loading}
          style={styles.headerSaveBtn}
        >
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Text style={styles.headerSaveText}>Update</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Personal Info</Text>

          <Text style={styles.fieldLabel}>Full Name</Text>
          <TextInput
            style={styles.textInput}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.fieldLabel}>Phone Number</Text>
          <TextInput
            style={styles.textInput}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <Text style={styles.fieldLabel}>Email</Text>
          <TextInput
            style={styles.textInput}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Plan & Seat</Text>

          <Text style={styles.fieldLabel}>Plan Name</Text>
          <TextInput
            style={styles.textInput}
            value={planName}
            onChangeText={setPlanName}
          />

          <Text style={styles.fieldLabel}>Monthly Charge (₹)</Text>
          <TextInput
            style={styles.textInput}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={styles.fieldLabel}>Seat Number</Text>
          <TextInput
            style={styles.textInput}
            keyboardType="numeric"
            placeholder="Unassigned"
            value={seatNumber}
            onChangeText={setSeatNumber}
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
            <Text style={styles.submitBtnText}>Save Changes</Text>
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
