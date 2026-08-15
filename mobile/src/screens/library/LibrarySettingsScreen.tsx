import React from 'react';
import { StyleSheet, View, Text, ScrollView } from 'react-native';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { useAuth } from '../../hooks/useAuth';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';

export const LibrarySettingsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { session, logout, switchLibrary } = useAuth();
  const library = session?.activeLibrary;
  const user = session?.userProfile;

  return (
    <ScreenContainer>
      <AppHeader title="Settings & Profile" subtitle={library?.name || 'Library Center'} />

      <ScrollView contentContainerStyle={styles.content}>
        <AppCard>
          <Text style={styles.sectionTitle}>Active Library Details</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Library Name</Text>
            <Text style={styles.value}>{library?.name || 'N/A'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Library ID</Text>
            <Text style={styles.value}>{library?.id || session?.libraryId || 'N/A'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Status</Text>
            <Text style={[styles.value, { color: COLORS.success }]}>{(library?.status || 'active').toUpperCase()}</Text>
          </View>
        </AppCard>

        {session?.memberships && session.memberships.length > 1 ? (
          <AppCard>
            <Text style={styles.sectionTitle}>Switch Active Library</Text>
            {session.memberships.map((mem) => (
              <AppButton
                key={mem.libraryId}
                title={`${mem.libraryName} (${mem.role})`}
                variant={mem.libraryId === session.libraryId ? 'primary' : 'outline'}
                onPress={() => switchLibrary(mem.libraryId)}
                style={styles.switchBtn}
              />
            ))}
          </AppCard>
        ) : null}

        <AppCard>
          <Text style={styles.sectionTitle}>User Account</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Name</Text>
            <Text style={styles.value}>{user?.name || 'Staff User'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Email</Text>
            <Text style={styles.value}>{user?.email || 'N/A'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Current Mobile Role</Text>
            <Text style={styles.value}>{session?.role || 'staff'}</Text>
          </View>
        </AppCard>

        <AppButton
          title="Sign Out"
          variant="danger"
          onPress={logout}
          style={styles.logoutBtn}
        />
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: SPACING.md
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.md
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: SPACING.xs
  },
  label: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary
  },
  value: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    color: COLORS.textPrimary
  },
  switchBtn: {
    marginVertical: SPACING.xs
  },
  logoutBtn: {
    marginTop: SPACING.xl
  }
});
