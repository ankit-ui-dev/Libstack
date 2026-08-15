import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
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

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const AddStudentScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session } = useAuth();
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [seatNumber, setSeatNumber] = useState<string>('');
  const [planName, setPlanName] = useState<string>('Full Day');
  const [amount, setAmount] = useState<string>('1000');

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert("Validation Error", "Please enter the student's full name.");
      return;
    }

    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      Alert.alert("Validation Error", "Please enter a valid 10-digit mobile phone number.");
      return;
    }

    if (!libraryId) {
      Alert.alert("Error", "No active library context found.");
      return;
    }

    try {
      setLoading(true);
      const studentId = await libraryOpsService.addStudent(libraryId, {
        name: name.trim(),
        phone: cleanPhone,
        email: email.trim(),
        seatNumber: seatNumber ? parseInt(seatNumber, 10) : undefined,
        planName,
        amount: parseFloat(amount) || 0
      });

      Alert.alert("Success", "Student registered successfully!", [
        {
          text: "View Student",
          onPress: () => navigation.replace('LibraryStudentDetails', { studentId })
        },
        {
          text: "Done",
          onPress: () => navigation.goBack()
        }
      ]);
    } catch (err: any) {
      console.error("[AddStudentScreen] Error adding student:", err);
      Alert.alert("Registration Error", err.message || "Failed to add student.");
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
        <Text style={styles.headerTitle}>Add New Student</Text>
        <TouchableOpacity 
          onPress={handleSubmit} 
          disabled={loading}
          style={styles.headerSaveBtn}
        >
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Text style={styles.headerSaveText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Basic Info */}
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Personal Details</Text>

          <Text style={styles.fieldLabel}>Full Name *</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. Rahul Sharma"
            placeholderTextColor={COLORS.textMuted}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.fieldLabel}>Mobile Number *</Text>
          <TextInput
            style={styles.textInput}
            placeholder="10-digit mobile number"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="phone-pad"
            maxLength={10}
            value={phone}
            onChangeText={setPhone}
          />

          <Text style={styles.fieldLabel}>Email Address (Optional)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. rahul@example.com"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        {/* Subscription & Seat */}
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Subscription & Seat</Text>

          <Text style={styles.fieldLabel}>Shift / Plan Name</Text>
          <View style={styles.planSelectorRow}>
            {['Morning', 'Evening', 'Full Day', '24 Hours'].map(p => (
              <TouchableOpacity
                key={p}
                style={[styles.planChip, planName === p && styles.activePlanChip]}
                onPress={() => setPlanName(p)}
              >
                <Text style={[styles.planChipText, planName === p && styles.activePlanChipText]}>
                  {p}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Monthly Fee Amount (₹)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Amount in INR"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={styles.fieldLabel}>Assign Seat Number (Optional)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. 12"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="numeric"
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
            <Text style={styles.submitBtnText}>Register Student</Text>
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
  planSelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: SPACING.xs
  },
  planChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: SPACING.xs,
    marginBottom: SPACING.xs
  },
  activePlanChip: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary
  },
  planChipText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    fontWeight: TYPOGRAPHY.fontWeight.medium
  },
  activePlanChipText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold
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
