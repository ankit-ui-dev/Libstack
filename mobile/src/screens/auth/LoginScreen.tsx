import React, { useState, useEffect } from 'react';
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
  TextInput,
  Linking,
  ActivityIndicator
} from 'react-native';
import { collection, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../config/firebase';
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

  // Inquiry Inline Validation Errors
  const [inquiryNameError, setInquiryNameError] = useState<string | null>(null);
  const [inquiryPhoneError, setInquiryPhoneError] = useState<string | null>(null);
  const [inquiryLibraryError, setInquiryLibraryError] = useState<string | null>(null);
  const [libraryFetchError, setLibraryFetchError] = useState<string | null>(null);

  // Search & Select Library Autocomplete States
  const [selectedLibrary, setSelectedLibrary] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [allLibraries, setAllLibraries] = useState<any[]>([]);
  const [filteredLibraries, setFilteredLibraries] = useState<any[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLoadingLibraries, setIsLoadingLibraries] = useState(false);

  const [localError, setLocalError] = useState<string | null>(null);

  const error = localError || authError;

  // Fetch libraries for Inquiry Autocomplete
  useEffect(() => {
    if (!isInquiryModalOpen) return;
    const fetchLibraries = async () => {
      try {
        setIsLoadingLibraries(false);
        setLibraryFetchError(null);
        setIsLoadingLibraries(true);
        const querySnap = await getDocs(collection(db, 'libraries'));
        const libs: any[] = [];
        querySnap.docs.forEach(docSnap => {
          const data = docSnap.data();
          const libItem = { id: docSnap.id, ...data };
          
          // Relax filter on mobile so we always suggest valid, existing study centers
          if (libItem.name && libItem.isActive !== false) {
            libs.push(libItem);
          }
        });
        setAllLibraries(libs);
        setFilteredLibraries(libs);
      } catch (err: any) {
        console.error("Error fetching libraries:", err);
        setLibraryFetchError("Could not fetch library listings. Please check internet connection.");
      } finally {
        setIsLoadingLibraries(false);
      }
    };
    fetchLibraries();
  }, [isInquiryModalOpen]);

  // Autocomplete search filtering
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredLibraries(allLibraries);
      return;
    }

    const q = searchQuery.toLowerCase().trim();
    const matches = allLibraries.filter(lib => {
      const nameMatch = lib.name?.toLowerCase().includes(q);
      const codeMatch = lib.code?.toLowerCase().includes(q);
      const slugMatch = lib.slug?.toLowerCase().includes(q);
      const addressMatch = lib.address?.toLowerCase().includes(q);
      return nameMatch || codeMatch || slugMatch || addressMatch;
    });

    setFilteredLibraries(matches);
  }, [searchQuery, allLibraries]);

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

  const handleSubmitInquiry = async () => {
    // Clear previous errors
    setInquiryNameError(null);
    setInquiryPhoneError(null);
    setInquiryLibraryError(null);

    let hasError = false;
    const cleanPhone = inquiryPhone.replace(/\D/g, '');

    if (!inquiryName.trim()) {
      setInquiryNameError('Please enter your full name.');
      hasError = true;
    }
    if (cleanPhone.length < 10) {
      setInquiryPhoneError('Please enter a valid 10-digit mobile number.');
      hasError = true;
    }
    if (!selectedLibrary) {
      setInquiryLibraryError('Please search and select a valid library study center.');
      hasError = true;
    }

    if (hasError) {
      return;
    }

    try {
      setIsInquirySubmitting(true);
      const inquiryPayload = {
        libraryId: selectedLibrary.id,
        libraryName: selectedLibrary.name,
        name: inquiryName.trim(),
        fullName: inquiryName.trim(),
        phone: inquiryPhone.trim(),
        mobileNumber: inquiryPhone.trim(),
        email: inquiryEmail.trim() || '',
        notes: inquiryMessage.trim() || '',
        status: 'pending',
        source: 'mobile_app',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // 1. Create document in primary 'inquiries' collection
      const inqRef = await addDoc(collection(db, 'inquiries'), inquiryPayload);

      // 2. Mirror into 'library_inquiries' collection
      try {
        await addDoc(collection(db, 'library_inquiries'), {
          inquiryId: inqRef.id,
          ...inquiryPayload
        });
      } catch (mirrorErr) {
        console.warn("Mirror write to library_inquiries:", mirrorErr);
      }

      // 3. Notify owner
      if (selectedLibrary.ownerUid) {
        try {
          await addDoc(collection(db, 'notifications'), {
            user_uid: selectedLibrary.ownerUid,
            title: 'New Student Inquiry (App)',
            message: `${inquiryName.trim()} submitted a new admission inquiry for ${selectedLibrary.name} via mobile app.`,
            type: 'inquiry',
            targetId: inqRef.id,
            read: false,
            created_at: serverTimestamp(),
          });
        } catch (notifErr) {
          console.warn("Notification write failed:", notifErr);
        }
      }

      Alert.alert(
        'Inquiry Submitted',
        `Thank you! Your inquiry has been submitted successfully to ${selectedLibrary.name}. They will get back to you shortly.`
      );
      
      // Reset State
      setIsInquiryModalOpen(false);
      setInquiryName('');
      setInquiryPhone('');
      setInquiryEmail('');
      setInquiryMessage('');
      setSelectedLibrary(null);
      setSearchQuery('');
    } catch (err: any) {
      setLocalError(err.message || 'Failed to submit inquiry. Please try again.');
    } finally {
      setIsInquirySubmitting(false);
    }
  };

  const handleRegisterLibrary = () => {
    Linking.openURL('https://ais-dev-ojnupgzeovfyncdebq5tep-50115400434.asia-southeast1.run.app/register').catch(err => {
      console.error("Failed to open URL:", err);
      Alert.alert(
        'Register Your Library',
        'Please open your browser and visit https://libstack.app on your browser to register your library study center.'
      );
    });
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
                    onChangeText={(txt) => {
                      let clean = txt.replace(/[^0-9]/g, '');
                      while (clean.startsWith('0')) {
                        clean = clean.substring(1);
                      }
                      setPhone(clean);
                    }}
                    keyboardType="phone-pad"
                    autoCapitalize="none"
                    maxLength={10}
                    editable={!isLoading}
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
            <ScrollView style={styles.modalForm} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.modalFormSubtitle}>
                Tell us about your study center or library requirements, and we will get back to you with custom demo configurations.
              </Text>
              <AppInput
                label="Full Name"
                placeholder="e.g. John Doe"
                value={inquiryName}
                onChangeText={(txt) => {
                  setInquiryName(txt.replace(/[0-9]/g, ''));
                  setInquiryNameError(null);
                }}
                error={inquiryNameError || undefined}
              />
              <AppInput
                label="Phone Number"
                placeholder="10-digit mobile number"
                value={inquiryPhone}
                onChangeText={(txt) => {
                  let clean = txt.replace(/[^0-9]/g, '');
                  while (clean.startsWith('0')) {
                    clean = clean.substring(1);
                  }
                  setInquiryPhone(clean);
                  setInquiryPhoneError(null);
                }}
                keyboardType="phone-pad"
                maxLength={10}
                error={inquiryPhoneError || undefined}
              />
              <AppInput
                label="Email Address"
                placeholder="john@example.com"
                value={inquiryEmail}
                onChangeText={setInquiryEmail}
                keyboardType="email-address"
              />

              {/* Search & Select Library (Autocomplete) */}
              <View style={{ marginBottom: SPACING.md, zIndex: 10 }}>
                <Text style={styles.label}>Search & Select Library *</Text>
                {selectedLibrary ? (
                  /* Selected Library Card Badge */
                  <View style={styles.selectedLibraryCard}>
                    <View style={styles.selectedLibraryLeft}>
                      <View style={styles.selectedLibraryBadge}>
                        <Text style={{ fontSize: 18 }}>🏢</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.selectedLibraryName}>{selectedLibrary.name}</Text>
                        <Text style={styles.selectedLibraryAddress} numberOfLines={1}>
                          📍 {selectedLibrary.address || 'Location available'}
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity 
                      onPress={() => {
                        setSelectedLibrary(null);
                        setSearchQuery('');
                        setIsDropdownOpen(true);
                        setInquiryLibraryError(null);
                      }}
                      style={styles.selectedLibraryClose}
                    >
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: COLORS.error }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  /* Autocomplete Search Input */
                  <View style={{ position: 'relative' }}>
                    <AppInput
                      placeholder="Type library name or code (e.g. Coding Hub)..."
                      value={searchQuery}
                      onChangeText={(txt) => {
                        setSearchQuery(txt);
                        setIsDropdownOpen(true);
                        setInquiryLibraryError(null);
                      }}
                      onFocus={() => {
                        setIsDropdownOpen(true);
                        setInquiryLibraryError(null);
                      }}
                    />
                    {isLoadingLibraries && (
                      <ActivityIndicator 
                        size="small" 
                        color={COLORS.primary} 
                        style={{ position: 'absolute', right: 15, top: 40 }} 
                      />
                    )}
                  </View>
                )}

                {/* Inline library errors displayed directly below the search area */}
                {inquiryLibraryError && (
                  <Text style={{ color: COLORS.error, fontSize: 12, marginTop: 4, fontWeight: '500' }}>
                    {inquiryLibraryError}
                  </Text>
                )}
                {libraryFetchError && (
                  <Text style={{ color: COLORS.error, fontSize: 12, marginTop: 4, fontWeight: '500' }}>
                    {libraryFetchError}
                  </Text>
                )}

                {/* Suggestions Dropdown */}
                {isDropdownOpen && !selectedLibrary && filteredLibraries.length > 0 && (
                  <View style={styles.dropdownList}>
                    {filteredLibraries.slice(0, 5).map((lib) => (
                      <TouchableOpacity
                        key={lib.id}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setSelectedLibrary(lib);
                          setSearchQuery(lib.name);
                          setIsDropdownOpen(false);
                        }}
                      >
                        <Text style={{ fontSize: 16, marginRight: 8 }}>🏢</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.dropdownItemName}>{lib.name}</Text>
                          <Text style={styles.dropdownItemAddress} numberOfLines={1}>
                            {lib.address || 'No address specified'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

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
  },
  label: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6
  },
  selectedLibraryCard: {
    padding: 12,
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
    marginTop: 4
  },
  selectedLibraryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10
  },
  selectedLibraryBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  selectedLibraryName: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a'
  },
  selectedLibraryAddress: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2
  },
  selectedLibraryClose: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#fee2e2'
  },
  dropdownList: {
    backgroundColor: '#ffffff',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: -8,
    marginBottom: SPACING.md,
    maxHeight: 200,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    zIndex: 9999
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  dropdownItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b'
  },
  dropdownItemAddress: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2
  }
});

export default LoginScreen;
