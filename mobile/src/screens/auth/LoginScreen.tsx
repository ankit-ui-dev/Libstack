import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useAuth } from '../../store/AuthContext';
import { AppInput } from '../../components/common/AppInput';
import { AppButton } from '../../components/common/AppButton';
import { theme } from '../../constants/theme';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/types';

type LoginScreenProps = {
  navigation: NativeStackNavigationProp<AuthStackParamList, 'Login'>;
};

type LoginMethod = 'phone' | 'email';

export default function LoginScreen({ navigation }: LoginScreenProps) {
  const { loginWithEmail, sendPhoneOtp, loginWithPhoneOtp, isLoading, error: authError, clearError } = useAuth();
  
  const [method, setMethod] = useState<LoginMethod>('phone');
  
  // Phone State
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  
  // Email State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [localError, setLocalError] = useState<string | null>(null);

  const error = localError || authError;

  const handleSendOtp = async () => {
    setLocalError(null);
    clearError();
    if (!phone || phone.replace(/\D/g, '').length !== 10) {
      setLocalError('Please enter a valid 10-digit mobile number.');
      return;
    }
    
    try {
      await sendPhoneOtp(phone);
      setOtpSent(true);
    } catch (err: any) {
      // Error is handled by context
    }
  };

  const handleVerifyOtp = async () => {
    setLocalError(null);
    clearError();
    if (!otp || otp.length !== 6) {
      setLocalError('Please enter a valid 6-digit OTP.');
      return;
    }
    try {
      await loginWithPhoneOtp(phone, otp);
    } catch (err: any) {
      // Error handled by context
    }
  };

  const handleEmailLogin = async () => {
    setLocalError(null);
    clearError();
    if (!email || !password) {
      setLocalError('Please enter both email and password.');
      return;
    }

    try {
      await loginWithEmail(email, password);
    } catch (err: any) {
      // Error handled by context
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Text style={styles.logoText}>L</Text>
          </View>
          <Text style={styles.appName}>LibStack</Text>
          <Text style={styles.tagline}>Smart SaaS Library & Study Centre Management</Text>
        </View>

        <View style={styles.formContainer}>
          <Text style={styles.title}>Sign In</Text>
          <Text style={styles.subtitle}>Access your student or library operational dashboard</Text>

          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <View style={styles.toggleContainer}>
            <TouchableOpacity 
              style={[styles.toggleButton, method === 'phone' && styles.toggleButtonActive]} 
              onPress={() => {
                setMethod('phone');
                setLocalError(null);
                clearError();
                setOtpSent(false);
              }}
            >
              <Text style={[styles.toggleText, method === 'phone' && styles.toggleTextActive]}>Mobile Number</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.toggleButton, method === 'email' && styles.toggleButtonActive]} 
              onPress={() => {
                setMethod('email');
                setLocalError(null);
                clearError();
              }}
            >
              <Text style={[styles.toggleText, method === 'email' && styles.toggleTextActive]}>Email & Password</Text>
            </TouchableOpacity>
          </View>

          {method === 'phone' ? (
            <View style={styles.methodContainer}>
              {!otpSent ? (
                <>
                  <AppInput
                    label="Mobile Number"
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    autoCapitalize="none"
                    maxLength={10}
                    editable={!isLoading}
                  />
                  <AppButton
                    title="Send OTP"
                    onPress={handleSendOtp}
                    isLoading={isLoading}
                    style={styles.mainButton}
                  />
                </>
              ) : (
                <>
                  <AppInput
                    label="Enter OTP"
                    placeholder="6-digit OTP code"
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                    editable={!isLoading}
                  />
                  <AppButton
                    title="Verify & Sign In"
                    onPress={handleVerifyOtp}
                    isLoading={isLoading}
                    style={styles.mainButton}
                  />
                  <TouchableOpacity onPress={() => setOtpSent(false)} style={styles.linkButton} disabled={isLoading}>
                    <Text style={styles.linkText}>Change Mobile Number</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          ) : (
            <View style={styles.methodContainer}>
              <AppInput
                label="Email Address"
                placeholder="e.g. name@example.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!isLoading}
              />
              <AppInput
                label="Password"
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                editable={!isLoading}
              />
              
              <TouchableOpacity 
                onPress={() => navigation.navigate('ForgotPassword')}
                style={styles.forgotPassword}
              >
                <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
              </TouchableOpacity>

              <AppButton
                title="Sign In to LibStack"
                onPress={handleEmailLogin}
                isLoading={isLoading}
                style={styles.mainButton}
              />
            </View>
          )}

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  header: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
    marginTop: theme.spacing.xl,
  },
  logoContainer: {
    width: 64,
    height: 64,
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  logoText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: theme.colors.white,
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  tagline: {
    fontSize: 14,
    color: theme.colors.text.secondary,
    textAlign: 'center',
  },
  formContainer: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.roundness.lg,
    padding: theme.spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.xl,
    lineHeight: 20,
  },
  errorContainer: {
    backgroundColor: '#FEF2F2',
    padding: theme.spacing.md,
    borderRadius: theme.roundness.md,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 14,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: theme.colors.background,
    borderRadius: theme.roundness.md,
    padding: 4,
    marginBottom: theme.spacing.xl,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
    borderRadius: theme.roundness.sm,
  },
  toggleButtonActive: {
    backgroundColor: theme.colors.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.colors.text.secondary,
  },
  toggleTextActive: {
    color: theme.colors.primary,
    fontWeight: '600',
  },
  methodContainer: {
    width: '100%',
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: theme.spacing.lg,
  },
  forgotPasswordText: {
    color: theme.colors.primary,
    fontSize: 14,
    fontWeight: '500',
  },
  mainButton: {
    marginTop: theme.spacing.sm,
  },
  linkButton: {
    marginTop: theme.spacing.lg,
    alignItems: 'center',
  },
  linkText: {
    color: theme.colors.primary,
    fontSize: 14,
    fontWeight: '500',
  }
});
