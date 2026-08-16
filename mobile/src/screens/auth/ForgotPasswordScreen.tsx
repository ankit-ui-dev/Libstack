import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppInput } from '../../components/common/AppInput';
import { AppButton } from '../../components/common/AppButton';
import { mobileAuthService } from '../../services/auth/authService';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';

export const ForgotPasswordScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleReset = async () => {
    setMessage(null);
    setError(null);
    if (!email.trim()) {
      setError('Please enter your email address');
      return;
    }

    setIsSubmitting(true);
    try {
      await mobileAuthService.resetPassword(email);
      setMessage('Password reset instructions have been sent to your email.');
    } catch (err: any) {
      setError(err.message || 'Failed to send password reset email');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.container}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>← Back to Sign In</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Reset Password</Text>
        <Text style={styles.subtitle}>Enter your registered email address to receive password reset link.</Text>

        {message ? (
          <View style={styles.successAlert}>
            <Text style={styles.successText}>{message}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorAlert}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <AppInput
          label="Registered Email"
          placeholder="your.email@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <AppButton
          title="Send Password Reset Email"
          onPress={handleReset}
          isLoading={isSubmitting}
          style={styles.submitBtn}
        />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: SPACING.lg
  },
  backBtn: {
    marginBottom: SPACING.lg
  },
  backBtnText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: '#00a6f4',
    fontWeight: '700'
  },
  title: {
    fontSize: TYPOGRAPHY.fontSize.xxl,
    fontWeight: '900',
    color: COLORS.textPrimary
  },
  subtitle: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
    marginTop: 4,
    lineHeight: 18
  },
  successAlert: {
    backgroundColor: '#f0fdf4',
    borderColor: '#86efac',
    borderWidth: 1,
    borderRadius: 15,
    padding: SPACING.md,
    marginBottom: SPACING.md
  },
  successText: {
    color: COLORS.success,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: '600'
  },
  errorAlert: {
    backgroundColor: '#fef2f2',
    borderColor: '#fca5a5',
    borderWidth: 1,
    borderRadius: 15,
    padding: SPACING.md,
    marginBottom: SPACING.md
  },
  errorText: {
    color: COLORS.error,
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: '600'
  },
  submitBtn: {
    marginTop: SPACING.md
  }
});
