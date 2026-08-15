/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useContext, useMemo } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, useParams } from 'react-router-dom';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, RecaptchaVerifier, signInWithPhoneNumber, updatePassword, PhoneAuthProvider, linkWithCredential, EmailAuthProvider, signInWithCustomToken, signInWithCredential } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, getDocs, query, where, orderBy, onSnapshot, collection, addDoc, serverTimestamp, deleteField, deleteDoc, increment, limit as firestoreLimit } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { UserProfile, UserRole, Library, AppNotification, OTPTracker, LibraryMembership } from './types';
import { resolveUserAndMemberships, createAuthSession } from './lib/auth/authService';
import { LibrarySelectorModal } from './components/auth/LibrarySelectorModal';
import { UnifiedLoginForm } from './components/auth/UnifiedLoginForm';
import { themes } from './constants';
import { cn, getFriendlyErrorMessage, getContrastColor } from './lib/utils';
import { logAudit } from './lib/logger';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Badge } from './components/ui/badge';
import { Toaster, toast } from './components/ui/sonner';
import { LibraryAdminDashboard } from './components/LibraryAdminDashboard';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { StudentDashboard } from './components/StudentDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicInquiryForm } from './components/PublicInquiryForm';
import { SaaSLandingPage } from './components/SaaSLandingPage';
import { StudentPortalPage } from './components/StudentPortalPage';
import { MobileTopBar } from './components/layout/MobileTopBar';
import { BottomNav } from './components/layout/BottomNav';
import { AppSidebar } from './components/AppSidebar';
import { NotificationsPanel } from './components/NotificationsPanel';
import { getNotificationRedirectView, markNotificationRead, DEFAULT_SUBSCRIPTION_PLANS } from './services/notificationService';
import { getSubscriptionPlans, getBillingDurations, getBillingSettings, BillingSettings } from './services/subscriptionService';
import { SubscriptionPlanSelector } from './components/forms/SubscriptionPlanSelector';
import { SubscriptionPlan, BillingDuration } from './types';
import { OfflineDetector } from './components/OfflineDetector';
import { SkeletonDashboard } from './components/ui/skeletons';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Loader2, LogOut, Library as LibraryIcon, LayoutDashboard, Users, Armchair, CreditCard, CalendarCheck, Settings, Mail, Lock, User, HelpCircle, CheckCircle2, XCircle, Clock, Menu, Bell, X, Shield, Crown, Terminal, Check, Trash2, Phone, ShieldCheck, QrCode, AlertCircle, Eye as EyeIcon, Download, Smartphone, Share, Plus, Sparkles } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

function ProtectedRoute({ user, role, children }: { user: UserProfile | null, role?: UserRole | 'any', children: React.ReactNode }) {
  if (!user) {
    const p = window.location.pathname;
    if (p.startsWith('/super-admin') || p.startsWith('/platform')) return <Navigate to="/platform/login" replace />;
    if (p.startsWith('/admin')) return <Navigate to="/admin/login" replace />;
    return <Navigate to="/student/login" replace />;
  }
  
  if (role && role !== 'any' && user.role !== role && user.role !== 'super-admin') {
    signOut(auth).catch(err => console.error("Signout error in ProtectedRoute:", err));
    toast.error("You are not authorized for this area.");
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
}

const validatePassword = (password: string) => {
  const minLength = 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  
  if (password.length < minLength) return "Password must be at least 8 characters long.";
  if (!hasUpperCase) return "Password must contain at least one uppercase letter.";
  if (!hasLowerCase) return "Password must contain at least one lowercase letter.";
  if (!hasNumber) return "Password must contain at least one number.";
  if (!hasSpecialChar) return "Password must contain at least one special character.";
  return null;
};

function LibraryLoginPage({ type }: { type: 'admin' | 'student' }) {
  const { identifier } = useParams();
  const [library, setLibrary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const resolve = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/libraries/resolve/${identifier}`);
      console.log(`[DEBUG] Resolve fetch response: ${resp.status}, ok: ${resp.ok}`);
      if (resp.ok || resp.status === 304) {
        let data;
        if (resp.status === 304) {
            // If 304, the browser has cached data. We might need to handle this.
            // Actually, fetch handles 304 by returning the cached response if it's still fresh, 
            // but the body might be empty.
            // If the body is empty, we can't json() it.
            console.log(`[DEBUG] Received 304, data might be in browser cache.`);
            // For now, let's just retry the fetch without conditional headers? 
            // Or just treat 304 as success if the browser handles it.
            // Actually, if fetch returns a 304, it means it's still fresh.
            // It seems the issue might be that we need to return the data.
            // Let's assume the browser handles 304 and returns the cached body if it was a successful conditional get.
            // If the body is empty, we have a problem.
            
            // Let's re-fetch without conditional headers if 304? No, that defeats the purpose.
            
            // The issue is that resp.json() might fail if body is empty.
            data = await resp.json().catch(() => null);
        } else {
            data = await resp.json();
        }
        
        console.log(`[DEBUG] Resolve data:`, data);
        if (data) {
          setLibrary(data);
          if (data.name) {
            document.title = `${data.name} - Library Portal`;
          }
        } else {
             setError("Library data not found in cache.");
        }
      } else {
        console.log(`[DEBUG] Resolve fetch failed: ${resp.status}`);
        setError("We're having trouble locating this library. Please ensure the link is correct or try again.");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [identifier]);

  useEffect(() => {
    resolve();
  }, [resolve]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !library) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md text-center p-8 border-none shadow-xl">
          <Loader2 className="w-16 h-16 animate-spin text-primary mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-800 mb-2">Locating library...</h1>
          <p className="text-slate-600 text-sm font-medium mb-6">
            {error || 'Invalid student login link. Please use the login link provided by your library.'}
          </p>
          <div className="flex flex-col gap-3">
            <Button onClick={resolve} variant="default" className="w-full font-bold h-11 rounded-xl">
              Retry
            </Button>
            <Button onClick={() => window.location.href = "/admin/login"} variant="outline" className="w-full font-bold h-11 rounded-xl">
              Go to Admin Portal
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return <LoginPage type={type} library={library} />;
}

function LoginPage({ type, library }: { type: 'admin' | 'student' | 'platform', library?: any }) {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 sm:p-6 relative">
      <UnifiedLoginForm
        type={type}
        library={library}
        onSuccess={(u) => {
          if (u.role === 'super-admin') navigate('/super-admin');
          else if (u.role === 'library-admin' || u.role === 'library-staff') navigate('/admin');
          else navigate('/');
        }}
      />
    </div>
  );
}

function LegacyLoginPage({ type, library }: { type: 'admin' | 'student' | 'platform', library?: any }) {
  const [loginMethod, setLoginMethod] = useState<'email' | 'otp'>('otp');
  const [showQR, setShowQR] = useState(false);
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const qrRef = React.useRef<HTMLDivElement>(null);

  // Use library colors if provided
  const primaryColor = library?.branding?.primaryColor || '#0ea5e9'; // fallback to blue-500
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [phoneFormError, setPhoneFormError] = useState<string | null>(null);
  const [emailFormError, setEmailFormError] = useState<string | null>(null);
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [resetPhone, setResetPhone] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [isForgotPassMode, setIsForgotPassMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const navigate = useNavigate();
  const [confirmationResult, setConfirmationResult] = useState<any>(null);

  const loginUrl = library ? `${window.location.origin}/${type === 'student' ? 's' : 'a'}/${library.slug || library.code}` : window.location.href;


  useEffect(() => {
    let timer: any;
    if (countdown > 0) {
      timer = setInterval(() => setCountdown(c => c - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [countdown]);

  // Auto-verify OTP when 6 digits are entered
  useEffect(() => {
    if (otp.length === 6 && confirmationResult && !isSubmitting && !otpError) {
      // Small delay to ensure state is settled and user sees the last digit
      const timer = setTimeout(() => {
        if (confirmationResult && !isSubmitting) {
          if (isResetDialogOpen) {
            handleResetPasswordOTP(new Event('submit') as any);
          } else {
            handleVerifyOTP(new Event('submit') as any);
          }
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [otp, confirmationResult, isResetDialogOpen, isSubmitting, otpError]);

  const setupRecaptcha = (containerId: string) => {
    try {
      if ((window as any).recaptchaVerifier) {
        (window as any).recaptchaVerifier.clear();
        (window as any).recaptchaVerifier = null;
      }
      
      const container = document.getElementById(containerId);
      if (container) {
        container.innerHTML = ''; // Ensure container is clean
      }

      (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
        'size': 'invisible',
        'callback': () => {
          console.log('reCAPTCHA solved');
        },
        'expired-callback': () => {
          console.warn('reCAPTCHA expired');
          if ((window as any).recaptchaVerifier) {
            (window as any).recaptchaVerifier.clear();
            (window as any).recaptchaVerifier = null;
          }
        }
      });
    } catch (err) {
      console.error("Setup Recaptcha Error:", err);
      toast.error("Something went wrong with the security check. Please refresh and try again.");
    }
  };

  const handleSendOTP = async (phoneNumber: string, isReset = false) => {
    if (!phoneNumber || phoneNumber.length < 10) {
      const msg = 'Please enter a valid 10-digit mobile number';
      setPhoneFormError(msg);
      return;
    }

    setPhoneFormError(null);
    const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+91${phoneNumber}`;
    
    setIsSubmitting(true);
    try {
      // Step 1: Check if phone is registered via API (to bypass client-side read permissions)
      const checkResp = await fetch('/api/auth/check-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneNumber, libraryId: library?.id })
      });
      const checkData = await checkResp.json();
      
      if (!checkData.registered) {
        const msg = 'This mobile number is not registered. Please contact your library administrator.';
        setPhoneFormError(msg);
        logAudit('login_failed_unregistered_phone', { phone: phoneNumber });
        setIsSubmitting(false);
        return;
      }

      if (checkData.wrongLibrary) {
        const msg = `This mobile number is not registered under ${library?.name || 'this library'}. Please check your login link.`;
        setPhoneFormError(msg);
        logAudit('login_failed_wrong_library_phone', { phone: phoneNumber, libraryId: library?.id });
        setIsSubmitting(false);
        return;
      }

      if (checkData.duplicate) {
        const msg = 'This mobile number is already associated with another account. Please contact your library administrator.';
        setPhoneFormError(msg);
        logAudit('login_failed_duplicate_phone', { phone: phoneNumber });
        setIsSubmitting(false);
        return;
      }

      if (checkData.leftLibrary) {
        const msg = checkData.message || 'Your library membership has ended or is inactive. You are not currently associated with any active library. Please contact your administrator to re-enroll.';
        setPhoneFormError(msg);
        logAudit('login_failed_left_library_phone', { phone: phoneNumber });
        setIsSubmitting(false);
        return;
      }

      // Step 2: Rate Limiting
      let isExpiredWindow = false;
      try {
        const otpRef = doc(db, 'otp_trackers', phoneNumber);
        const otpSnap = await getDoc(otpRef);
        if (otpSnap.exists()) {
          const data = otpSnap.data() as OTPTracker;
          const lastReq = data.lastRequest?.toDate() || new Date(0);
          const now = new Date();
          
          if (now.getTime() - lastReq.getTime() < 24 * 60 * 60 * 1000) {
            if (data.count >= 20) {
              const msg = 'Daily OTP limit reached (20/day).';
              setPhoneFormError(msg);
              setIsSubmitting(false);
              return;
            }
            if (now.getTime() - lastReq.getTime() < 60000) {
              const msg = 'Please wait 60 seconds before resending.';
              setPhoneFormError(msg);
              setIsSubmitting(false);
              return;
            }
          } else {
            isExpiredWindow = true;
          }
        } else {
          isExpiredWindow = true;
        }
      } catch (rateLimitErr) {
        console.warn("Rate limit check failed:", rateLimitErr);
      }

      // Always use the single stable container
      setupRecaptcha('recaptcha-container');
      
      if (!(window as any).recaptchaVerifier) {
        throw new Error("reCAPTCHA initialization failed.");
      }

      const confirmation = await signInWithPhoneNumber(auth, formattedPhone, (window as any).recaptchaVerifier);
      setConfirmationResult(confirmation);
      setVerificationId(confirmation.verificationId);
      setCountdown(60);
      setOtpError(null);
      setPhoneFormError(null);
      setOtp('');
      
      try {
        await setDoc(doc(db, 'otp_trackers', phoneNumber), {
          phone: phoneNumber,
          count: isExpiredWindow ? 1 : increment(1),
          lastRequest: serverTimestamp(),
          expiry: new Date(Date.now() + 5 * 60 * 1000)
        }, { merge: true });
      } catch (e) {}

      toast.success('OTP sent successfully');
    } catch (error: any) {
      console.error("OTP Send Error:", error);
      const msg = getFriendlyErrorMessage(error);
      setPhoneFormError(msg);
      // Reset verifier on error to allow retry
      if ((window as any).recaptchaVerifier) {
        try { (window as any).recaptchaVerifier.clear(); } catch(e){}
        (window as any).recaptchaVerifier = null;
      }
    } finally {
      setIsSubmitting(false);
    }
  };


  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !confirmationResult) return;
    if (!otp || otp.length !== 6) {
      const msg = 'Please enter a valid 6-digit OTP';
      setOtpError(msg);
      return;
    }
    setOtpError(null);
    setIsSubmitting(true);
    try {
      // Create local memory PhoneAuthCredential (0 network calls, 0 Auth users created)
      const credential = PhoneAuthProvider.credential(confirmationResult.verificationId, otp);
      const cleanPhone = (phone || '').replace(/\D/g, '').replace(/^91/, '');

      // Check if primary account already exists for this phone
      const lookupResp = await fetch('/api/auth/lookup-primary-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });
      const lookupData = await lookupResp.json();

      if (lookupData.exists && lookupData.customToken) {
        // PREVENTATIVE PATH: Primary account exists! Log directly into primary UID
        await signInWithCustomToken(auth, lookupData.customToken);
        // Link phone credential directly to existing account
        if (auth.currentUser) {
          try {
            await linkWithCredential(auth.currentUser, credential);
          } catch (linkErr: any) {
            console.log("Credential link status:", linkErr.code);
          }
        }
      } else {
        // Brand new user: Sign in with credential to create their primary account
        await signInWithCredential(auth, credential);
      }

      setConfirmationResult(null);
      setOtp('');
      // Redirection and membership validation handled asynchronously by App.tsx useEffect
    } catch (error: any) {
      console.error("OTP Verification Error:", error);
      if (!auth.currentUser) {
        const errMsg = getFriendlyErrorMessage(error) || 'Invalid OTP. Please check the code or resend OTP.';
        setOtpError(errMsg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !confirmationResult) return;
    if (!otp || otp.length !== 6) {
      const msg = 'Please enter a valid 6-digit OTP';
      setOtpError(msg);
      toast.error(msg);
      return;
    }
    setOtpError(null);
    setIsSubmitting(true);
    try {
      sessionStorage.setItem('isResettingPassword', 'true');
      const credential = PhoneAuthProvider.credential(confirmationResult.verificationId, otp);
      const cleanPhone = (resetPhone || phone || '').replace(/\D/g, '').replace(/^91/, '');

      const lookupResp = await fetch('/api/auth/lookup-primary-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });
      const lookupData = await lookupResp.json();

      if (lookupData.exists && lookupData.customToken) {
        await signInWithCustomToken(auth, lookupData.customToken);
        if (auth.currentUser) {
          try {
            await linkWithCredential(auth.currentUser, credential);
          } catch (e) {}
        }
      } else {
        await signInWithCredential(auth, credential);
      }

      setConfirmationResult(null);
      setOtp('');
      setIsForgotPassMode(true);
      toast.success('Phone verified. Set your new password.');
    } catch (error: any) {
      sessionStorage.removeItem('isResettingPassword');
      console.error("OTP Verification Error:", error);
      if (!auth.currentUser) {
        const errMsg = getFriendlyErrorMessage(error) || 'Invalid OTP. Please check the code or resend OTP.';
        setOtpError(errMsg);
        toast.error(errMsg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validatePassword(newPassword);
    if (error) {
      toast.error(error);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = auth.currentUser;
      if (user) {
        await updatePassword(user, newPassword);
        
        // Remove reset flag before signing out
        sessionStorage.removeItem('isResettingPassword');
        
        // Invalidate session
        await signOut(auth);
        
        toast.success('Your password has been changed successfully. Please log in again using your new password.', {
          duration: 6000
        });
        
        setIsResetDialogOpen(false);
        setIsForgotPassMode(false);
        setLoginMethod('email');
        setOtp('');
        setNewPassword('');
        setConfirmPassword('');
        setVerificationId(null);
      } else {
        throw new Error('No authenticated session found. Please try the process again.');
      }
    } catch (error: any) {
      toast.error(getFriendlyErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const res = await signInWithPopup(auth, provider);
      if (!res?.user) return;

      const gUser = res.user;
      const normEmail = (gUser.email || '').toLowerCase().trim();

      // Check if user exists in Firestore across users, students, and admin_requests
      let existingDoc: any = null;
      let existingType: 'users' | 'students' | 'admin_requests' | null = null;

      const uDoc = await getDoc(doc(db, 'users', gUser.uid));
      if (uDoc.exists()) {
        existingDoc = uDoc.data();
        existingType = 'users';
      }

      if (!existingDoc && normEmail) {
        const uQ = query(collection(db, 'users'), where('email', '==', normEmail));
        const uSnap = await getDocs(uQ);
        if (!uSnap.empty) {
          existingDoc = uSnap.docs[0].data();
          existingType = 'users';
        }
      }

      if (!existingDoc && normEmail) {
        const sQ = query(collection(db, 'students'), where('email', '==', normEmail));
        const sSnap = await getDocs(sQ);
        if (!sSnap.empty) {
          existingDoc = sSnap.docs[0].data();
          existingType = 'students';
        }
      }

      if (!existingDoc && normEmail) {
        const rQ = query(collection(db, 'admin_requests'), where('email', '==', normEmail));
        const rSnap = await getDocs(rQ);
        if (!rSnap.empty) {
          existingDoc = rSnap.docs[0].data();
          existingType = 'admin_requests';
        }
      }

      if (normEmail) {
        try {
          const lookupResp = await fetch('/api/auth/lookup-primary-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: normEmail })
          });
          const lookupData = await lookupResp.json();
          if (lookupData.exists && lookupData.customToken && lookupData.primaryUid !== gUser.uid) {
            await signInWithCustomToken(auth, lookupData.customToken);
            const credential = GoogleAuthProvider.credentialFromResult(res);
            if (auth.currentUser && credential) {
              try { await linkWithCredential(auth.currentUser, credential); } catch(e){}
            }
          }
        } catch (e) {
          console.warn("Lookup primary user error:", e);
        }
      }

      if (existingType === 'admin_requests' && existingDoc.approvalStatus === 'pending') {
        await signOut(auth);
        const msg = "A registration request for this account has already been submitted and is pending Super Admin approval.";
        toast.error(msg);
        navigate('/register', {
          state: {
            email: normEmail,
            name: existingDoc.name || gUser.displayName || '',
            error: msg
          }
        });
        return;
      }

      if (!existingDoc) {
        await signOut(auth);
        const msg = "Your Google account is not registered with any library. Please register with your library first, then use Google Sign-In to log in.";
        setEmailFormError(msg);
        setPhoneFormError(msg);
        navigate('/register', {
          state: {
            email: normEmail,
            name: gUser.displayName || '',
            error: msg
          }
        });
        return;
      }
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') return;
      if (error.code === 'auth/account-exists-with-different-credential') {
        const pendingCred = GoogleAuthProvider.credentialFromError(error);
        const email = error.customData?.email;
        if (email) {
          const lookupResp = await fetch('/api/auth/lookup-primary-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.toLowerCase().trim() })
          });
          const lookupData = await lookupResp.json();
          if (lookupData.customToken) {
            await signInWithCustomToken(auth, lookupData.customToken);
            if (auth.currentUser && pendingCred) {
              try { await linkWithCredential(auth.currentUser, pendingCred); } catch(e){}
            }
            return;
          }
        }
      }
      console.error(error);
      const errMsg = getFriendlyErrorMessage(error) || 'Login failed';
      setEmailFormError(errMsg);
      setPhoneFormError(errMsg);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailFormError(null);
    setIsSubmitting(true);
    try {
      // Step 1: Pre-login check (Registration & Lock-out)
      const preCheckResp = await fetch('/api/auth/pre-login-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, libraryId: library?.id })
      });
      const preCheck = await preCheckResp.json();

      if (preCheck.status === 'unregistered') {
        const msg = 'No account found with this email address.';
        setEmailFormError(msg);
        setIsSubmitting(false);
        return;
      }

      if (preCheck.status === 'wrong_library') {
        const msg = `This email address is not registered under ${library?.name || 'this library'}. Please check your login link.`;
        setEmailFormError(msg);
        setIsSubmitting(false);
        return;
      }

      if (preCheck.status === 'locked') {
        const msg = 'Your account has been temporarily locked for 24 hours due to multiple failed login attempts. Please try again later or reset your password.';
        setEmailFormError(msg);
        setIsSubmitting(false);
        return;
      }

      if (preCheck.status === 'left_library') {
        const msg = preCheck.message || 'Your library membership has ended or is inactive. You are not currently associated with any active library. Please contact your administrator to re-enroll.';
        setEmailFormError(msg);
        setIsSubmitting(false);
        return;
      }

      // Step 2: Firebase Login
      try {
        await signInWithEmailAndPassword(auth, email, password);
        
        // Reset failed attempts on success
        await fetch('/api/auth/reset-failed-attempts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        
        // Full profile & membership validation handled asynchronously in onAuthStateChanged
      } catch (loginErr: any) {
        // Step 3: Report failure to backend
        await fetch('/api/auth/report-failure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        
        throw loginErr;
      }
    } catch (error: any) {
      const msg = getFriendlyErrorMessage(error);
      setEmailFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-slate-50 relative overflow-hidden" style={{ '--primary': primaryColor } as React.CSSProperties}>
      <div id="recaptcha-container"></div>
      
      {/* Background decoration for branded pages */}
      {library && (
        <div className="absolute inset-0 z-0 pointer-events-none opacity-20 overflow-hidden">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl bg-primary/20 animate-pulse"></div>
          <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl bg-primary/10"></div>
        </div>
      )}

      {/* Login Form Section */}
      <div className={cn(
        "z-10 flex flex-col items-center justify-center p-4 w-full transition-all duration-700"
      )}>
        <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden rounded-[15px]">
          <CardHeader className="text-center bg-white pt-8 pb-4">
            <div className="flex flex-row items-center justify-center gap-2 mb-2">
               <div className={cn(
                 "h-8 w-8 flex items-center justify-center rounded-lg shadow-md",
                 library ? "bg-white p-0.5" : "bg-primary p-1 text-white"
               )}>
                 {library?.branding?.logoUrl ? (
                   <img src={library.branding.logoUrl} alt={library.name} className="h-full w-full object-contain rounded-sm" />
                 ) : (
                   <LibraryIcon size={18} className={library ? "text-primary" : "text-white"} />
                 )}
               </div>
               <h1 className="text-xl font-black tracking-tight text-slate-900">
                 {library?.name || 'LibStack'}
               </h1>
            </div>
            <CardTitle className="text-2xl font-black text-slate-900">Welcome Back</CardTitle>
            <CardDescription className="font-bold text-slate-500 mt-0.5 text-xs">Sign in to your account</CardDescription>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <Tabs value={loginMethod} onValueChange={(v: any) => setLoginMethod(v)} className="mb-4 w-full">
              <TabsList className="grid grid-cols-2 w-full h-10 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <TabsTrigger value="otp" className="rounded-lg font-black text-[10px] uppercase tracking-widest h-full flex items-center justify-center py-0 data-[state=active]:bg-slate-900 data-[state=active]:text-white">Mobile OTP</TabsTrigger>
                <TabsTrigger value="email" className="rounded-lg font-black text-[10px] uppercase tracking-widest h-full flex items-center justify-center py-0 data-[state=active]:bg-slate-900 data-[state=active]:text-white">Email Login</TabsTrigger>
              </TabsList>
              
              <TabsContent value="otp" className="space-y-5 pt-4">
                {phoneFormError && (
                  <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-[15px] text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{phoneFormError}</span>
                  </div>
                )}
                {!verificationId ? (
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <Label htmlFor="phone" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Mobile Number</Label>
                      <div className="relative group">
                        <div className="relative">
                          <Phone className="absolute left-4 top-3.5 h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors" />
                          <Input id="phone" type="tel" placeholder="10-digit mobile number" className="rounded-[15px] h-12 pl-12 border-slate-200 focus:border-primary bg-slate-50/50" value={phone} onChange={e => { setPhone(e.target.value); if (phoneFormError) setPhoneFormError(null); }} />
                        </div>
                      </div>
                    </div>
                    <Button 
                      onClick={() => handleSendOTP(phone)} 
                      disabled={isSubmitting || countdown > 0} 
                      className="w-full h-11 rounded-xl font-black text-base shadow-lg shadow-slate-900/10 transition-all active:scale-[0.98]"
                      style={{ 
                        backgroundColor: library?.branding?.primaryColor || '#0f172a',
                        color: getContrastColor(library?.branding?.primaryColor || '#0f172a')
                      }}
                    >
                      {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                      {countdown > 0 ? `Resend in ${countdown}s` : 'Send OTP'}
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleVerifyOTP} className="space-y-5">
                    <div className="space-y-3 text-center">
                      <Label htmlFor="otp" className="text-sm font-bold text-slate-600">Enter 6-digit OTP sent to {phone}</Label>
                      <Input 
                        id="otp" 
                        type="text" 
                        inputMode="numeric" 
                        autoComplete="one-time-code" 
                        maxLength={6} 
                        placeholder="••••••" 
                        className={cn(
                          "rounded-[15px] h-16 text-center text-3xl tracking-[0.8em] font-black font-mono border-slate-200 focus:border-primary shadow-inner bg-slate-50/50 transition-colors",
                          otpError && "border-red-500 focus:border-red-500 bg-red-50/20 text-red-600"
                        )} 
                        value={otp} 
                        onChange={e => {
                          setOtp(e.target.value);
                          if (otpError) setOtpError(null);
                        }} 
                        required 
                      />
                      {otpError && (
                        <p className="text-xs font-bold text-red-500 mt-1 animate-in fade-in flex items-center justify-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5" />
                          {otpError}
                        </p>
                      )}
                    </div>
                    <Button 
                      type="submit" 
                      disabled={isSubmitting || otp.length !== 6 || !!otpError} 
                      className="w-full h-11 rounded-xl font-black text-base shadow-lg shadow-slate-900/10 transition-all active:scale-[0.98] disabled:opacity-50"
                      style={{ 
                        backgroundColor: library?.branding?.primaryColor || '#0f172a',
                        color: getContrastColor(library?.branding?.primaryColor || '#0f172a')
                      }}
                    >
                      {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                      Verify & Login
                    </Button>
                    <div className="flex justify-between items-center text-xs">
                      <Button type="button" variant="link" onClick={() => { setVerificationId(null); setOtpError(null); setPhoneFormError(null); }} className="p-0 h-auto font-bold text-slate-500 hover:text-slate-900">Change Number</Button>
                      {countdown > 0 ? (
                        <span className="text-slate-400 font-bold">Resend in {countdown}s</span>
                      ) : (
                        <Button type="button" variant="link" onClick={() => handleSendOTP(phone)} className="p-0 h-auto font-black text-slate-900 uppercase tracking-widest">Resend OTP</Button>
                      )}
                    </div>
                  </form>
                )}
              </TabsContent>
  
              <TabsContent value="email" className="space-y-5 pt-4">
                {emailFormError && (
                  <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-[15px] text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{emailFormError}</span>
                  </div>
                )}
                <form onSubmit={handleEmailLogin} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Email Address</Label>
                    <div className="relative">
                        <Mail className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
                        <Input id="email" type="email" placeholder="name@example.com" className="rounded-[15px] h-12 pl-12 border-slate-200 focus:border-slate-900 bg-slate-50/50" value={email} onChange={e => { setEmail(e.target.value); if (emailFormError) setEmailFormError(null); }} required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Password</Label>
                      <Button type="button" variant="link" onClick={() => {
                        setIsResetDialogOpen(true);
                        setResetPhone(phone);
                      }} className="px-0 h-auto font-bold text-[10px] uppercase tracking-wider text-slate-900">
                        Forgot?
                      </Button>
                    </div>
                    <div className="relative">
                        <Lock className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
                        <Input id="password" type="password" placeholder="••••••••" className="rounded-[15px] h-12 pl-12 border-slate-200 focus:border-slate-900 bg-slate-50/50" value={password} onChange={e => { setPassword(e.target.value); if (emailFormError) setEmailFormError(null); }} required />
                    </div>
                  </div>
                  <Button 
                    type="submit" 
                    disabled={isSubmitting} 
                    className="w-full h-11 rounded-xl font-black text-base shadow-lg shadow-slate-900/10 transition-all active:scale-[0.98]"
                    style={{ 
                      backgroundColor: library?.branding?.primaryColor || '#0f172a',
                      color: getContrastColor(library?.branding?.primaryColor || '#0f172a')
                    }}
                  >
                    {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                    Sign In
                  </Button>
                </form>
              </TabsContent>

            </Tabs>
  
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-100" /></div>
              <div className="relative flex justify-center text-[10px] uppercase tracking-[0.2em]"><span className="bg-white px-4 text-slate-400 font-black">OR</span></div>
            </div>
  
            <Button onClick={handleGoogleLogin} variant="outline" className="w-full h-11 rounded-xl font-bold text-slate-900 mb-1 shadow-sm border-slate-200 bg-white hover:bg-slate-50 transition-all text-xs">
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </Button>

            <div className="mt-5 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-600">Want to register a new library on LibStack?</p>
              <Button
                type="button"
                onClick={() => navigate('/register')}
                className="w-full h-10 rounded-xl font-bold bg-primary hover:bg-primary/90 text-white shadow-md shadow-primary/20 text-xs flex items-center justify-center gap-1.5"
              >
                Register New Library →
              </Button>
            </div>

            {/* Quick Demo Login Option */}
            <div className="mt-4 p-3.5 bg-blue-50/80 rounded-2xl border border-blue-100 space-y-2 text-left">
              <p className="text-[11px] font-black uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" /> Quick Demo Login (1-Click)
              </p>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const p: UserProfile = { uid: 'demo_super_admin', email: 'ankit111pandey@gmail.com', name: 'Super Admin (Demo)', role: 'super-admin', accountStatus: 'active' };
                    localStorage.setItem('libstack_user_profile', JSON.stringify(p));
                    window.dispatchEvent(new CustomEvent('demo-login', { detail: p }));
                    toast.success("Logged in as Super Admin");
                  }}
                  className="p-2 rounded-xl bg-white hover:bg-blue-100/70 border border-blue-200/80 text-[11px] font-bold text-slate-800 text-left transition-all shadow-2xs"
                >
                  👑 Super Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p: UserProfile = { uid: 'demo_lib_admin', email: 'admin@studynest.com', name: 'Library Owner (Demo)', role: 'library-admin', libraryId: 'demo-library', accountStatus: 'active', approvalStatus: 'approved', verificationStatus: 'approved' };
                    localStorage.setItem('libstack_user_profile', JSON.stringify(p));
                    window.dispatchEvent(new CustomEvent('demo-login', { detail: p }));
                    toast.success("Logged in as Library Admin");
                  }}
                  className="p-2 rounded-xl bg-white hover:bg-blue-100/70 border border-blue-200/80 text-[11px] font-bold text-slate-800 text-left transition-all shadow-2xs"
                >
                  🏢 Library Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p: UserProfile = { uid: 'demo_lib_staff', email: 'staff@studynest.com', name: 'Front Desk Staff (Demo)', role: 'library-staff', libraryId: 'demo-library', accountStatus: 'active', approvalStatus: 'approved' };
                    localStorage.setItem('libstack_user_profile', JSON.stringify(p));
                    window.dispatchEvent(new CustomEvent('demo-login', { detail: p }));
                    toast.success("Logged in as Library Staff");
                  }}
                  className="p-2 rounded-xl bg-white hover:bg-blue-100/70 border border-blue-200/80 text-[11px] font-bold text-slate-800 text-left transition-all shadow-2xs"
                >
                  📋 Library Staff
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p: UserProfile = { uid: 'demo_student_uid', email: 'student.demo@libstack.com', name: 'Rahul Sharma (Demo)', phone: '9876543210', role: 'student', libraryId: 'demo-library', accountStatus: 'active', approvalStatus: 'approved' };
                    localStorage.setItem('libstack_user_profile', JSON.stringify(p));
                    window.dispatchEvent(new CustomEvent('demo-login', { detail: p }));
                    toast.success("Logged in as Demo Student");
                    navigate('/student/dashboard');
                  }}
                  className="p-2 rounded-xl bg-white hover:bg-blue-100/70 border border-blue-200/80 text-[11px] font-bold text-slate-800 text-left transition-all shadow-2xs"
                >
                  🎓 Student
                </button>
              </div>
            </div>
            
            <p className="mt-4 text-center text-[10px] text-slate-400 font-medium">
              By continuing, you agree to our <a href="#" className="underline hover:text-slate-600">Terms of Service</a> and <a href="#" className="underline hover:text-slate-600">Privacy Policy</a>.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Footer support info */}
      {!library && (
        <div className="fixed bottom-6 w-full text-center pointer-events-none hidden lg:block">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
            LibStack Enterprise Solution © 2026
          </p>
        </div>
      )}

      {/* Forgot Password Dialog */}
      {isResetDialogOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-md animate-in fade-in duration-300">
          <Card className="w-full max-w-md rounded-[15px] border-none shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <CardHeader className="text-center bg-white pt-10 pb-6">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[15px] bg-blue-100 text-blue-600 shadow-inner ring-4 ring-blue-50">
                <ShieldCheck size={32} />
              </div>
              <CardTitle className="text-2xl font-black text-slate-800">Reset Password</CardTitle>
              <CardDescription className="font-bold text-slate-500 mt-1">Verify identity via mobile OTP</CardDescription>
            </CardHeader>
            <CardContent className="px-10 pb-10">
              {!isForgotPassMode ? (
                <div className="space-y-5">
                  {!verificationId ? (
                    <>
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Registered Mobile Number</Label>
                        <Input type="tel" placeholder="10-digit mobile" className="rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/50" value={resetPhone} onChange={e => setResetPhone(e.target.value)} />
                      </div>
                      <Button onClick={() => handleSendOTP(resetPhone, true)} disabled={isSubmitting || countdown > 0} className="w-full h-14 rounded-[15px] font-black text-base shadow-xl shadow-primary/25">
                         {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                         {countdown > 0 ? `Resend in ${countdown}s` : 'Send OTP'}
                      </Button>
                    </>
                  ) : (
                    <form onSubmit={handleResetPasswordOTP} className="space-y-5">
                      <div className="space-y-3">
                        <Label className="text-sm font-bold text-slate-600">Enter 6-digit OTP sent to {resetPhone}</Label>
                        <Input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" className="rounded-[15px] h-16 text-center text-3xl tracking-[0.8em] font-black font-mono border-slate-200 focus:border-primary shadow-inner bg-slate-50/50" value={otp} onChange={e => setOtp(e.target.value)} required />
                      </div>
                      <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-[15px] font-black text-base shadow-xl shadow-primary/25">Verify OTP</Button>
                    </form>
                  )}
                  <Button variant="ghost" onClick={async () => {
                    setIsResetDialogOpen(false);
                    setVerificationId(null);
                    sessionStorage.removeItem('isResettingPassword');
                    if (auth.currentUser) await signOut(auth);
                  }} className="w-full h-12 rounded-[15px] font-bold text-slate-500 hover:bg-slate-100">Cancel</Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <form onSubmit={handleUpdatePassword} className="space-y-5">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">New Password</Label>
                      <Input type="password" placeholder="••••••••" className="rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/50" value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
                      <p className="text-[9px] text-slate-500 font-medium px-2">Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char.</p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Confirm New Password</Label>
                      <Input type="password" placeholder="••••••••" className="rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/50" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
                    </div>
                    <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-[15px] font-black text-base shadow-xl shadow-primary/25">Update Password</Button>
                  </form>
                  <Button variant="ghost" onClick={async () => {
                    setIsResetDialogOpen(false);
                    setIsForgotPassMode(false);
                    sessionStorage.removeItem('isResettingPassword');
                    if (auth.currentUser) await signOut(auth);
                  }} className="w-full h-12 rounded-[15px] font-bold text-slate-500 hover:bg-slate-100">Cancel</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function RegisterPage() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [name, setName] = useState(location.state?.name || '');
  const [libName, setLibName] = useState('');
  const [gst, setGst] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [existingRequestError, setExistingRequestError] = useState<string | null>(location.state?.error || null);
  const [emailFieldError, setEmailFieldError] = useState<string | null>(null);
  const [phoneFieldError, setPhoneFieldError] = useState<string | null>(null);
  const navigate = useNavigate();
  const [step, setStep] = useState(1);

  // Dynamic subscriptions data
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [durations, setDurations] = useState<BillingDuration[]>([]);
  const [billingSettings, setBillingSettings] = useState<any>(null);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<BillingDuration | null>(null);

  useEffect(() => {
    const loadBillingData = async () => {
      try {
        const fetchedPlans = await getSubscriptionPlans();
        const fetchedDurations = await getBillingDurations();
        const settings = await getBillingSettings();
        
        setPlans(fetchedPlans);
        setDurations(fetchedDurations);
        setBillingSettings(settings);

        // Filter out 'custom' plans which are restricted for Super Admin setup
        const availablePlans = fetchedPlans.filter(p => p.isActive && !p.isCustom);
        if (availablePlans.length > 0) {
          setSelectedPlan(availablePlans[1] || availablePlans[0]);
        }
        
        const activeDurations = fetchedDurations.filter(d => d.isActive);
        if (activeDurations.length > 0) {
          setSelectedDuration(activeDurations[0]);
        }
      } catch (err) {
        console.error("Failed to load dynamic billing data on registration:", err);
      }
    };
    loadBillingData();
  }, []);

  const pricingBreakdown = useMemo(() => {
    if (!selectedPlan || !selectedDuration) return null;
    const monthlyPrice = selectedPlan.price;
    const months = selectedDuration.months;
    const discountPercent = selectedDuration.discountPercent;
    const gstPercent = billingSettings?.gstPercentage ?? 18;

    const subtotal = monthlyPrice * months;
    const discountAmount = Math.round((subtotal * discountPercent) / 100);
    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const gstAmount = Math.round((taxableAmount * gstPercent) / 100);
    const finalAmount = taxableAmount + gstAmount;

    return {
      monthlyPrice,
      months,
      discountPercent,
      subtotal,
      discountAmount,
      taxableAmount,
      gstAmount,
      finalAmount,
    };
  }, [selectedPlan, selectedDuration, billingSettings]);

  const handleNextStep = () => {
    if (step === 1) {
      if (!name.trim()) { toast.error("Admin Full Name is required."); return; }
      if (!email.trim()) { toast.error("Email Address is required."); return; }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) { toast.error("Please enter a valid email address."); return; }
      if (emailFieldError) { toast.error(emailFieldError); return; }
      if (!phone.trim()) { toast.error("Contact Phone is required."); return; }
      const cleanPhoneCheck = phone.replace(/\D/g, '').replace(/^91/, '');
      if (cleanPhoneCheck.length < 10) { toast.error("Please enter a valid 10-digit mobile number."); return; }
      if (phoneFieldError) { toast.error(phoneFieldError); return; }
      setStep(2);
    } else if (step === 2) {
      if (!libName.trim()) { toast.error("Library Name is required."); return; }
      setStep(3);
    }
  };

  const canGoToStep = (targetStep: number) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanPhoneCheck = phone.replace(/\D/g, '').replace(/^91/, '');
    const isStep1Valid = !!(name.trim() && email.trim() && emailRegex.test(email.trim()) && phone.trim() && cleanPhoneCheck.length >= 10 && !emailFieldError && !phoneFieldError);
    if (targetStep === 1) return true;
    if (targetStep === 2) return isStep1Valid;
    if (targetStep === 3) return isStep1Valid && !!libName.trim();
    return false;
  };

  useEffect(() => {
    if (location.state?.error) {
      setExistingRequestError(location.state.error);
    }
    if (location.state?.email) {
      setEmail(location.state.email);
    }
    if (location.state?.name) {
      setName(location.state.name);
    }
  }, [location.state]);

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    const error = validatePassword(val);
    if (val && error) {
      setPasswordError(error);
    } else {
      setPasswordError('');
    }
  };

  const handleRegister = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (step < 3) {
      handleNextStep();
      return;
    }

    setExistingRequestError(null);
    setEmailFieldError(null);
    setPhoneFieldError(null);
    
    // Specific field-level validation messages
    if (!name.trim()) { toast.error("Admin Name is required."); setStep(1); return; }
    if (!email.trim()) { toast.error("Email is required."); setStep(1); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) { toast.error("Please enter a valid email address."); setStep(1); return; }
    if (!phone.trim()) { toast.error("Contact Phone is required."); setStep(1); return; }
    const cleanPhoneCheck = phone.replace(/\D/g, '').replace(/^91/, '');
    if (cleanPhoneCheck.length < 10) { toast.error("Please enter a valid 10-digit mobile number."); setStep(1); return; }
    
    if (!libName.trim()) { toast.error("Library Name is required."); setStep(2); return; }
    
    if (!password.trim()) { toast.error("Password is required."); return; }
    const pwdErr = validatePassword(password);
    if (pwdErr) {
      setPasswordError(pwdErr);
      toast.error("Please fix the password validation requirements.");
      return;
    }

    if (!selectedPlan || !selectedDuration || !pricingBreakdown) {
      toast.error("Please select a subscription plan and billing duration.");
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '');
      const normEmail = email.trim().toLowerCase();

      // Check existing admin_requests or users by phone or email via backend API
      const [emailStatusResp, phoneStatusResp] = await Promise.all([
        fetch('/api/auth/registration-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: normEmail })
        }),
        fetch('/api/auth/registration-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: cleanPhone })
        })
      ]);

      const emailStatus = await emailStatusResp.json();
      const phoneStatus = await phoneStatusResp.json();

      if (emailStatus.status === 'found') {
        const msg = emailStatus.approvalStatus === 'approved'
          ? "This email address is already registered. Please enter a different email address or log in."
          : "A registration request for this email address has already been submitted and is pending Super Admin approval.";
        setEmailFieldError(msg);
        setExistingRequestError(msg);
        toast.error(msg);
        setIsSubmitting(false);
        setStep(1);
        return;
      }

      if (phoneStatus.status === 'found') {
        const msg = phoneStatus.approvalStatus === 'approved'
          ? "This phone number is already in use. Please enter a different phone number."
          : "A registration request for this phone number has already been submitted and is pending Super Admin approval.";
        setPhoneFieldError(msg);
        setExistingRequestError(msg);
        toast.error(msg);
        setIsSubmitting(false);
        setStep(1);
        return;
      }

      // Step 1: Check mobile uniqueness via API
      const checkResp = await fetch('/api/auth/check-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });
      const checkData = await checkResp.json();
      
      if (checkData.registered) {
        const msg = "This phone number is already in use. Please enter a different phone number.";
        setPhoneFieldError(msg);
        setExistingRequestError(msg);
        toast.error(msg);
        setIsSubmitting(false);
        setStep(1);
        return;
      }

      // Create auth user
      const res = await createUserWithEmailAndPassword(auth, email, password);
      
      // Store pending admin profile with subscription details
      const newUser: UserProfile = {
        uid: res.user.uid,
        email: email,
        role: 'library-admin',
        name: name,
        phone: phone,
        approvalStatus: 'pending',
        verificationStatus: 'pending',
        accountStatus: 'inactive',
        registrationDetails: {
          libraryName: libName,
          gstNumber: gst,
          phone: phone,
          subscriptionPlanId: selectedPlan.id,
          subscriptionPlanName: selectedPlan.name,
          subscriptionPlan: selectedPlan,
          totalSeats: selectedPlan.seatLimit,
          billingDurationId: selectedDuration.id,
          billingDurationMonths: selectedDuration.months,
          billingDurationName: selectedDuration.name,
          discountAppliedPercent: selectedDuration.discountPercent,
          gstPercentage: billingSettings?.gstPercentage ?? 18,
          calculatedPricing: pricingBreakdown,
          createdAt: new Date().toISOString()
        }
      };
      
      await setDoc(doc(db, 'users', res.user.uid), newUser);
      await addDoc(collection(db, 'admin_requests'), {
        ...newUser,
        createdAt: serverTimestamp()
      });
      
      logAudit('registration_submitted', { email, phone, libraryName: libName, planId: selectedPlan.id });

      // Notify Super Admin via API (to bypass read permissions)
      await fetch('/api/auth/notify-super-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'New Library Registration',
          message: `New library "${libName}" registered by ${name} on ${selectedPlan.name} Plan (${selectedPlan.seatLimit} seats). Duration: ${selectedDuration.name}. Approval pending.`,
          type: 'system',
          link: '/admin/dashboard'
        })
      });
      
      toast.success(`Registration submitted for ${selectedPlan.name}! Pending Super Admin approval.`);
      navigate('/');
    } catch (error: any) {
      setIsSubmitting(false);
      console.error('Registration Error:', error);
      if (error.code === 'auth/email-already-in-use') {
        const msg = "This email address is already registered. Please enter a different email address or log in.";
        setEmailFieldError(msg);
        setExistingRequestError(msg);
        toast.error(msg);
        setStep(1);
      } else {
        toast.error('There was an issue with registration. Please contact the Admin.');
      }
    }
  };

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const cleanPhoneNum = phone.replace(/\D/g, '').replace(/^91/, '');
  const isPhoneValid = cleanPhoneNum.length >= 10;
  const isPasswordValid = password.trim().length > 0 && !validatePassword(password);

  const isFormValid = !!(
    name.trim() &&
    isEmailValid &&
    isPhoneValid &&
    libName.trim() &&
    isPasswordValid &&
    !emailFieldError &&
    !phoneFieldError &&
    !passwordError &&
    !existingRequestError &&
    selectedPlan &&
    selectedDuration &&
    pricingBreakdown
  );

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      handleNextStep();
      return;
    }
    if (!isFormValid || isSubmitting) {
      if (emailFieldError || phoneFieldError || existingRequestError) {
        toast.error("Please resolve registration field errors before submitting.");
      } else {
        toast.error("Please complete all required fields correctly.");
      }
      return;
    }
    handleRegister(e);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 py-8">
      <Card className="w-full max-w-2xl border-none shadow-2xl rounded-[15px] overflow-hidden">
        <CardHeader className="text-center bg-white pb-2 pt-6">
          <CardTitle className="text-2xl font-black text-slate-900">Library Registration</CardTitle>
          <CardDescription className="text-sm text-slate-500">
            Create your account and choose a subscription plan to get started
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 sm:p-8 pt-4">
          {existingRequestError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-800 rounded-[15px] flex items-start gap-3 text-xs font-medium shadow-sm">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed font-semibold">
                {existingRequestError}
              </div>
            </div>
          )}

          {/* Dynamic 3-Step Wizard Layout */}
          <div className="flex flex-col gap-4 mb-8">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-[0.15em] text-slate-400">
                {step === 1 && "Step 1: Admin Profile"}
                {step === 2 && "Step 2: Library Setup"}
                {step === 3 && "Step 3: Choose Plan & Password"}
              </span>
              <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 rounded-[15px] font-bold px-3 py-1">
                Step {step} of 3
              </Badge>
            </div>
            
            {/* Progress line */}
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-300 rounded-full" 
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>

            {/* Step Pills Buttons */}
            <div className="grid grid-cols-3 gap-2 mt-2">
              <button
                type="button"
                onClick={() => canGoToStep(1) && setStep(1)}
                className={cn(
                  "h-10 text-xs font-black transition-all border rounded-[15px] flex items-center justify-center px-1",
                  step === 1
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-white text-slate-500 hover:text-slate-800 border-slate-200 hover:bg-slate-50"
                )}
              >
                1. Personal
              </button>
              <button
                type="button"
                disabled={!canGoToStep(2)}
                onClick={() => canGoToStep(2) && setStep(2)}
                className={cn(
                  "h-10 text-xs font-black transition-all border rounded-[15px] flex items-center justify-center px-1 disabled:opacity-50 disabled:cursor-not-allowed",
                  step === 2
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-white text-slate-500 hover:text-slate-800 border-slate-200 hover:bg-slate-50"
                )}
              >
                2. Setup
              </button>
              <button
                type="button"
                disabled={!canGoToStep(3)}
                onClick={() => canGoToStep(3) && setStep(3)}
                className={cn(
                  "h-10 text-xs font-black transition-all border rounded-[15px] flex items-center justify-center px-1 disabled:opacity-50 disabled:cursor-not-allowed",
                  step === 3
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-white text-slate-500 hover:text-slate-800 border-slate-200 hover:bg-slate-50"
                )}
              >
                3. Plan & Credentials
              </button>
            </div>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-6">
            {step === 1 && (
              <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1">
                    Admin Full Name <span className="text-red-500 font-bold">*</span>
                  </Label>
                  <Input placeholder="Your Full Name" value={name} maxLength={30} onChange={e => setName(e.target.value)} className="rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/30" />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1">
                      Email Address <span className="text-red-500 font-bold">*</span>
                    </Label>
                    <Input 
                      type="email" 
                      placeholder="admin@library.com" 
                      value={email} 
                      onChange={e => {
                        setEmail(e.target.value);
                        if (emailFieldError) setEmailFieldError(null);
                        if (existingRequestError) setExistingRequestError(null);
                      }} 
                      className={cn(
                        "rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/30",
                        emailFieldError && "border-red-500 focus-visible:ring-red-500 bg-red-50/20"
                      )} 
                    />
                    {emailFieldError && (
                      <p className="text-xs text-red-500 font-bold px-1">{emailFieldError}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1">
                      Contact Phone <span className="text-red-500 font-bold">*</span>
                    </Label>
                    <Input 
                      placeholder="9876543210" 
                      value={phone} 
                      onChange={e => {
                        setPhone(e.target.value);
                        if (phoneFieldError) setPhoneFieldError(null);
                        if (existingRequestError) setExistingRequestError(null);
                      }} 
                      className={cn(
                        "rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/30",
                        phoneFieldError && "border-red-500 focus-visible:ring-red-500 bg-red-50/20"
                      )} 
                    />
                    {phoneFieldError && (
                      <p className="text-xs text-red-500 font-bold px-1">{phoneFieldError}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1">
                    Library Name <span className="text-red-500 font-bold">*</span>
                  </Label>
                  <Input placeholder="City Central Library" value={libName} maxLength={30} onChange={e => setLibName(e.target.value)} className="rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/30" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1">
                    GST Number <span className="text-slate-400 font-normal">(Optional)</span>
                  </Label>
                  <Input placeholder="22AAAAA0000A1Z5" value={gst} onChange={e => setGst(e.target.value)} className="rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/30" />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1">
                    Account Password <span className="text-red-500 font-bold">*</span>
                  </Label>
                  <Input 
                    type="password" 
                    placeholder="••••••••" 
                    value={password} 
                    onChange={e => handlePasswordChange(e.target.value)} 
                    className={cn("rounded-[15px] h-12 border-slate-200 focus:border-primary bg-slate-50/30", passwordError && "border-red-500 focus-visible:ring-red-500")} 
                  />
                  {passwordError ? (
                    <p className="text-xs text-red-500 font-semibold">{passwordError}</p>
                  ) : (
                    <p className="text-[10px] text-slate-400 font-medium px-1">Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char.</p>
                  )}
                </div>

                <div className="pt-2">
                  <SubscriptionPlanSelector
                    selectedPlanId={selectedPlan?.id || ''}
                    onSelectPlan={(plan) => setSelectedPlan(plan)}
                    allowCustom={false}
                    plans={plans}
                  />
                </div>

                {/* Duration Selection */}
                <div className="space-y-2 pt-2">
                  <Label className="text-xs font-black uppercase tracking-wider text-slate-600">Choose Subscription Duration <span className="text-red-500 font-bold">*</span></Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {durations.filter(d => d.isActive).map((dur) => {
                      const isSelected = selectedDuration?.id === dur.id;
                      return (
                        <div
                          key={dur.id}
                          onClick={() => setSelectedDuration(dur)}
                          className={cn(
                            "p-3 rounded-[12px] border-2 text-center cursor-pointer transition-all flex flex-col justify-center items-center gap-0.5",
                            isSelected
                              ? "border-primary bg-primary/5 text-slate-900"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          )}
                        >
                          <span className="text-xs font-bold leading-none">{dur.name}</span>
                          {dur.discountPercent > 0 && (
                            <span className="text-[9px] font-extrabold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full mt-1">
                              -{dur.discountPercent}% Off
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Real-Time Pricing Summary */}
                {pricingBreakdown && (
                  <div className="bg-slate-50/50 border border-slate-200/60 rounded-[15px] p-4 space-y-2 animate-in fade-in-50">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Pricing Summary</div>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Base Price ({selectedPlan?.name}):</span>
                        <span className="font-semibold">₹{pricingBreakdown.monthlyPrice}/mo</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal ({pricingBreakdown.months} Month{pricingBreakdown.months > 1 ? 's' : ''}):</span>
                        <span className="font-semibold">₹{pricingBreakdown.subtotal}</span>
                      </div>
                      {pricingBreakdown.discountPercent > 0 && (
                        <div className="flex justify-between text-emerald-600 font-bold">
                          <span>Duration Discount ({pricingBreakdown.discountPercent}%):</span>
                          <span>-₹{pricingBreakdown.discountAmount}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-600">
                        <span>Taxable Amount:</span>
                        <span className="font-semibold">₹{pricingBreakdown.taxableAmount}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>GST ({billingSettings?.gstPercentage ?? 18}%):</span>
                        <span className="font-semibold">₹{pricingBreakdown.gstAmount}</span>
                      </div>
                      <div className="border-t border-slate-200/80 pt-2 flex justify-between items-baseline">
                        <span className="font-extrabold text-slate-900 text-sm">Total Payable:</span>
                        <span className="text-xl font-black text-primary">₹{pricingBreakdown.finalAmount}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="pt-4 flex flex-col sm:flex-row gap-3">
              {step > 1 && (
                <Button variant="outline" type="button" onClick={() => setStep(prev => prev - 1)} className="flex-1 h-12 rounded-[15px] font-bold text-slate-600 border-slate-200 hover:bg-slate-50">
                  ← Back
                </Button>
              )}
              
              {step < 3 ? (
                <Button type="button" onClick={handleNextStep} className="flex-1 h-12 rounded-[15px] font-bold text-base bg-primary text-white hover:bg-primary/95 shadow-lg shadow-primary/10 transition-all">
                  Next Step →
                </Button>
              ) : (
                <Button type="submit" className="flex-1 h-12 rounded-[15px] font-bold text-base shadow-lg hover:shadow-xl transition-all" disabled={isSubmitting || !isFormValid}>
                  {isSubmitting && <Loader2 className="animate-spin h-5 w-5 mr-2" />} Submit Registration Request
                </Button>
              )}
            </div>

            <div className="text-center pt-2">
              {location.state?.from === 'landing' ? (
                <Button variant="ghost" type="button" onClick={() => navigate('/')} className="h-10 rounded-[15px] text-xs font-black uppercase tracking-wider text-slate-400 hover:text-slate-600">Back to Website</Button>
              ) : (
                <Button variant="ghost" type="button" onClick={() => navigate('/admin/login')} className="h-10 rounded-[15px] text-xs font-black uppercase tracking-wider text-slate-400 hover:text-slate-600">Back to Login</Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export const ThemeContext = React.createContext<{ theme: keyof typeof themes, setTheme: (t: keyof typeof themes) => void }>({ theme: 'light', setTheme: () => {} });

function MainApp() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('libstack_user_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.uid) return parsed;
      }
    } catch (e) {}
    return null;
  });

  const updateUserState = (newUser: UserProfile | null) => {
    setUser(newUser);
    try {
      if (newUser) {
        localStorage.setItem('libstack_user_profile', JSON.stringify(newUser));
      } else {
        localStorage.removeItem('libstack_user_profile');
      }
    } catch (e) {
      console.warn("Failed to persist user profile in localStorage:", e);
    }
  };

  const [pendingAdminsCount, setPendingAdminsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const { theme, setTheme } = useContext(ThemeContext);
  const [library, setLibrary] = useState<Library | null>(() => {
    try {
      const saved = localStorage.getItem('libstack_cached_library');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  const [activeView, setActiveView] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const viewParam = params.get('view') || params.get('tab');
      if (viewParam) return viewParam;
      const saved = localStorage.getItem('libstack_active_view');
      if (saved) return saved;
    } catch (e) {}
    return 'dashboard';
  });

  const handleActiveViewChange = (newView: string) => {
    setActiveView(newView);
    try {
      localStorage.setItem('libstack_active_view', newView);
      const url = new URL(window.location.href);
      url.searchParams.set('view', newView);
      window.history.replaceState({}, '', url.toString());
      
      // Scroll to top
      const mainContent = document.querySelector('main');
      if (mainContent) {
        mainContent.scrollTop = 0;
      }
    } catch (e) {}
  };

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [notificationTargetId, setNotificationTargetId] = useState<string | null>(null);
  const [showLibrarySelector, setShowLibrarySelector] = useState(false);
  const [tempUser, setTempUser] = useState<UserProfile | null>(null);
  const [userMemberships, setUserMemberships] = useState<LibraryMembership[]>([]);

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    if (user?.role !== 'super-admin') {
      setPendingAdminsCount(0);
      return;
    }
    const q = query(
      collection(db, 'users'),
      where('approvalStatus', '==', 'pending')
    );
    const unsub = onSnapshot(q, (snap) => {
      setPendingAdminsCount(snap.docs.length);
    }, (err) => {
      console.error("Pending admins count listener error:", err);
    });
    return () => unsub();
  }, [user?.role]);
  
  const toggleNotifPanel = async (open: boolean) => {
    if (!open && isNotifOpen) {
      // Closing the panel, mark all as read
      await markNotifsRead();
    }
    setIsNotifOpen(open);
  };

  const activeTheme = themes[theme];


  // Resolve library globally for guest/unauthenticated users visiting a library tenant page (so PWA installation and branding matches the library)
  useEffect(() => {
    const path = window.location.pathname;
    const isTenantPath = path.startsWith('/s/') || path.startsWith('/a/');
    if (isTenantPath) {
      const parts = path.split('/');
      const identifier = parts[2];
      
      // Don't re-fetch if we already have the correct library
      if (identifier && (library?.slug === identifier || library?.code === identifier)) {
          return;
      }

      if (identifier) {
        fetch(`/api/libraries/resolve/${identifier}`)
          .then(res => {
            if (res.ok || res.status === 304) return res.json().catch(() => null);
            throw new Error('Failed to resolve');
          })
          .then(data => {
            if (data) {
              setLibrary(data);
            }
          })
          .catch(err => {
            console.error("Failed to resolve library from path:", err);
          });
      }
    }
  }, [location.pathname, library]); // Still need library in deps to know when it's updated


  useEffect(() => {
    const path = window.location.pathname;
    const isTenantPath = path.startsWith('/s/') || path.startsWith('/a/');

    if (!user) {
      if (!isTenantPath) {
        setLibrary(null);
        try {
          localStorage.removeItem('libstack_cached_library');
        } catch (e) {}
      }
      return;
    }

    if (user.role === 'super-admin') {
      setLibrary(null);
      return;
    }

    let unsub: (() => void) | null = null;

    const setupLibraryListener = async () => {
      try {
        if (user.role === 'library-admin') {
          const q = query(collection(db, 'libraries'), where('ownerUid', '==', user.uid));
          unsub = onSnapshot(q, (snap) => {
            if (!snap.empty) {
              const data = snap.docs[0].data() as Record<string, any>;
              const libData = { id: snap.docs[0].id, ...data } as Library;
              setLibrary(libData);
              try {
                localStorage.setItem('libstack_cached_library', JSON.stringify(libData));
              } catch (e) {}
            }
          }, (err) => {
            console.error("Library snapshot listener error:", err);
          });
        } else if (user.libraryId) {
          unsub = onSnapshot(doc(db, 'libraries', user.libraryId), (docSnap) => {
            if (docSnap.exists()) {
              const libData = { id: docSnap.id, ...docSnap.data() } as Library;
              setLibrary(libData);
              try {
                localStorage.setItem('libstack_cached_library', JSON.stringify(libData));
              } catch (e) {}
            }
          }, (err) => {
            console.error("Library snapshot listener error:", err);
          });
        }
      } catch (err) {
        console.error("setupLibraryListener error:", err);
      }
    };

    setupLibraryListener();

    return () => {
      if (unsub) unsub();
    };
  }, [user]);

  useEffect(() => {
    if (!user?.uid) {
      setNotifications([]);
      return;
    }
    
    // Using a simple query without orderBy to avoid index requirements
    const q = query(
      collection(db, 'notifications'), 
      where('user_uid', '==', user.uid)
    );
    
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
      
      // Trigger toasts for new added notifications
      snap.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const notif = change.doc.data() as AppNotification;
          // Only toast if it's new (created in the last minute) to avoid old notifs on load
          const createdAt = notif.created_at?.toMillis?.() || notif.created_at?.seconds * 1000 || 0;
          if (Date.now() - createdAt < 60000) {
            const handleNotifRedirect = async () => {
              if (change.doc.id) {
                await markNotificationRead(change.doc.id);
              }
              const redirect = getNotificationRedirectView(notif, user.role);
              setActiveView(redirect.view);
              if (redirect.targetId) {
                setNotificationTargetId(redirect.targetId);
              }
            };

            toast(notif.title, {
              description: notif.message,
              action: {
                label: 'View',
                onClick: handleNotifRedirect,
              },
              duration: 10000,
            });
            
            // Optional: Notification sound
            try {
              const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
              audio.volume = 0.5;
              audio.play().catch(() => {}); // Browser might block auto-play
            } catch (e) {}
          }
        }
      });

      // Sort in memory: newest first
      data.sort((a, b) => {
        const timeA = a.created_at?.toMillis?.() || a.created_at?.seconds * 1000 || 0;
        const timeB = b.created_at?.toMillis?.() || b.created_at?.seconds * 1000 || 0;
        return timeB - timeA;
      });
      
      setNotifications(data);
    }, (err) => {
      console.error("Notifications listener error:", err);
    });
    
    return () => unsub();
  }, [user?.uid]);

  const markNotifsRead = async () => {
    try {
      const unread = notifications.filter(n => !n.read);
      for (const n of unread) {
        await updateDoc(doc(db, 'notifications', n.id), { 
          read: true,
          read_at: serverTimestamp()
        });
      }
    } catch (err) {
      console.error("markNotifsRead error:", err);
    }
  };

  useEffect(() => {
    const handleDemoLogin = (e: any) => {
      setUser(e.detail);
      if (e.detail) {
        localStorage.setItem('libstack_user_profile', JSON.stringify(e.detail));
      }
      setLoading(false);
    };
    window.addEventListener('demo-login', handleDemoLogin);

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // Check if we are in the middle of a password reset flow
      const isResetting = sessionStorage.getItem('isResettingPassword') === 'true';

      if (firebaseUser) {
        if (isResetting) {
          // We are resetting password. Prevent App from setting 'user' state
          // which would trigger redirection to Dashboard.
          setLoading(false);
          return;
        }

        try {
          // Resolve profile & multi-library memberships using user-first auth architecture
          const { userProfile, memberships } = await resolveUserAndMemberships(firebaseUser);
          setUserMemberships(memberships);

          // If user belongs to multiple active libraries, trigger modal selection
          if (memberships.length > 1) {
            setTempUser(userProfile);
            setShowLibrarySelector(true);
            const session = await createAuthSession(userProfile, memberships);
            updateUserState(session.userProfile);
            setLoading(false);
            return;
          }

          // Single library membership or Super Admin
          const session = await createAuthSession(userProfile, memberships);
          
          // Sync claims with backend to ensure Firestore Rules performance
          try {
            const token = await firebaseUser.getIdToken();
            const syncResp = await fetch('/api/auth/sync-claims', {
              headers: { 'Authorization': `Bearer ${token}` }
            });
            if (syncResp.ok) {
              const syncData = await syncResp.json();
              if (syncData.synced) {
                // Force token refresh to pick up new claims immediately
                await firebaseUser.getIdToken(true);
              }
            }
          } catch (syncErr) {
            console.warn("Silent claims sync failed:", syncErr);
          }

          updateUserState({
            ...session.userProfile,
            role: session.role,
            libraryId: session.libraryId || undefined
          });

          logAudit('login_success', {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            phone: firebaseUser.phoneNumber,
            role: session.role,
            libraryId: session.libraryId
          });
          setLoading(false);
          return;
        } catch (authErr) {
          console.warn("User-first auth resolution fallback:", authErr);
        }

        try {
          let userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          let userData: UserProfile | null = null;
          let matchedUid = firebaseUser.uid;

          if (userDoc.exists()) {
            userData = userDoc.data() as UserProfile;
          } else {
            // Document not found by direct firebaseUser.uid.
            // Try querying 'users' and 'students' by phone or email
            const rawPhone = firebaseUser.phoneNumber || '';
            const phoneDigits = rawPhone.replace(/\D/g, '').replace(/^91/, '');
            const rawEmail = (firebaseUser.email || '').trim().toLowerCase();

            // 1. Query 'users' by phone
            if (phoneDigits && phoneDigits.length === 10) {
              const uQ = query(collection(db, 'users'), where('phone', 'in', [phoneDigits, '+91' + phoneDigits, '91' + phoneDigits]));
              const uSnap = await getDocs(uQ);
              if (!uSnap.empty) {
                matchedUid = uSnap.docs[0].id;
                userData = uSnap.docs[0].data() as UserProfile;
              }
            }

            // 2. Query 'users' by email
            if (!userData && rawEmail) {
              const uQ = query(collection(db, 'users'), where('email', '==', rawEmail));
              const uSnap = await getDocs(uQ);
              if (!uSnap.empty) {
                matchedUid = uSnap.docs[0].id;
                userData = uSnap.docs[0].data() as UserProfile;
              }
            }

            // 3. Query 'students' collection if not in 'users'
            if (!userData) {
              // Direct doc check first by UID
              try {
                const sDoc = await getDoc(doc(db, 'students', firebaseUser.uid));
                if (sDoc.exists()) {
                  const sData = sDoc.data();
                  matchedUid = sDoc.id;
                  userData = {
                    uid: matchedUid,
                    name: sData.name || 'Student',
                    email: sData.email || rawEmail || '',
                    phone: sData.phone || phoneDigits || '',
                    role: 'student',
                    libraryId: sData.status === 'left' || sData.status === 'left_library' ? undefined : sData.libraryId,
                    accountStatus: sData.status === 'left' || sData.status === 'left_library' ? 'left' : (sData.status === 'deactivated' ? 'inactive' : (sData.status || 'pending')),
                    approvalStatus: 'approved'
                  };
                }
              } catch (err) {
                console.warn("Direct student doc lookup error:", err);
              }

              if (!userData && rawEmail) {
                const sQ = query(collection(db, 'students'), where('email', '==', rawEmail));
                const sSnap = await getDocs(sQ);
                if (!sSnap.empty) {
                  const sDoc = sSnap.docs[0];
                  const sData = sDoc.data();
                  matchedUid = sDoc.id;
                  userData = {
                    uid: matchedUid,
                    name: sData.name || 'Student',
                    email: sData.email || rawEmail || '',
                    phone: sData.phone || phoneDigits || '',
                    role: 'student',
                    libraryId: sData.status === 'left' || sData.status === 'left_library' ? undefined : sData.libraryId,
                    accountStatus: sData.status === 'left' || sData.status === 'left_library' ? 'left' : (sData.status === 'deactivated' ? 'inactive' : (sData.status || 'pending')),
                    approvalStatus: 'approved'
                  };
                }
              }

              if (!userData && phoneDigits && phoneDigits.length === 10) {
                const sQ = query(collection(db, 'students'), where('phone', 'in', [phoneDigits, '+91' + phoneDigits, '91' + phoneDigits]));
                const sSnap = await getDocs(sQ);
                if (!sSnap.empty) {
                  const sDoc = sSnap.docs[0];
                  const sData = sDoc.data();
                  matchedUid = sDoc.id;
                  userData = {
                    uid: matchedUid,
                    name: sData.name || 'Student',
                    email: sData.email || rawEmail || '',
                    phone: sData.phone || phoneDigits,
                    role: 'student',
                    libraryId: sData.status === 'left' || sData.status === 'left_library' ? undefined : sData.libraryId,
                    accountStatus: sData.status === 'left' || sData.status === 'left_library' ? 'left' : (sData.status === 'deactivated' ? 'inactive' : (sData.status || 'pending')),
                    approvalStatus: 'approved'
                  };
                }
              }
            }

            // 4. Query 'admin_requests' collection by phone or email if not found
            if (!userData && phoneDigits && phoneDigits.length === 10) {
              const rQ = query(collection(db, 'admin_requests'), where('phone', 'in', [phoneDigits, '+91' + phoneDigits, '91' + phoneDigits]));
              const rSnap = await getDocs(rQ);
              if (!rSnap.empty) {
                const rDoc = rSnap.docs[0];
                const rData = rDoc.data();
                matchedUid = rData.uid || rDoc.id;
                userData = {
                  uid: matchedUid,
                  name: rData.name || 'Admin',
                  email: rData.email || rawEmail || '',
                  phone: rData.phone || phoneDigits,
                  role: 'library-admin',
                  approvalStatus: rData.approvalStatus || 'pending',
                  verificationStatus: rData.verificationStatus || 'pending',
                  accountStatus: rData.accountStatus || 'inactive',
                  registrationDetails: rData.registrationDetails
                };
              }
            }

            if (!userData && rawEmail) {
              const rQ = query(collection(db, 'admin_requests'), where('email', '==', rawEmail));
              const rSnap = await getDocs(rQ);
              if (!rSnap.empty) {
                const rDoc = rSnap.docs[0];
                const rData = rDoc.data();
                matchedUid = rData.uid || rDoc.id;
                userData = {
                  uid: matchedUid,
                  name: rData.name || 'Admin',
                  email: rData.email || rawEmail || '',
                  phone: rData.phone || phoneDigits,
                  role: 'library-admin',
                  approvalStatus: rData.approvalStatus || 'pending',
                  verificationStatus: rData.verificationStatus || 'pending',
                  accountStatus: rData.accountStatus || 'inactive',
                  registrationDetails: rData.registrationDetails
                };
              }
            }

            // If firebaseUser.uid is a secondary UID and matchedUid belongs to an existing primary account:
            if (userData && matchedUid && matchedUid !== firebaseUser.uid) {
              try {
                const resolveResp = await fetch('/api/auth/resolve-phone-user', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    phone: rawPhone || userData.phone,
                    email: rawEmail || userData.email,
                    firebaseUid: firebaseUser.uid
                  })
                });
                const resolveData = await resolveResp.json();
                if (resolveData.customToken) {
                  await signInWithCustomToken(auth, resolveData.customToken);
                  return;
                }
              } catch (e) {
                console.warn("Error resolving single UID:", e);
              }
            }
          }

          if (userData) {
            // Auto-promote main admin account to super-admin if email matches
            if (firebaseUser.email === 'ankit111pandey@gmail.com' && userData.role !== 'super-admin') {
              userData.role = 'super-admin';
              userData.accountStatus = 'active';
              await setDoc(doc(db, 'users', firebaseUser.uid), { role: 'super-admin', accountStatus: 'active' }, { merge: true });
              toast.success("Super Admin account successfully activated and verified!");
            }

            // Strict Access Validation
            if (userData.role !== 'super-admin') {
              const isPendingAdmin = userData.role === 'library-admin' && (userData.approvalStatus === 'pending' || userData.verificationStatus === 'pending');
              const isRejectedAdmin = userData.role === 'library-admin' && (userData.approvalStatus === 'rejected' || userData.verificationStatus === 'rejected');
              
              // Students are allowed if active or pending (onboarding)
              const isStudentUser = userData.role === 'student';
              const accStatus = userData.accountStatus as string | undefined;
              const isStudentAllowed = isStudentUser && (accStatus === 'active' || accStatus === 'pending' || accStatus === 'approved') && accStatus !== ('left' as any) && accStatus !== ('inactive' as any);

              if (userData.accountStatus !== 'active' && !isPendingAdmin && !isRejectedAdmin && !isStudentAllowed) {
                const errMsg = (isStudentUser && (accStatus === 'left' || accStatus === 'inactive'))
                  ? "Your library membership has ended or is inactive. You are not currently associated with any active library. Please contact your administrator to re-enroll."
                  : "Your account is not active. Please contact your library administrator.";
                toast.error(errMsg);
                updateUserState(null);
                await signOut(auth);
                setLoading(false);
                return;
              }

              const hasLibrary = userData.libraryId || (userData.memberships && Object.keys(userData.memberships).length > 0);
              if (!hasLibrary && !isPendingAdmin && !isRejectedAdmin) {
                const errMsg = isStudentUser
                  ? "You are not associated with an active library membership. Please contact your library administrator."
                  : "No library assigned. Please contact your library administrator.";
                toast.error(errMsg);
                updateUserState(null);
                await signOut(auth);
                setLoading(false);
                return;
              }
            }

            // Check if user has multiple memberships
            if (userData.memberships && Object.keys(userData.memberships).length > 1) {
              setTempUser({ ...userData, uid: matchedUid });
              setShowLibrarySelector(true);
              setLoading(false);
              return;
            }
            
            // Single membership fallback or current structure
            let currentLibraryId = userData.libraryId;
            let currentRole = userData.role;
            let currentStatus = userData.accountStatus;
            
            if (userData.memberships && Object.keys(userData.memberships).length === 1) {
              const libId = Object.keys(userData.memberships)[0];
              const mem = userData.memberships[libId];
              currentLibraryId = libId;
              currentRole = mem.role;
              currentStatus = mem.status as any;
            }

            if (currentRole === 'library-staff' && (currentStatus === 'released' || !currentLibraryId)) {
              await signOut(auth);
              updateUserState(null);
              setLoading(false);
              toast.error("Your staff account is currently not assigned to any library. Please contact your library administrator.");
              return;
            }

            updateUserState({ ...userData, uid: matchedUid, role: currentRole, libraryId: currentLibraryId });
            logAudit('login_success', { email: firebaseUser.email, phone: firebaseUser.phoneNumber, role: currentRole, libraryId: currentLibraryId });
          } else {
            // User doc does not exist yet (common during registration or UID mismatch)
            const p = window.location.pathname;
            if (p.includes('/register') || p.includes('/admin/register')) {
              setLoading(false);
              return;
            }

            if (firebaseUser.email === 'ankit111pandey@gmail.com') {
              const newUser: UserProfile = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || '',
                role: 'super-admin',
                name: firebaseUser.displayName || 'Super Admin',
                accountStatus: 'active'
              };
              await setDoc(doc(db, 'users', firebaseUser.uid), newUser);
              updateUserState(newUser);
              logAudit('super_admin_bootstrap', { email: firebaseUser.email });
            } else {
              // Check registration status by identifier (phone or email)
              try {
                const identifier = firebaseUser.phoneNumber || firebaseUser.email;
                if (identifier) {
                  const statusResp = await fetch('/api/auth/registration-status', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ identifier })
                  });
                  const statusData = await statusResp.json();
                  
                  if (statusData.status === 'found') {
                    if (statusData.approvalStatus === 'pending') {
                      await signOut(auth);
                      updateUserState(null);
                      const msg = "A registration request for this account has already been submitted and is pending Super Admin approval.";
                      toast.error(msg);
                      logAudit('pending_registration_login_attempt', { email: firebaseUser.email, phone: firebaseUser.phoneNumber });
                      setLoading(false);
                      if (!p.includes('/register') && !p.includes('/admin/register')) {
                        navigate('/register', {
                          state: {
                            email: firebaseUser.email || '',
                            name: firebaseUser.displayName || '',
                            error: msg
                          }
                        });
                      }
                      return;
                    }

                    const foundUser: UserProfile = {
                    uid: firebaseUser.uid,
                      email: firebaseUser.email || '',
                      phone: firebaseUser.phoneNumber || '',
                      role: (statusData.role || 'student') as any,
                      approvalStatus: statusData.approvalStatus || 'approved',
                      accountStatus: statusData.accountStatus || 'active',
                      name: firebaseUser.displayName || statusData.name || 'User'
                    };
                    updateUserState(foundUser);
                    logAudit('status_check_user_access', { identifier, method: firebaseUser.phoneNumber ? 'phone' : 'email' });
                    setLoading(false);
                    return;
                  }
                }
              } catch (statusErr) {
                console.error("Failed to check registration status:", statusErr);
              }

              // Before signing out, check if a valid user session is already cached in localStorage
              const saved = localStorage.getItem('libstack_user_profile');
              if (saved) {
                try {
                  const parsed = JSON.parse(saved);
                  if (parsed && parsed.uid) {
                    setUser(parsed);
                    setLoading(false);
                    return;
                  }
                } catch (e) {}
              }

              await signOut(auth);
              updateUserState(null);
              const msg = "Your account is not registered with any library. Please register or log in with your registered credentials.";
              toast.error(msg);
              logAudit('unauthorized_login_attempt', { email: firebaseUser.email, phone: firebaseUser.phoneNumber });
              if (!p.includes('/register') && !p.includes('/admin/register')) {
                navigate('/register', {
                  state: {
                    email: firebaseUser.email || '',
                    name: firebaseUser.displayName || '',
                    error: msg
                  }
                });
              }
            }
          }
        } catch (error) {
          console.error("Auth sync error:", error);
          const saved = localStorage.getItem('libstack_user_profile');
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              if (parsed && parsed.uid) {
                setUser(parsed);
                setLoading(false);
                return;
              }
            } catch (e) {}
          }
        }
      } else {
        // firebaseUser is null. Check if a active profile exists in localStorage
        const saved = localStorage.getItem('libstack_user_profile');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed && parsed.uid) {
              setUser(parsed);
              setLoading(false);
              return;
            }
          } catch (e) {}
        }
        setUser(null);
      }
      setLoading(false);
    });

    return () => {
      unsubscribe();
      window.removeEventListener('demo-login', handleDemoLogin);
    };
  }, []); 



  useEffect(() => {
    if (user && !loading) {
      const p = location.pathname;
      const isAuthPage = p === '/' || p === '/platform/login' || p === '/admin/login' || p === '/register' || p === '/student/login' || p === '/super-admin/login';
      
      if (isAuthPage) {
        if (user.role === 'super-admin') {
          navigate('/admin/dashboard', { replace: true });
        } else if (user.role === 'library-admin' || user.role === 'library-staff') {
          navigate('/admin/dashboard', { replace: true });
        } else if (user.role === 'student') {
          navigate('/student/dashboard', { replace: true });
        }
      }
    }
  }, [user, loading, location.pathname, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex flex-col justify-center items-center">
        <SkeletonDashboard className="w-full max-w-7xl" />
      </div>
    );
  }

  // Public Inquiry Form Route
  if (location.pathname.startsWith('/inquiry/')) {
    return <PublicInquiryForm />;
  }

  const confirmLogout = async () => {
    setShowLogoutConfirm(false);
    try {
      const role = user?.role;
      localStorage.removeItem('libstack_active_view');
      localStorage.removeItem('libstack_user_profile');
      sessionStorage.clear();
      await signOut(auth);
      updateUserState(null);
      toast.success('Logged out successfully');
      if (role === 'library-admin' || role === 'library-staff') navigate('/admin/login');
      else if (role === 'super-admin') navigate('/platform/login');
      else {
        navigate('/student/login');
      }
    } catch (err) {
      console.error("Logout error:", err);
      toast.error('Failed to logout');
    }
  };

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const handleSelectLibrary = async (selectedLibraryId: string) => {
    if (!user && !tempUser) return;
    const targetUser = tempUser || user;
    if (!targetUser) return;

    try {
      const session = await createAuthSession(targetUser, userMemberships, selectedLibraryId);
      updateUserState({
        ...session.userProfile,
        role: session.role,
        libraryId: session.libraryId || undefined
      });
      setShowLibrarySelector(false);
      setTempUser(null);
      toast.success('Switched active library workspace');
    } catch (err: any) {
      toast.error(err.message || 'Failed to switch library workspace');
    }
  };

  if (showLibrarySelector && (tempUser || user)) {
    const targetUser = tempUser || user!;
    const activeMems: LibraryMembership[] = userMemberships.length > 0 
      ? userMemberships 
      : (targetUser.memberships 
          ? Object.entries(targetUser.memberships).map(([libId, mem]) => ({
              id: `${targetUser.uid}_${libId}`,
              userId: targetUser.uid,
              libraryId: libId,
              libraryName: mem.libraryName,
              role: mem.role,
              status: mem.status as any,
              joinedAt: new Date().toISOString()
            }))
          : []);

    return (
      <LibrarySelectorModal
        isOpen={showLibrarySelector}
        onClose={() => {
          setShowLibrarySelector(false);
          setTempUser(null);
        }}
        memberships={activeMems}
        activeLibraryId={user?.libraryId}
        userName={targetUser.name || 'User'}
        onSelectLibrary={handleSelectLibrary}
      />
    );
  }

  if (!user) {
    return (
      <>
        <Routes>
          <Route path="/" element={<SaaSLandingPage />} />
          <Route path="/platform/login" element={<LoginPage type="platform" />} />
          <Route path="/super-admin/login" element={<LoginPage type="platform" />} />
          <Route path="/admin/login" element={<LoginPage type="admin" />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/student/login" element={<LoginPage type="student" />} />
          
          <Route path="/admin/register" element={<Navigate to="/register" replace />} />

          <Route path="/inquiry/:libraryId" element={<PublicInquiryForm />} />
          <Route path="*" element={<SaaSLandingPage />} />
        </Routes>
      </>
    );
  }

  const handleRequestReVerification = async () => {
    if (!user) return;
    try {
      const updates = {
        approvalStatus: 'pending' as const,
        verificationStatus: 'pending' as const,
        rejectionReason: deleteField()
      };
      await updateDoc(doc(db, 'users', user.uid), updates);
      setUser(prev => prev ? { ...prev, ...updates, rejectionReason: undefined } : null);
      toast.success('Re-verification requested');
    } catch (err) {
      console.error("Re-verification error:", err);
      toast.error('Failed to request re-verification');
    }
  };

  const isSuspended = library && (library.accountStatus === 'suspended' || library.accountStatus === 'inactive' || user.accountStatus === 'suspended');
  
  if (isSuspended && user.role !== 'super-admin') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden bg-slate-900 text-white">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-red-500/10 text-red-500">
              <Shield className="w-8 h-8" />
            </div>
            <CardTitle className="text-xl font-bold">Library Access Suspended</CardTitle>
          </CardHeader>
          <CardContent className="text-center px-8 pb-8 space-y-6">
            <p className="text-slate-300">
              Library access is currently suspended. Please contact your Library Administrator.
            </p>
            {library && (
              <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Library Administrator Email</p>
                <p className="text-sm font-mono text-primary-foreground">{library.ownerEmail || 'Contact Support'}</p>
              </div>
            )}
            <div className="pt-4 border-t border-white/10">
              <Button onClick={confirmLogout} variant="outline" className="w-full font-bold h-11 rounded-xl bg-transparent border-white/20 hover:bg-white/5 text-white">
                <LogOut className="w-4 h-4 mr-2" /> Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (user.role === 'library-admin' && (user.approvalStatus === 'pending' || user.verificationStatus === 'pending')) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden bg-orange-50 border border-orange-100">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-orange-100 text-orange-600">
              <Clock className="w-8 h-8" />
            </div>
            <CardTitle className="text-xl font-bold text-orange-900">Registration Under Review</CardTitle>
          </CardHeader>
          <CardContent className="text-center px-8 pb-8 space-y-6">
            <p className="text-slate-700 font-medium">
              Your registration request has been successfully submitted and is currently pending approval.
            </p>
            <p className="text-sm text-slate-500">
              Please wait for approval from the Super Admin to access your dashboard. We will notify you once your account is active.
            </p>
            <div className="pt-4 border-t border-orange-100/50">
              <Button onClick={confirmLogout} variant="outline" className="w-full font-bold">
                <LogOut className="w-4 h-4 mr-2" /> Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (user.approvalStatus === 'rejected' || user.verificationStatus === 'rejected') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden bg-red-50 border border-red-100">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-red-100 text-red-600">
              <XCircle className="w-8 h-8" />
            </div>
            <CardTitle className="text-xl font-bold text-red-900">Registration Rejected</CardTitle>
          </CardHeader>
          <CardContent className="text-center px-8 pb-8 space-y-6">
            <div className="space-y-2">
              <p className="text-red-700 font-medium">
                Your registration request has been rejected by the administrator.
              </p>
              {user.rejectionReason && (
                <div className="bg-white/50 border border-red-200 rounded-xl p-4 mt-4 text-left">
                  <p className="text-[10px] font-bold text-red-800 uppercase tracking-wider mb-1">Reason for Rejection</p>
                  <p className="text-sm text-slate-700 italic">"{user.rejectionReason}"</p>
                </div>
              )}
            </div>
            
            <div className="pt-2 flex flex-col gap-3">
              <Button onClick={handleRequestReVerification} className="w-full h-11 rounded-xl font-bold shadow-lg shadow-primary/20">
                Request Re-Verification
              </Button>
              <Button onClick={confirmLogout} variant="outline" className="w-full font-bold h-11 rounded-xl">
                <LogOut className="w-4 h-4 mr-2" /> Sign Out
              </Button>
            </div>

            <div className="bg-white/50 p-4 rounded-xl text-xs text-slate-500 space-y-2 border border-red-50/50">
              <p>Need help? Contact support:</p>
              <div className="flex items-center justify-center gap-2 font-bold text-primary">
                <Mail className="w-3 h-3" /> support@libstack.com
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={`flex flex-col min-h-screen bg-background text-foreground lg:flex-row theme-${theme}`}>
      <OfflineDetector />
      {/* Mobile Nav */}
      <MobileTopBar
        user={user}
        onToggleSidebar={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        onOpenNotifications={() => toggleNotifPanel(true)}
        unreadNotifications={notifications.some(n => !n.read)}
      />
      <BottomNav
        activeView={activeView}
        onViewChange={handleActiveViewChange}
      />

      <AppSidebar
        user={user}
        library={library}
        activeView={activeView}
        onViewChange={handleActiveViewChange}
        pendingAdminsCount={pendingAdminsCount}
        onLogout={handleLogout}
        isMobileOpen={isMobileMenuOpen}
        onMobileClose={() => setIsMobileMenuOpen(false)}
      />

      <main className="flex-1 flex flex-col min-w-0 lg:ml-72 bg-slate-50/50 relative overflow-x-hidden">
        {/* Desktop Header */}
        <header className="hidden lg:flex sticky top-0 z-40 h-20 items-center justify-between border-b bg-white/80 px-8 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-10 items-center gap-2 rounded-1xl bg-slate-100 px-4 py-2 border border-slate-200/50">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Workspace</span>
              <div className="h-4 w-[1px] bg-slate-300 mx-1"></div>
              <span className="text-sm font-black text-slate-800 tracking-tight">{activeView.replace(/_/g, ' ').toUpperCase()}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="relative h-11 w-11 rounded-[15px] bg-slate-100/50 hover:bg-slate-100 transition-all border border-slate-200/50" onClick={() => toggleNotifPanel(true)}>
                <Bell size={20} className="text-slate-600" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-2.5 right-2.5 h-2.5 w-2.5 rounded-full bg-red-500 border-2 border-white shadow-sm ring-2 ring-red-500/20"></span>
                )}
              </Button>

              <div className="flex items-center gap-4 pl-2">
                <div className="flex flex-col items-end text-right">
                  <span className="text-sm font-black text-slate-800 leading-tight">{user.name}</span>
                  <span className="text-[10px] font-bold text-primary uppercase tracking-[0.15em]">{user.role.replace('-', ' ')}</span>
                </div>
                <div className="relative group cursor-pointer" onClick={() => handleActiveViewChange('settings')}>
                  <div className="absolute -inset-1 bg-gradient-to-r from-primary to-blue-600 rounded-[15px] blur opacity-0 group-hover:opacity-20 transition duration-300"></div>
                  <div className="relative h-12 w-12 rounded-[15px] bg-slate-100 border-2 border-white shadow-sm flex items-center justify-center overflow-hidden ring-1 ring-slate-200/50 group-hover:ring-primary/30 transition-all">
                    <span className="text-lg font-black text-primary">{user.name?.charAt(0).toUpperCase()}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 p-4 pb-24 lg:p-8 bg-background overflow-y-auto">
          <ErrorBoundary fallbackTitle="Dashboard Error">
            {user.role === 'super-admin' && <SuperAdminDashboard user={user} activeView={activeView} onViewChange={handleActiveViewChange} targetId={notificationTargetId || undefined} />}
            {(user.role === 'library-admin' || user.role === 'library-staff') && <LibraryAdminDashboard user={user} activeTab={activeView} onTabChange={handleActiveViewChange} targetId={notificationTargetId || undefined} />}
            {user.role === 'student' && <StudentDashboard user={user} activeView={activeView} onViewChange={handleActiveViewChange} />}
          </ErrorBoundary>
        </div>
      </main>

      <NotificationsPanel
        isOpen={isNotifOpen}
        onClose={() => toggleNotifPanel(false)}
        notifications={notifications}
        user={user}
        onNavigate={(view, targetId) => {
          handleActiveViewChange(view);
          if (targetId) {
            setNotificationTargetId(targetId);
            setTimeout(() => setNotificationTargetId(null), 1000);
          }
        }}
        onMarkAllRead={markNotifsRead}
        onLightboxImage={(url) => setLightboxImage(url)}
      />




      {/* Image Lightbox Modal */}
      <Dialog open={!!lightboxImage} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-4xl p-2 bg-slate-950/95 border-slate-800 text-white backdrop-blur-2xl overflow-hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>Image Preview</DialogTitle>
          </DialogHeader>
          <div className="relative flex items-center justify-center p-2 min-h-[300px] max-h-[85vh]">
            {lightboxImage && (
              <img 
                src={lightboxImage} 
                alt="Notification Enlarged Image" 
                className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"
                referrerPolicy="no-referrer"
              />
            )}
            <Button
              variant="secondary"
              size="icon"
              className="absolute top-3 right-3 h-9 w-9 rounded-full bg-slate-800/80 hover:bg-slate-700 text-white border border-slate-700"
              onClick={() => setLightboxImage(null)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Sign Out Confirmation Dialog */}
      <Dialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <DialogContent className="max-w-sm rounded-3xl p-6 bg-white shadow-2xl border-0 overflow-hidden z-[110]">
          <DialogHeader className="space-y-1 text-center pb-2">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-red-100 text-red-600">
              <LogOut className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900">Sign Out</DialogTitle>
          </DialogHeader>
          <div className="text-center text-sm text-slate-600 py-3">
            Are you sure you want to sign out of your account? You will need to log back in to access your dashboard.
          </div>
          <div className="flex gap-3 mt-4">
            <Button
              variant="outline"
              className="flex-1 rounded-xl h-11 font-bold border-slate-200 hover:bg-slate-50 text-slate-700"
              onClick={() => setShowLogoutConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1 rounded-xl h-11 font-bold bg-red-600 hover:bg-red-700 text-white"
              onClick={confirmLogout}
            >
              Sign Out
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<keyof typeof themes>('ocean');
  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <BrowserRouter>
        <MainApp />
        <Toaster position="top-center" />
      </BrowserRouter>
    </ThemeContext.Provider>
  );
}

