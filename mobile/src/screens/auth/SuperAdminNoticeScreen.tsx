import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppButton } from '../../components/common/AppButton';
import { useAuth } from '../../hooks/useAuth';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';

export const SuperAdminNoticeScreen: React.FC = () => {
  const { logout, session } = useAuth();

  return (
    <ScreenContainer style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>🌐</Text>
        </View>

        <Text style={styles.title}>Web Portal Account</Text>
        <Text style={styles.subtitle}>
          Logged in as <Text style={styles.bold}>{session?.userProfile?.email || 'Super Admin'}</Text>
        </Text>

        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>
            Super Admin functionality is managed exclusively through the LibStack Web Application.
          </Text>
          <Text style={[styles.noticeText, { marginTop: SPACING.xs }]}>
            Please visit the web dashboard on a desktop or mobile browser to manage platform settings, subscriptions, and global libraries.
          </Text>
        </View>

        <AppButton
          title="Sign Out of Mobile App"
          onPress={logout}
          variant="outline"
          style={styles.signOutBtn}
        />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    width: '100%',
    maxWidth: 400
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md
  },
  iconText: {
    fontSize: 32
  },
  title: {
    fontSize: TYPOGRAPHY.fontSize.xl,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    textAlign: 'center'
  },
  subtitle: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: SPACING.lg,
    textAlign: 'center'
  },
  bold: {
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    color: COLORS.textPrimary
  },
  noticeBox: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: SPACING.md,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    marginBottom: SPACING.xl,
    width: '100%'
  },
  noticeText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 18
  },
  signOutBtn: {
    width: '100%'
  }
});
