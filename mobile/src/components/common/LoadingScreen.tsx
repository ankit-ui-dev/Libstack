import React from 'react';
import { StyleSheet, View, Text, ActivityIndicator } from 'react-native';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { AppButton } from './AppButton';

export const LoadingIndicator: React.FC<{ message?: string }> = ({ message = 'Loading...' }) => (
  <View style={styles.centerContainer}>
    <ActivityIndicator size="large" color={COLORS.primary} />
    {message ? <Text style={styles.loadingText}>{message}</Text> : null}
  </View>
);

export const LoadingScreen: React.FC<{ message?: string }> = ({ message = 'Initializing LibStack...' }) => (
  <View style={styles.fullScreenContainer}>
    <LoadingIndicator message={message} />
  </View>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <View style={styles.centerContainer}>
    <Text style={styles.errorTitle}>Something went wrong</Text>
    <Text style={styles.errorMessage}>{message}</Text>
    {onRetry ? <AppButton title="Try Again" onPress={onRetry} variant="outline" style={styles.retryBtn} /> : null}
  </View>
);

export const EmptyState: React.FC<{ title: string; message?: string; actionLabel?: string; onAction?: () => void }> = ({
  title,
  message,
  actionLabel,
  onAction
}) => (
  <View style={styles.centerContainer}>
    <Text style={styles.emptyTitle}>{title}</Text>
    {message ? <Text style={styles.emptyMessage}>{message}</Text> : null}
    {actionLabel && onAction ? <AppButton title={actionLabel} onPress={onAction} style={styles.actionBtn} /> : null}
  </View>
);

const styles = StyleSheet.create({
  fullScreenContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center'
  },
  centerContainer: {
    padding: SPACING.xl,
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    marginTop: SPACING.md,
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary
  },
  errorTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.bold,
    color: COLORS.error,
    marginBottom: SPACING.xs
  },
  errorMessage: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md
  },
  retryBtn: {
    minWidth: 140
  },
  emptyTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontWeight: TYPOGRAPHY.fontWeight.semibold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs
  },
  emptyMessage: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md
  },
  actionBtn: {
    minWidth: 160
  }
});
