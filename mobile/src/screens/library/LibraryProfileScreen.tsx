import { useNavigation } from '@react-navigation/native';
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
import { COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';
import { libraryOpsService } from '../../services/library/libraryOpsService';

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryProfileScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session, signOut } = useAuth();
  const libraryId = session?.libraryId || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [updating, setUpdating] = useState<boolean>(false);
  const [libraryData, setLibraryData] = useState<any>(null);

  const [name, setName] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [capacity, setCapacity] = useState<string>('');

  const loadLibraryInfo = useCallback(async () => {
    if (!libraryId) {
      setLoading(false);
      return;
    }

    try {
      const data = await libraryOpsService.getLibraryDetails(libraryId);
      if (data) {
        setLibraryData(data);
        setName(data.name || '');
        setAddress(data.address || '');
        setPhone(data.phone || '');
        setCapacity(data.totalSeats ? String(data.totalSeats) : '50');
      }
    } catch (err) {
      console.error("[LibraryProfileScreen] Error loading library details:", err);
    } finally {
      setLoading(false);
    }
  }, [libraryId]);

  useEffect(() => {
    loadLibraryInfo();
  }, [loadLibraryInfo]);

  const handleUpdateProfile = async () => {
    if (!name.trim()) {
      Alert.alert("Validation Error", "Library name cannot be empty.");
      return;
    }

    try {
      setUpdating(true);
      await libraryOpsService.updateLibraryProfile(libraryId, {
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        totalSeats: parseInt(capacity, 10) || 50
      });

      Alert.alert("Success", "Library profile settings updated!");
      loadLibraryInfo();
    } catch (err: any) {
      Alert.alert("Update Error", err.message || "Failed to update profile.");
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to log out of staff session?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: () => signOut()
      }
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Profile...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>Library Settings</Text>
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutBtnText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>🏛️</Text>
          </View>
          <Text style={styles.libNameText}>{libraryData?.name || 'My Library'}</Text>
          <Text style={styles.codeText}>Branch ID: {libraryId}</Text>
        </View>

        {/* Editable Form */}
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Library Metadata</Text>

          <Text style={styles.fieldLabel}>Library Name</Text>
          <TextInput
            style={styles.textInput}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.fieldLabel}>Address / Location</Text>
          <TextInput
            style={styles.textInput}
            value={address}
            onChangeText={setAddress}
          />

          <Text style={styles.fieldLabel}>Helpline Phone Number</Text>
          <TextInput
            style={styles.textInput}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <Text style={styles.fieldLabel}>Total Seat Capacity</Text>
          <TextInput
            style={styles.textInput}
            keyboardType="numeric"
            value={capacity}
            onChangeText={setCapacity}
          />

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleUpdateProfile}
            disabled={updating}
          >
            {updating ? (
              <ActivityIndicator color={COLORS.surface} />
            ) : (
              <Text style={styles.saveBtnText}>Save Profile Settings</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Account Info */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Session Account</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Logged as</Text>
            <Text style={styles.infoValue}>{session?.email || session?.phone || 'Staff Member'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Assigned Role</Text>
            <Text style={styles.infoValue}>{(session?.role || 'staff').toUpperCase()}</Text>
          </View>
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    marginTop: SPACING.sm,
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
  headerTitle: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  logoutBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    backgroundColor: '#fee2e2',
    borderRadius: 8
  },
  logoutBtnText: {
    color: COLORS.error,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: 'bold'
  },
  scrollContent: {
    padding: SPACING.md
  },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xs
  },
  iconText: {
    fontSize: 28
  },
  libNameText: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary
  },
  codeText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted,
    marginTop: 2
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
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
  saveBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: SPACING.md
  },
  saveBtnText: {
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    fontSize: TYPOGRAPHY.fontSize.sm
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.xs,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  infoLabel: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary
  },
  infoValue: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: 'bold',
    color: COLORS.textPrimary
  }
});
