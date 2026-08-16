import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform, 
  ScrollView, 
  Alert,
  Modal,
  TextInput
} from 'react-native';
import { useAuth } from '../../store/AuthContext';
import { AppInput } from '../../components/common/AppInput';
import { AppButton } from '../../components/common/AppButton';
import { COLORS, SPACING, TYPOGRAPHY, ROUNDNESS } from '../../constants/theme';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/types';

type LoginScreenProps = {
  navigation: NativeStackNavigationProp<AuthStackParamList, 'Login'>;
};

type LoginMethod = 'phone' | 'email';

export function LoginScreen({ navigation }: LoginScreenProps) {
  const { loginWithEmail, sendPhoneOtp, loginWithPhoneOtp, isLoading, error: authError, clearError } = useAuth();
  
  const [method, setMethod] = useState<LoginMethod>('phone');
  
  // Phone State
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  
  // Email State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Inquiry Modal State
  const [isInquiryModalOpen, setIsInquiryModalOpen] = useState(false);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [isInquirySubmitting, setIsInquirySubmitting] = useState(false);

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
      Alert.alert('OTP Sent', 'A verification OTP has been sent to your mobile number.');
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

  const handleGoogleSignIn = () => {
    Alert.alert(
      'Google Sign-In',
      'Google Sign-In is configured for Web and App environments. To continue on your mobile device, please authenticate using OTP or Email as registered.',
      [{ text: 'OK' }]
    );
  };

  const handleSubmitInquiry = () => {
    if (!inquiryName || !inquiryPhone || !inquiryMessage) {
      Alert.alert('Incomplete Fields', 'Please fill in Name, Phone, and your message.');
      return;
    }
    setIsInquirySubmitting(true);
    setTimeout(() => {
      setIsInquirySubmitting(false);
      setIsInquiryModalOpen(false);
      setInquiryName('');
      setInquiryPhone('');
      setInquiryEmail('');
      setInquiryMessage('');
      Alert.alert('Inquiry Submitted', 'Thank you! Your inquiry has been submitted successfully. Our team will contact you soon.');
    }, 1200);
  };

  const handleRegisterLibrary = () => {
    Alert.alert(
      'Register Your Library',
      'To register a new library study center on LibStack, please submit an inquiry form or contact our onboarding desk at support@libstack.app.',
      [
        { text: 'Submit Inquiry', onPress: () => setIsInquiryModalOpen(true) },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Main Card Wrapper aligning with first web screenshot design */}
        <View style={styles.loginCard}>
          
          {/* Logo Row: Icon on left, LibStack text on right */}
          <View style={styles.logoRow}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoIcon}>📖</Text>
            </View>
            <Text style={styles.logoText}>LibStack</Text>
          </View>

          {/* Heading block */}
          <View style={styles.headerBlock}>
            <Text style={styles.welcomeTitle}>Welcome to LibStack</Text>
            <Text style={styles.welcomeSubtitle}>Sign in to access your student or library workspace</Text>
          </View>

          {/* Error display */}
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Segmented Control / Pill Tabs */}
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
              <Text style={[styles.toggleText, method === 'phone' && styles.toggleTextActive]}>MOBILE OTP</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.toggleButton, method === 'email' && styles.toggleButtonActive]} 
              onPress={() => {
                setMethod('email');
                setLocalError(null);
                clearError();
              }}
            >
              <Text style={[styles.toggleText, method === 'email' && styles.toggleTextActive]}>EMAIL LOGIN</Text>
            </TouchableOpacity>
          </View>

          {/* Form Content */}
          {method === 'phone' ? (
            <View style={styles.formSection}>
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
                    icon="📱"
                  />
                  <AppButton
                    title={isLoading ? "SENDING OTP..." : "SEND OTP"}
                    onPress={handleSendOtp}
                    isLoading={isLoading}
                    style={styles.actionButton}
                  />
                </>
              ) : (
                <>
                  <AppInput
                    label="Enter 6-Digit OTP"
                    placeholder="123456"
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                    editable={!isLoading}
                    icon="🔑"
                    style={{ textAlign: 'center', letterSpacing: 4, fontSize: 18 }}
                  />
                  <View style={styles.otpActions}>
                    <TouchableOpacity onPress={() => setOtpSent(false)} disabled={isLoading}>
                      <Text style={styles.otpActionLink}>Change Number</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleSendOtp} disabled={isLoading}>
                      <Text style={[styles.otpActionLink, { color: COLORS.accent }]}>Resend OTP</Text>
                    </TouchableOpacity>
                  </View>
                  <AppButton
                    title="VERIFY & SIGN IN"
                    onPress={handleVerifyOtp}
                    isLoading={isLoading}
                    style={styles.actionButton}
                  />
                </>
              )}
            </View>
          ) : (
            <View style={styles.formSection}>
              <AppInput
                label="Email Address"
                placeholder="user@example.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!isLoading}
                icon="✉️"
              />
              <AppInput
                label="Password"
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                editable={!isLoading}
                icon="🔒"
              />
              
              <TouchableOpacity 
                onPress={() => navigation.navigate('ForgotPassword')}
                style={styles.forgotPasswordLink}
              >
                <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
              </TouchableOpacity>

              <AppButton
                title="SIGN IN"
                onPress={handleEmailLogin}
                isLoading={isLoading}
                style={styles.actionButton}
              />
            </View>
          )}

          {/* OR Divider */}
          <View style={styles.orDividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.orText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Continue with Google Button */}
          <TouchableOpacity 
            style={styles.googleButton} 
            onPress={handleGoogleSignIn}
            activeOpacity={0.8}
          >
            <Text style={styles.googleIconText}>🌐</Text>
            <Text style={styles.googleButtonText}>Continue with Google</Text>
          </TouchableOpacity>

          {/* Quick Actions Block */}
          <View style={styles.quickActionsContainer}>
            <Text style={styles.quickActionsLabel}>QUICK ACTIONS</Text>
            <View style={styles.quickActionsRow}>
              <TouchableOpacity 
                style={styles.quickBtnSecondary}
                onPress={() => setIsInquiryModalOpen(true)}
              >
                <Text style={styles.quickBtnSecondaryText}>Submit Inquiry →</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickBtnPrimary}
                onPress={handleRegisterLibrary}
              >
                <Text style={styles.quickBtnPrimaryText}>Register Library →</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Terms and Privacy Policy footer text */}
          <Text style={styles.termsFooter}>
            By continuing, you agree to our{' '}
            <Text style={styles.termsLink}>Terms of Service</Text> and{' '}
            <Text style={styles.termsLink}>Privacy Policy</Text>.
          </Text>

        </View>
      </ScrollView>

      {/* Inquiry Modal Form */}
      <Modal
        visible={isInquiryModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsInquiryModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Submit Inquiry</Text>
              <TouchableOpacity onPress={() => setIsInquiryModalOpen(false)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalForm} showsVerticalScrollIndicator={false}>
              <Text style={styles.modalFormSubtitle}>
                Tell us about your study center or library requirements, and we will get back to you with custom demo configurations.
              </Text>
              <AppInput
                label="Full Name"
                placeholder="e.g. John Doe"
                value={inquiryName}
                onChangeText={setInquiryName}
                icon="👤"
              />
              <AppInput
                label="Phone Number"
                placeholder="10-digit mobile number"
                value={inquiryPhone}
                onChangeText={setInquiryPhone}
                keyboardType="phone-pad"
                maxLength={10}
                icon="📱"
              />
              <AppInput
                label="Email Address"
                placeholder="john@example.com"
                value={inquiryEmail}
                onChangeText={setInquiryEmail}
                keyboardType="email-address"
                icon="✉️"
              />
              <View style={styles.textAreaContainer}>
                <Text style={styles.textAreaLabel}>MESSAGE / ENQUIRY DETAILS</Text>
                <TextInput
                  style={styles.textArea}
                  multiline={true}
                  numberOfLines={4}
                  placeholder="Tell us about seats count, branch location, shift requirements, etc..."
                  placeholderTextColor={COLORS.textMuted}
                  value={inquiryMessage}
                  onChangeText={setInquiryMessage}
                />
              </View>

              <AppButton
                title={isInquirySubmitting ? "SUBMITTING..." : "SUBMIT INQUIRY"}
                onPress={handleSubmitInquiry}
                isLoading={isInquirySubmitting}
                style={{ marginTop: SPACING.md, backgroundColor: COLORS.primary }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.md,
  },
  loginCard: {
    backgroundColor: '#ffffff',
    borderRadius: 32, // matches rounded-[32px]
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: SPACING.lg,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 5,
    marginVertical: 24,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#00a6f4', // Custom sky blue badge
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    shadowColor: '#00a6f4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  logoIcon: {
    fontSize: 20,
    color: '#ffffff',
  },
  logoText: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.5,
  },
  headerBlock: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 6,
    textAlign: 'center',
  },
  welcomeSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 12,
  },
  errorContainer: {
    backgroundColor: '#FEF2F2',
    padding: SPACING.md,
    borderRadius: 15,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 9999, // Perfect capsule
    padding: 4,
    marginBottom: SPACING.lg,
  },
  toggleButton: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9999,
  },
  toggleButtonActive: {
    backgroundColor: '#0f172a', // deep dark slate
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
    color: '#64748b',
  },
  toggleTextActive: {
    color: '#ffffff',
  },
  formSection: {
    width: '100%',
  },
  actionButton: {
    backgroundColor: '#0f172a', // Deep slate button
    borderRadius: 15,
    height: 48,
    marginTop: SPACING.xs,
  },
  forgotPasswordLink: {
    alignSelf: 'flex-end',
    marginBottom: SPACING.lg,
    marginTop: -SPACING.xs,
  },
  forgotPasswordText: {
    color: '#00a6f4',
    fontSize: 13,
    fontWeight: '700',
  },
  otpActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    marginTop: -SPACING.xs,
  },
  otpActionLink: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '700',
  },
  orDividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  orText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94a3b8',
    marginHorizontal: 12,
  },
  googleButton: {
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  googleIconText: {
    fontSize: 16,
    marginRight: 10,
  },
  googleButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },
  quickActionsContainer: {
    backgroundColor: '#f8fafc',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    padding: SPACING.md,
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  quickActionsLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94a3b8',
    letterSpacing: 1,
    marginBottom: 10,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickBtnSecondary: {
    flex: 1,
    height: 40,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBtnSecondaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  quickBtnPrimary: {
    flex: 1,
    height: 40,
    backgroundColor: '#00a6f4',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBtnPrimaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  termsFooter: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 8,
    marginTop: SPACING.sm,
  },
  termsLink: {
    textDecorationLine: 'underline',
    color: '#64748b',
  },

  // Modal styling
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: SPACING.lg,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: SPACING.md,
    marginBottom: SPACING.md,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
    flex: 1,
  },
  closeBtn: {
    padding: 8,
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748b',
  },
  modalForm: {
    marginBottom: SPACING.lg,
  },
  modalFormSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  textAreaContainer: {
    marginBottom: SPACING.md,
  },
  textAreaLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94a3b8',
    letterSpacing: 1,
    marginBottom: 6,
  },
  textArea: {
    minHeight: 80,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 15,
    padding: SPACING.md,
    fontSize: 14,
    color: COLORS.textPrimary,
    textAlignVertical: 'top',
  }
});

export default LoginScreen;
