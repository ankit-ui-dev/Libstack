import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { LibraryStackParamList } from '../../navigation/types';

type NavigationProp = NativeStackNavigationProp<LibraryStackParamList>;

export const LibraryMoreScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { session, signOut } = useAuth();

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", style: "destructive", onPress: () => signOut() }
    ]);
  };

  const menuSections = [
    {
      title: 'Operations & Management',
      items: [
        { label: 'Student Directory', icon: '👥', screen: 'LibraryStudents' },
        { label: 'Seat Allocations', icon: '🪑', screen: 'LibrarySeats' },
        { label: 'Attendance Monitoring', icon: '📅', screen: 'LibraryAttendance' },
        { label: 'Fee Collection & Bills', icon: '💳', screen: 'LibraryFees' }
      ]
    },
    {
      title: 'Communications & Leads',
      items: [
        { label: 'Prospect Inquiries & Leads', icon: '📋', screen: 'Inquiries' },
        { label: 'Notices & Announcements', icon: '📢', screen: 'Notifications' }
      ]
    },
    {
      title: 'Settings & Account',
      items: [
        { label: 'Library Profile Settings', icon: '⚙️', screen: 'Profile' }
      ]
    }
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>More Options</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* User Badge */}
        <View style={styles.userBadgeCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>
              {(session?.email || session?.phone || 'L').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{session?.email || session?.phone || 'Library Staff'}</Text>
            <Text style={styles.userRole}>
              Role: {(session?.role || 'staff').toUpperCase()} • Branch: {session?.libraryId}
            </Text>
          </View>
        </View>

        {/* Menu Sections */}
        {menuSections.map((sec, i) => (
          <View key={i} style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{sec.title}</Text>
            {sec.items.map((item, j) => (
              <TouchableOpacity
                key={j}
                style={styles.menuItemRow}
                onPress={() => navigation.navigate(item.screen as any)}
              >
                <View style={styles.menuItemLeft}>
                  <Text style={styles.menuIcon}>{item.icon}</Text>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                </View>
                <Text style={styles.arrowText}>→</Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutBtnText}>Logout from Application</Text>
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
  scrollContent: {
    padding: SPACING.md
  },
  userBadgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md
  },
  avatarText: {
    color: COLORS.surface,
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: 'bold'
  },
  userInfo: {
    flex: 1
  },
  userName: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: 'bold',
    color: COLORS.textPrimary
  },
  userRole: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textMuted,
    marginTop: 2
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: 'bold',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    marginBottom: SPACING.xs
  },
  menuItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  menuIcon: {
    fontSize: 16,
    marginRight: SPACING.sm
  },
  menuLabel: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontWeight: '500',
    color: COLORS.textPrimary
  },
  arrowText: {
    fontSize: 16,
    color: COLORS.textMuted
  },
  logoutBtn: {
    backgroundColor: '#fee2e2',
    paddingVertical: SPACING.md,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.xl
  },
  logoutBtnText: {
    color: COLORS.error,
    fontWeight: 'bold',
    fontSize: TYPOGRAPHY.fontSize.sm
  }
});
