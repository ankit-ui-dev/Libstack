/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, useParams } from 'react-router-dom';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, RecaptchaVerifier, signInWithPhoneNumber, updatePassword, PhoneAuthProvider, linkWithCredential, EmailAuthProvider, signInWithCustomToken, signInWithCredential } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, getDocs, query, where, orderBy, onSnapshot, collection, addDoc, serverTimestamp, deleteField, deleteDoc, increment, limit as firestoreLimit } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { UserProfile, UserRole, Library, AppNotification, OTPTracker } from './types';
import { themes } from './constants';
import { cn, getFriendlyErrorMessage } from './lib/utils';
import { logAudit } from './lib/logger';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Badge } from './components/ui/badge';
import { Toaster } from './components/ui/sonner';
import { toast } from 'sonner';
import { LibraryAdminDashboard } from './components/LibraryAdminDashboard';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import InvitationPage from './components/InvitationPage';
import { StudentDashboard } from './components/StudentDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicInquiryForm } from './components/PublicInquiryForm';
import { SaaSLandingPage } from './components/SaaSLandingPage';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Loader2, LogOut, Library as LibraryIcon, LayoutDashboard, Users, Armchair, CreditCard, CalendarCheck, Settings, Mail, Lock, User, HelpCircle, CheckCircle2, XCircle, Clock, Menu, Bell, X, Shield, Crown, Terminal, Check, Trash2, Phone, ShieldCheck, QrCode, AlertCircle, Eye as EyeIcon, Download, Smartphone, Share, Plus } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

function ProtectedRoute({ user, role, children }: { user: UserProfile | null, role?: UserRole | 'any', children: React.ReactNode }) {
  if (!user) {
    const p = window.location.pathname;
    if (p.startsWith('/super-admin') || p.startsWith('/platform')) return <Navigate to="/platform/login" replace />;
    if (p.startsWith('/admin')) return <Navigate to="/admin/login" replace />;
    if (p.startsWith('/s/')) return <Navigate to={p} replace />;
    return <Navigate to="/admin/login" replace />;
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

  useEffect(() => {
    const resolve = async () => {
      try {
        const resp = await fetch(`/api/libraries/resolve/${identifier}`);
        if (resp.ok) {
          const data = await resp.json();
          setLibrary(data);
        } else {
          setError("Library not found or invalid URL");
        }
      } catch (err) {
        setError("Network error. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    resolve();
  }, [identifier]);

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
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-3xl font-black text-slate-800 mb-2">404 - Page Not Found</h1>
          <p className="text-slate-600 text-sm font-medium mb-6">
            Invalid student login link. Please use the login link provided by your library.
          </p>
          <Button onClick={() => window.location.href = "/admin/login"} variant="outline" className="w-full font-bold h-11 rounded-xl">
            Go to Admin Portal
          </Button>
        </Card>
      </div>
    );
  }

  return <LoginPage type={type} library={library} />;
}

function LoginPage({ type, library }: { type: 'admin' | 'student' | 'platform', library?: any }) {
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
      toast.error(msg);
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
        toast.error(msg);
        logAudit('login_failed_unregistered_phone', { phone: phoneNumber });
        setIsSubmitting(false);
        return;
      }

      if (checkData.wrongLibrary) {
        const msg = `This mobile number is not registered under ${library?.name || 'this library'}. Please check your login link.`;
        setPhoneFormError(msg);
        toast.error(msg);
        logAudit('login_failed_wrong_library_phone', { phone: phoneNumber, libraryId: library?.id });
        setIsSubmitting(false);
        return;
      }

      if (checkData.duplicate) {
        const msg = 'This mobile number is already associated with another account. Please contact your library administrator.';
        setPhoneFormError(msg);
        toast.error(msg);
        logAudit('login_failed_duplicate_phone', { phone: phoneNumber });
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
              toast.error(msg);
              setIsSubmitting(false);
              return;
            }
            if (now.getTime() - lastReq.getTime() < 60000) {
              const msg = 'Please wait 60 seconds before resending.';
              setPhoneFormError(msg);
              toast.error(msg);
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
      toast.error(msg);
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
      toast.error(msg);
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
      toast.success('Verified successfully');
      // redirection handled by App.tsx useEffect
    } catch (error: any) {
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
        toast.error(msg);
        navigate('/register', {
          state: {
            email: normEmail,
            name: gUser.displayName || '',
            error: msg
          }
        });
        return;
      }

      toast.success('Logged in successfully');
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
            toast.success('Logged in successfully');
            return;
          }
        }
      }
      console.error(error);
      toast.error(getFriendlyErrorMessage(error) || 'Login failed');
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
        toast.error(msg);
        setIsSubmitting(false);
        return;
      }

      if (preCheck.status === 'wrong_library') {
        const msg = `This email address is not registered under ${library?.name || 'this library'}. Please check your login link.`;
        setEmailFormError(msg);
        toast.error(msg);
        setIsSubmitting(false);
        return;
      }

      if (preCheck.status === 'locked') {
        const msg = 'Your account has been temporarily locked for 24 hours due to multiple failed login attempts. Please try again later or reset your password.';
        setEmailFormError(msg);
        toast.error(msg);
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
        
        toast.success('Logged in successfully');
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
      toast.error(msg);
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

      {/* Branded Side Section (Desktop) or Header (Mobile) */}
      <div className={cn(
        "z-10 flex flex-col items-center justify-center p-8 lg:w-1/2 transition-all duration-700",
        library ? "bg-white/80 backdrop-blur-md border-r border-slate-100" : "w-full lg:w-full"
      )}>
        <div className="mb-8 flex flex-col items-center text-center animate-fade-in">
          <div className={cn(
            "mb-6 flex items-center justify-center rounded-3xl shadow-2xl transition-transform hover:scale-105 duration-500",
            library ? "h-24 w-24 bg-white p-2" : "h-20 w-20 bg-primary p-4 text-white"
          )}>
            {library?.branding?.logoUrl ? (
              <img src={library.branding.logoUrl} alt={library.name} className="h-full w-full object-contain rounded-1xl" />
            ) : (
              <LibraryIcon size={library ? 48 : 40} className={library ? "text-primary" : "text-white"} />
            )}
          </div>
          <h1 className="text-3xl lg:text-4xl font-black tracking-tight text-slate-900 drop-shadow-sm">
            {library?.name || 'LibStack'}
          </h1>
          <p className="mt-2 text-slate-600 font-medium max-w-sm">
            {library ? (
              <>
                <span className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-black uppercase tracking-widest">
                  {type === 'student' ? 'Student Portal' : 'Admin Portal'}
                </span>
              </>
            ) : (
              type === 'platform' ? 'Internal Platform Administration' : 
              type === 'admin' ? 'Library Administration Portal' : 'Student Access Portal'
            )}
          </p>
          
          {/* QR Code Section for Library Login */}
          {library && (
            <div className="mt-12 flex flex-col items-center gap-4 animate-in slide-in-from-bottom-4 duration-700">
              <AnimatePresence>
                {(!isMobile || showQR) && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9, height: 0 }}
                    animate={{ opacity: 1, scale: 1, height: 'auto' }}
                    exit={{ opacity: 0, scale: 0.9, height: 0 }}
                    className="p-4 bg-white rounded-3xl shadow-xl border border-slate-100 ring-4 ring-slate-50 overflow-hidden"
                  >
                    <QRCodeSVG 
                      value={loginUrl} 
                      size={140} 
                      level="H"
                      includeMargin={false}
                      imageSettings={library?.branding?.logoUrl ? {
                        src: library.branding.logoUrl,
                        x: undefined,
                        y: undefined,
                        height: 30,
                        width: 30,
                        excavate: true,
                      } : undefined}
                    />
                    <div className="mt-3 text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Scan to Login</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              
              {isMobile && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowQR(!showQR)}
                  className="rounded-full px-6 font-bold bg-white/50 backdrop-blur-sm border-slate-200"
                >
                  <QrCode className="w-4 h-4 mr-2" />
                  {showQR ? 'Hide QR Code' : 'Show QR Code'}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Login Form Section */}
      <div className={cn(
        "z-10 flex flex-col items-center justify-center p-4 transition-all duration-700",
        library ? "lg:w-1/2" : "w-full"
      )}>
        <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden rounded-[2.5rem]">
          <CardHeader className="text-center bg-white pt-10 pb-6">
            <CardTitle className="text-3xl font-black text-slate-800">Welcome Back</CardTitle>
            <CardDescription className="font-bold text-slate-500 mt-1">Sign in to your account</CardDescription>
          </CardHeader>
          <CardContent className="px-10 pb-10">
            <Tabs value={loginMethod} onValueChange={(v: any) => setLoginMethod(v)} className="mb-6">
              <TabsList className="flex items-center gap-1 rounded-1xl h-12 p-1 bg-slate-100 w-auto">
                <TabsTrigger value="otp" className="rounded-xl font-black text-xs uppercase tracking-widest">Mobile OTP</TabsTrigger>
                <TabsTrigger value="email" className="rounded-xl font-black text-xs uppercase tracking-widest">Email Login</TabsTrigger>
              </TabsList>
              
              <TabsContent value="otp" className="space-y-5 pt-4">
                {phoneFormError && (
                  <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{phoneFormError}</span>
                  </div>
                )}
                {!verificationId ? (
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <Label htmlFor="phone" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Mobile Number</Label>
                      <div className="relative group">
                        <div className="absolute -inset-0.5 bg-primary/10 rounded-1xl blur opacity-0 group-focus-within:opacity-100 transition duration-300"></div>
                        <div className="relative">
                          <Phone className="absolute left-4 top-3.5 h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors" />
                          <Input id="phone" type="tel" placeholder="10-digit mobile number" className="rounded-1xl h-12 pl-12 border-slate-200 focus:border-primary bg-slate-50/50" value={phone} onChange={e => { setPhone(e.target.value); if (phoneFormError) setPhoneFormError(null); }} />
                        </div>
                      </div>
                    </div>
                    <Button onClick={() => handleSendOTP(phone)} disabled={isSubmitting || countdown > 0} className="w-full h-14 rounded-1xl font-black text-base shadow-xl shadow-primary/25 bg-primary hover:bg-primary/90 transition-all active:scale-[0.98]">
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
                          "rounded-1xl h-16 text-center text-3xl tracking-[0.8em] font-black font-mono border-slate-200 focus:border-primary shadow-inner bg-slate-50/50 transition-colors",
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
                    <Button type="submit" disabled={isSubmitting || otp.length !== 6 || !!otpError} className="w-full h-14 rounded-1xl font-black text-base shadow-xl shadow-primary/25 bg-primary hover:bg-primary/90 transition-all active:scale-[0.98] disabled:opacity-50">
                      {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                      Verify & Login
                    </Button>
                    <div className="flex justify-between items-center text-xs">
                      <Button type="button" variant="link" onClick={() => { setVerificationId(null); setOtpError(null); setPhoneFormError(null); }} className="p-0 h-auto font-bold text-slate-500 hover:text-primary">Change Number</Button>
                      {countdown > 0 ? (
                        <span className="text-slate-400 font-bold">Resend in {countdown}s</span>
                      ) : (
                        <Button type="button" variant="link" onClick={() => handleSendOTP(phone)} className="p-0 h-auto font-black text-primary uppercase tracking-widest">Resend OTP</Button>
                      )}
                    </div>
                  </form>
                )}
              </TabsContent>
  
              <TabsContent value="email" className="space-y-5 pt-4">
                {emailFormError && (
                  <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{emailFormError}</span>
                  </div>
                )}
                <form onSubmit={handleEmailLogin} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Email Address</Label>
                    <div className="relative group">
                      <div className="absolute -inset-0.5 bg-primary/10 rounded-1xl blur opacity-0 group-focus-within:opacity-100 transition duration-300"></div>
                      <div className="relative">
                        <Mail className="absolute left-4 top-3.5 h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors" />
                        <Input id="email" type="email" placeholder="name@example.com" className="rounded-1xl h-12 pl-12 border-slate-200 focus:border-primary bg-slate-50/50" value={email} onChange={e => { setEmail(e.target.value); if (emailFormError) setEmailFormError(null); }} required />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Password</Label>
                      <Button type="button" variant="link" onClick={() => {
                        setIsResetDialogOpen(true);
                        setResetPhone(phone);
                      }} className="px-0 h-auto font-bold text-[10px] uppercase tracking-wider text-primary">
                        Forgot?
                      </Button>
                    </div>
                    <div className="relative group">
                      <div className="absolute -inset-0.5 bg-primary/10 rounded-1xl blur opacity-0 group-focus-within:opacity-100 transition duration-300"></div>
                      <div className="relative">
                        <Lock className="absolute left-4 top-3.5 h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors" />
                        <Input id="password" type="password" placeholder="••••••••" className="rounded-1xl h-12 pl-12 border-slate-200 focus:border-primary bg-slate-50/50" value={password} onChange={e => { setPassword(e.target.value); if (emailFormError) setEmailFormError(null); }} required />
                      </div>
                    </div>
                  </div>
                  <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-1xl font-black text-base shadow-xl shadow-primary/25 bg-primary hover:bg-primary/90 transition-all active:scale-[0.98]">
                    {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                    Sign In
                  </Button>
                </form>
              </TabsContent>

            </Tabs>
  
            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-100" /></div>
              <div className="relative flex justify-center text-[10px] uppercase tracking-[0.2em]"><span className="bg-white px-4 text-slate-400 font-black">Secure Gate</span></div>
            </div>
  
            <Button onClick={handleGoogleLogin} variant="outline" className="w-full h-14 rounded-1xl font-black text-slate-700 mb-2 shadow-sm border-slate-200 bg-white hover:bg-slate-50 transition-all">
              <svg className="mr-3 h-5 w-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </Button>
  
            {(type === 'admin' && !library) && (
              <div className="mt-8 text-center">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Not registered yet?</p>
                <Button variant="outline" onClick={() => navigate('/register')} className="w-full h-12 rounded-xl font-black text-primary bg-primary/5 border-primary/20 hover:bg-primary/10">
                  Register your Library
                </Button>
              </div>
            )}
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
          <Card className="w-full max-w-md rounded-[2rem] border-none shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <CardHeader className="text-center bg-white pt-10 pb-6">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-1xl bg-blue-100 text-blue-600 shadow-inner ring-4 ring-blue-50">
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
                        <Input type="tel" placeholder="10-digit mobile" className="rounded-1xl h-12 border-slate-200 focus:border-primary bg-slate-50/50" value={resetPhone} onChange={e => setResetPhone(e.target.value)} />
                      </div>
                      <Button onClick={() => handleSendOTP(resetPhone, true)} disabled={isSubmitting || countdown > 0} className="w-full h-14 rounded-1xl font-black text-base shadow-xl shadow-primary/25">
                         {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                         {countdown > 0 ? `Resend in ${countdown}s` : 'Send OTP'}
                      </Button>
                    </>
                  ) : (
                    <form onSubmit={handleResetPasswordOTP} className="space-y-5">
                      <div className="space-y-3">
                        <Label className="text-sm font-bold text-slate-600">Enter 6-digit OTP sent to {resetPhone}</Label>
                        <Input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" className="rounded-1xl h-16 text-center text-3xl tracking-[0.8em] font-black font-mono border-slate-200 focus:border-primary shadow-inner bg-slate-50/50" value={otp} onChange={e => setOtp(e.target.value)} required />
                      </div>
                      <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-1xl font-black text-base shadow-xl shadow-primary/25">Verify OTP</Button>
                    </form>
                  )}
                  <Button variant="ghost" onClick={async () => {
                    setIsResetDialogOpen(false);
                    setVerificationId(null);
                    sessionStorage.removeItem('isResettingPassword');
                    if (auth.currentUser) await signOut(auth);
                  }} className="w-full h-12 rounded-1xl font-bold text-slate-500 hover:bg-slate-100">Cancel</Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <form onSubmit={handleUpdatePassword} className="space-y-5">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">New Password</Label>
                      <Input type="password" placeholder="••••••••" className="rounded-1xl h-12 border-slate-200 focus:border-primary bg-slate-50/50" value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
                      <p className="text-[9px] text-slate-500 font-medium px-2">Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char.</p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Confirm New Password</Label>
                      <Input type="password" placeholder="••••••••" className="rounded-1xl h-12 border-slate-200 focus:border-primary bg-slate-50/50" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
                    </div>
                    <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-1xl font-black text-base shadow-xl shadow-primary/25">Update Password</Button>
                  </form>
                  <Button variant="ghost" onClick={async () => {
                    setIsResetDialogOpen(false);
                    setIsForgotPassMode(false);
                    sessionStorage.removeItem('isResettingPassword');
                    if (auth.currentUser) await signOut(auth);
                  }} className="w-full h-12 rounded-1xl font-bold text-slate-500 hover:bg-slate-100">Cancel</Button>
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
  const navigate = useNavigate();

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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setExistingRequestError(null);
    
    // Specific field-level validation messages
    if (!libName.trim()) { toast.error("Library Name is required."); return; }
    if (!phone.trim()) { toast.error("Contact Phone is required."); return; }
    if (!name.trim()) { toast.error("Admin Name is required."); return; }
    if (!email.trim()) { toast.error("Email is required."); return; }
    if (!password.trim()) { toast.error("Password is required."); return; }

    const error = validatePassword(password);
    if (error) {
      setPasswordError(error);
      return;
    }
    setIsSubmitting(true);
    try {
      const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '');
      const normEmail = email.trim().toLowerCase();

      // Check existing admin_requests or users by phone or email via backend API (bypassing client-side rules restriction for unauthenticated users)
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

      if (emailStatus.status === 'found' || phoneStatus.status === 'found') {
        const approvalStatus = emailStatus.approvalStatus || phoneStatus.approvalStatus;
        if (approvalStatus === 'approved') {
          toast.info('This mobile or email is already registered! Please log in.');
          setIsSubmitting(false);
          navigate('/admin/login');
          return;
        } else {
          const msg = "A registration request for this account has already been submitted and is pending Super Admin approval.";
          setExistingRequestError(msg);
          toast.error(msg);
          setIsSubmitting(false);
          return;
        }
      }

      // Step 1: Check mobile uniqueness via API
      const checkResp = await fetch('/api/auth/check-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });
      const checkData = await checkResp.json();
      
      if (checkData.registered) {
        const msg = "A registration request for this account has already been submitted and is pending Super Admin approval.";
        setExistingRequestError(msg);
        toast.error(msg);
        setIsSubmitting(false);
        return;
      }

      // Create auth user
      const res = await createUserWithEmailAndPassword(auth, email, password);
      
      // Store pending admin profile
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
          createdAt: new Date().toISOString()
        }
      };
      
      await setDoc(doc(db, 'users', res.user.uid), newUser);
      await addDoc(collection(db, 'admin_requests'), {
        ...newUser,
        createdAt: serverTimestamp()
      });
      
      logAudit('registration_submitted', { email, phone, libraryName: libName });

      // Notify Super Admin via API (to bypass read permissions)
      await fetch('/api/auth/notify-super-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'New Library Registration',
          message: `New library "${libName}" registered by ${name}. Approval pending.`,
          type: 'system',
          link: '/admin/dashboard'
        })
      });
      
      toast.success('Registration request submitted! Please wait for Super Admin approval.');
      navigate('/');
    } catch (error: any) {
      setIsSubmitting(false);
      console.error('Registration Error:', error);
      if (error.code === 'auth/email-already-in-use') {
        const msg = "A registration request for this account has already been submitted and is pending Super Admin approval.";
        setExistingRequestError(msg);
        toast.error(msg);
      } else {
        toast.error('There was an issue with registration. Please contact the Admin.');
      }
    }
  };

  const isFormValid = !!(libName.trim() && phone.trim() && name.trim() && email.trim() && password.trim());

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-md border-none shadow-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Library Registration</CardTitle>
          <CardDescription>Submit your library for approval</CardDescription>
        </CardHeader>
        <CardContent className="p-8 pt-0">
          {existingRequestError && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-start gap-3 text-xs font-medium shadow-sm">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed font-semibold">
                {existingRequestError}
              </div>
            </div>
          )}
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1">Library Name <span className="text-red-500 font-bold">*</span></Label>
              <Input placeholder="City Central Library" value={libName} maxLength={20} onChange={e => setLibName(e.target.value)} className="rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>GST Number <span className="text-slate-400 text-[10px] font-normal">(Optional)</span></Label>
                <Input placeholder="Optional" value={gst} onChange={e => setGst(e.target.value)} className="rounded-xl" />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">Contact Phone <span className="text-red-500 font-bold">*</span></Label>
                <Input placeholder="9876543210" value={phone} onChange={e => setPhone(e.target.value)} className="rounded-xl" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">Admin Name <span className="text-red-500 font-bold">*</span></Label>
              <Input placeholder="Your Name" value={name} maxLength={20}  onChange={e => setName(e.target.value)} className="rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">Email <span className="text-red-500 font-bold">*</span></Label>
              <Input type="email" placeholder="admin@library.com" value={email} onChange={e => setEmail(e.target.value)} className="rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">Password <span className="text-red-500 font-bold">*</span></Label>
              <Input 
                type="password" 
                placeholder="••••••••" 
                value={password} 
                onChange={e => handlePasswordChange(e.target.value)} 
                className={cn("rounded-xl", passwordError && "border-red-500 focus-visible:ring-red-500")} 
              />
              {passwordError && <p className="text-xs text-red-500 font-medium">{passwordError}</p>}
            </div>
            <Button type="submit" className="w-full h-11 rounded-xl font-bold mt-4 shadow-lg" disabled={isSubmitting || !isFormValid}>
              {isSubmitting && <Loader2 className="animate-spin h-4 w-4 mr-2" />} Submit Request
            </Button>
            <Button variant="ghost" type="button" onClick={() => navigate('/admin/login')} className="w-full h-11 rounded-xl">Back to Login</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export const ThemeContext = React.createContext<{ theme: keyof typeof themes, setTheme: (t: keyof typeof themes) => void }>({ theme: 'light', setTheme: () => {} });

function MainApp() {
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
    } catch (e) {}
  };

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [notificationTargetId, setNotificationTargetId] = useState<string | null>(null);
  const [showLibrarySelector, setShowLibrarySelector] = useState(false);
  const [tempUser, setTempUser] = useState<UserProfile | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [showPWAInstructionModal, setShowPWAInstructionModal] = useState(false);
  const [isStandaloneApp, setIsStandaloneApp] = useState(false);

  useEffect(() => {
    // Detect standalone mode
    const checkStandalone = () => {
      const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
      setIsStandaloneApp(standalone);
    };

    checkStandalone();
    
    try {
      const mediaQuery = window.matchMedia('(display-mode: standalone)');
      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener('change', checkStandalone);
      }
    } catch (e) {
      console.warn("MatchMedia listener error:", e);
    }

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      const dismissed = sessionStorage.getItem('pwa-prompt-dismissed');
      if (!dismissed) {
        setShowInstallPrompt(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handler);

    window.addEventListener('appinstalled', () => {
      setDeferredPrompt(null);
      setShowInstallPrompt(false);
      setIsStandaloneApp(true);
      toast.success('LibStack app installed successfully!');
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`User response to the install prompt: ${outcome}`);
        if (outcome === 'accepted') {
          setShowInstallPrompt(false);
          toast.success('Installing LibStack App...');
        }
        setDeferredPrompt(null);
      } catch (err) {
        console.error("Install prompt trigger error:", err);
        setShowPWAInstructionModal(true);
      }
    } else {
      setShowPWAInstructionModal(true);
    }
  };

  const handleDismissPrompt = () => {
    setShowInstallPrompt(false);
    sessionStorage.setItem('pwa-prompt-dismissed', 'true');
  };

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
  const navigate = useNavigate();
  const location = useLocation();

  const activeTheme = themes[theme];


  useEffect(() => {
    if (!user) {
      setLibrary(null);
      try {
        localStorage.removeItem('libstack_cached_library');
      } catch (e) {}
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
            toast(notif.title, {
              description: notif.message,
              action: notif.targetId || notif.type === 'inquiry' ? {
                label: 'View',
                onClick: () => {
                  if (notif.type === 'inquiry' || notif.type === 'follow_up') {
                    setActiveView('inquiry_group');
                    // We might need a way to pass the targetId to the dashboard
                    setNotificationTargetId(notif.targetId || null);
                  } else if (notif.type === 'platform_billing') {
                    setActiveView('payments');
                    setNotificationTargetId(notif.targetId || null);
                  }
                }
              } : undefined,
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
    // Service Worker Registration for PWA
    if ('serviceWorker' in navigator) {
      const registerSW = () => {
        navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).then(registration => {
          console.log('SW registered successfully: ', registration);
        }).catch(registrationError => {
          console.log('SW registration failed: ', registrationError);
        });
      };

      if (document.readyState === 'complete') {
        registerSW();
      } else {
        window.addEventListener('load', registerSW);
      }
    }

    const handleDemoLogin = (e: any) => {
      setUser(e.detail);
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
                  libraryId: sData.libraryId,
                  accountStatus: sData.status === 'deactivated' ? 'inactive' : (sData.status || 'pending'),
                  approvalStatus: 'approved'
                };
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
              const isStudentAllowed = isStudentUser && (accStatus === 'active' || accStatus === 'pending' || accStatus === 'approved' || !accStatus);

              if (userData.accountStatus !== 'active' && !isPendingAdmin && !isRejectedAdmin && !isStudentAllowed) {
                toast.error("Your account is not active. Please contact your library administrator.");
                await signOut(auth);
                setUser(null);
                setLoading(false);
                return;
              }

              const hasLibrary = userData.libraryId || (userData.memberships && Object.keys(userData.memberships).length > 0);
              if (!hasLibrary && !isPendingAdmin && !isRejectedAdmin) {
                toast.error("No library assigned. Please contact your library administrator.");
                await signOut(auth);
                setUser(null);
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-900 text-white p-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-primary/20 via-slate-900 to-slate-950 pointer-events-none"></div>
        <div className="relative z-10 flex flex-col items-center gap-6 max-w-sm text-center">
          <div className="relative">
            <div className="absolute -inset-2 bg-gradient-to-r from-primary to-blue-500 rounded-3xl blur-xl opacity-50 animate-pulse"></div>
            <div className="relative grid h-20 w-20 place-items-center rounded-1xl bg-slate-800 border border-slate-700/80 shadow-2xl">
              <span className="text-3xl font-black text-primary tracking-tight">L</span>
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-slate-100">Restoring Session</h2>
            <p className="text-xs font-semibold text-slate-400">Verifying secure authentication details...</p>
          </div>
          <div className="flex items-center gap-3 bg-slate-800/80 backdrop-blur-md px-4 py-2 rounded-full border border-slate-700/50 shadow-inner">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span className="text-xs font-medium text-slate-300">LibStack Engine</span>
          </div>
        </div>
      </div>
    );
  }

  // Invitation Page Route
  if (location.pathname.startsWith('/invitation/')) {
    const token = location.pathname.split('/').pop();
    if (token) {
      return <InvitationPage token={token} />;
    }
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
        const libSlug = (user as any)?.librarySlug || library?.slug || library?.code;
        if (libSlug) navigate(`/s/${libSlug}`);
        else navigate('/admin/login');
      }
    } catch (err) {
      console.error("Logout error:", err);
      toast.error('Failed to logout');
    }
  };

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  if (showLibrarySelector && tempUser && tempUser.memberships) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden bg-white">
          <CardHeader className="text-center pb-4 border-b border-slate-100">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-1xl bg-primary/10 text-primary">
              <LibraryIcon className="w-8 h-8" />
            </div>
            <CardTitle className="text-2xl font-black text-slate-800">Select Library</CardTitle>
            <CardDescription className="text-slate-500 font-medium mt-2">
              You are a member of multiple libraries. Select one to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {Object.entries(tempUser.memberships).map(([libId, mem]) => (
              <Button
                key={libId}
                variant="outline"
                className="w-full h-auto flex flex-col items-start gap-1 p-4 rounded-xl hover:border-primary hover:bg-primary/5 transition-all text-left"
                onClick={() => {
                  setUser({
                    ...tempUser,
                    libraryId: libId,
                    role: mem.role,
                    accountStatus: mem.status as any
                  });
                  setShowLibrarySelector(false);
                  setTempUser(null);
                }}
              >
                <span className="font-bold text-slate-800 text-base">{mem.libraryName}</span>
                <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">{mem.role.replace('-', ' ')}</span>
              </Button>
            ))}
          </CardContent>
          <div className="p-4 bg-slate-50 border-t border-slate-100">
            <Button onClick={async () => {
              await signOut(auth);
              setShowLibrarySelector(false);
              setTempUser(null);
            }} variant="ghost" className="w-full font-bold h-11 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200">
              Cancel & Sign Out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<SaaSLandingPage />} />
        <Route path="/platform/login" element={<LoginPage type="platform" />} />
        <Route path="/admin/login" element={<LoginPage type="admin" />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/student/login" element={<SaaSLandingPage notice="Invalid student login link. Please use the login link provided by your library." />} />
        
        <Route path="/s/:identifier" element={<LibraryLoginPage type="student" />} />
        <Route path="/a/:identifier" element={<LibraryLoginPage type="admin" />} />
        
        <Route path="/super-admin/login" element={<Navigate to="/platform/login" replace />} />
        <Route path="/admin/register" element={<Navigate to="/register" replace />} />

        <Route path="/inquiry/:libraryId" element={<PublicInquiryForm />} />
        <Route path="*" element={<SaaSLandingPage />} />
      </Routes>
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
              <Button onClick={handleLogout} variant="outline" className="w-full font-bold h-11 rounded-xl bg-transparent border-white/20 hover:bg-white/5 text-white">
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
              <Button onClick={handleLogout} variant="outline" className="w-full font-bold">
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
              <Button onClick={handleLogout} variant="outline" className="w-full font-bold h-11 rounded-xl">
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
      {/* Mobile Header */}
      <div className="lg:hidden sticky top-0 z-40 flex items-center justify-between bg-white px-4 py-3 shadow-sm border-b">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="-ml-2">
            <Menu className="h-6 w-6" />
          </Button>
          <div className="flex items-center gap-2">
            {library?.branding?.logoUrl ? (
               <img src={library.branding.logoUrl} alt={library.name || 'Library Logo'} className="max-h-[30px] max-w-[30px] object-contain rounded-lg" />
            ) : (
               <div className="grid h-7 w-7 place-items-center rounded-lg bg-primary font-bold text-white text-xs">L</div>
            )}
            <span className="text-base font-bold tracking-tight">{library?.name || 'LibStack'}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Mobile User Profile */}
          <div className="flex items-center gap-1.5 mr-1 border-r pr-2 border-slate-100">
            <div className="grid h-7 w-7 place-items-center rounded-lg bg-primary/10 text-primary font-black text-[11px] border border-primary/5">
              {user.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <span className="text-xs font-bold text-slate-700 max-w-[70px] truncate hidden sm:inline">{user.name?.split(' ')[0]}</span>
          </div>
          <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-xl animate-fade-in" onClick={() => toggleNotifPanel(true)}>
            <Bell className="h-5 w-5 text-slate-600" />
            {notifications.some(n => !n.read) && (
              <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-red-500 border-2 border-white"></span>
            )}
          </Button>
          {!isStandaloneApp && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleInstallClick} 
              className="h-8 px-2.5 rounded-xl font-bold text-[11px] text-primary border-primary/30 bg-primary/5 hover:bg-primary/10 gap-1 flex items-center shadow-2xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install</span>
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={handleLogout} className="text-slate-600 h-9 w-9 rounded-xl">
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onClick={() => setIsMobileMenuOpen(false)}>
          <div className="absolute inset-y-0 left-0 w-64 bg-sidebar p-6 text-sidebar-foreground shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                {library?.branding?.logoUrl ? (
                   <img src={library.branding.logoUrl} alt={library.name || 'Library Logo'} className="max-h-[35px] max-w-[35px] object-contain rounded-lg" />
                ) : (
                   <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary font-bold text-white">L</div>
                )}
                <span className="text-lg font-bold tracking-tight">{library?.name || 'LibStack'}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(false)} className="text-slate-400">
                 <X className="h-5 w-5" />
              </Button>
            </div>
            
            <nav className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-1">
              <div onClick={() => { handleActiveViewChange('dashboard'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'dashboard' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                <LayoutDashboard size={20} /><span className="font-medium">{user.role === 'super-admin' ? 'Dashboard' : 'Overview'}</span>
              </div>
              {(user.role === 'library-admin' || user.role === 'library-staff') && (
                <>
                  <div onClick={() => { handleActiveViewChange('students'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'students' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Users size={20} /><span className="font-medium">People</span>
                  </div>
                  <div onClick={() => { handleActiveViewChange('seats'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'seats' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Armchair size={20} /><span className="font-medium">Seats</span>
                  </div>
                  <div onClick={() => { handleActiveViewChange('attendance'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'attendance' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <CalendarCheck size={20} /><span className="font-medium">Attendance</span>
                  </div>
                  <div onClick={() => { handleActiveViewChange('followups'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'followups' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Clock size={20} /><span className="font-medium">Follow-ups</span>
                  </div>
                  <div onClick={() => { handleActiveViewChange('inquiries'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'inquiries' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Mail size={20} /><span className="font-medium">Inquiries</span>
                  </div>
                  <div onClick={() => { handleActiveViewChange('payments'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'payments' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <CreditCard size={20} /><span className="font-medium">Payments</span>
                  </div>
                  {(user.role === 'library-admin' || user.role === 'library-staff') && (
                    <div onClick={() => { handleActiveViewChange('staff'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'staff' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                      <Shield size={20} /><span className="font-medium">Staff</span>
                    </div>
                  )}
                  <div onClick={() => { handleActiveViewChange('settings'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'settings' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Settings size={20} /><span className="font-medium">Settings</span>
                  </div>
                </>
              )}
              {user.role === 'super-admin' && (
                <>
                  <div onClick={() => { handleActiveViewChange('approvals'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center justify-between rounded-xl px-4 py-3 transition-all ${activeView === 'approvals' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <div className="flex items-center gap-3">
                      <Clock size={20} /><span className="font-medium">Pending Registrations</span>
                    </div>
                    {pendingAdminsCount > 0 && (
                      <Badge className="bg-amber-500 text-white font-bold text-[10px] px-2 py-0.5">
                        {pendingAdminsCount} New
                      </Badge>
                    )}
                  </div>
                  <div onClick={() => { handleActiveViewChange('libraries'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'libraries' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <LibraryIcon size={20} /><span className="font-medium">Libraries</span>
                  </div>
                  <div onClick={() => { handleActiveViewChange('billing'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'billing' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <CreditCard size={20} /><span className="font-medium">Global Billing</span>
                  </div>
                  <div onClick={() => { handleActiveViewChange('settings'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'settings' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Settings size={20} /><span className="font-medium">Settings</span>
                  </div>
                  <div onClick={() => { handleActiveViewChange('logs'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'logs' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Terminal size={20} /><span className="font-medium">System Logs</span>
                  </div>
                </>
              )}
            </nav>
            
            <div className="mt-auto pt-4 border-t border-white/10">
              <Button variant="ghost" size="sm" onClick={handleLogout} className="w-full justify-start gap-2 text-slate-400 hover:text-red-400">
                <LogOut size={16} /> Sign Out
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside 
        className="hidden w-72 flex-col bg-slate-900 text-slate-300 lg:flex fixed inset-y-0 left-0 z-30 border-r border-slate-800 shadow-2xl transition-all duration-300 h-screen overflow-hidden"
        >
        <div className="flex items-center gap-4 px-8 py-10">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-primary to-blue-600 rounded-1xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
            {library?.branding?.logoUrl ? (
              <div className="relative h-12 w-12 overflow-hidden rounded-1xl bg-white p-1 ring-1 ring-slate-800">
                <img src={library.branding.logoUrl} alt={library.name} className="h-full w-full object-contain" />
              </div>
            ) : (
              <div className="relative grid h-12 w-12 place-items-center rounded-1xl bg-primary font-black text-white text-xl shadow-lg shadow-primary/20 ring-1 ring-white/10">
                {library?.name?.charAt(0) || 'L'}
              </div>
            )}
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-black tracking-tight text-white line-clamp-1">{library?.name || 'LibStack'}</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Premium Portal</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-4 overflow-y-auto custom-scrollbar">
          <div className="px-4 mb-4 mt-2">
            <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-4 px-2">Main Menu</p>
            <div 
              onClick={() => handleActiveViewChange('dashboard')} 
              className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${activeView === 'dashboard' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}
            >
              <LayoutDashboard size={18} className={`${activeView === 'dashboard' ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
              <span className="font-semibold text-sm">{user.role === 'super-admin' ? 'Global Stats' : 'Overview'}</span>
            </div>
          </div>
          
          {(user.role === 'library-admin' || user.role === 'library-staff') && (
            <div className="px-4 py-2 space-y-1">
              <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-4 px-2">Library Management</p>
              <div onClick={() => handleActiveViewChange('students')} className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${['students', 'seats', 'attendance'].includes(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}>
                <Users size={18} className={`${['students', 'seats', 'attendance'].includes(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                <span className="font-semibold text-sm">Students</span>
              </div>
              <div onClick={() => handleActiveViewChange('followups')} className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${['followups', 'inquiries'].includes(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}>
                <Mail size={18} className={`${['followups', 'inquiries'].includes(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                <span className="font-semibold text-sm">Inquiry & Sales</span>
              </div>
              <div onClick={() => handleActiveViewChange('payments')} className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${activeView === 'payments' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}>
                <CreditCard size={18} className={`${activeView === 'payments' ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                <span className="font-semibold text-sm">Billing & Payments</span>
              </div>
              <div onClick={() => handleActiveViewChange('staff')} className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${['staff', 'settings'].includes(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}>
                <Shield size={18} className={`${['staff', 'settings'].includes(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                <span className="font-semibold text-sm">Office & Setup</span>
              </div>
            </div>
          )}

          {user.role === 'super-admin' && (
            <div className="px-4 py-2 space-y-1">
               <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-4 px-2">Network Control</p>
              <div 
                onClick={() => handleActiveViewChange('approvals')} 
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-4 py-3 transition-all duration-200 ${activeView === 'approvals' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}
              >
                <div className="flex items-center gap-3">
                  <Clock size={18} className={`${activeView === 'approvals' ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                  <span className="font-semibold text-sm">New Approvals</span>
                </div>
                {pendingAdminsCount > 0 && (
                  <Badge className="bg-amber-500 text-white font-bold text-[10px] px-2 py-0.5 border-none">
                    {pendingAdminsCount}
                  </Badge>
                )}
              </div>
              <div onClick={() => handleActiveViewChange('libraries')} className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${activeView === 'libraries' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}>
                <LibraryIcon size={18} className={`${activeView === 'libraries' ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                <span className="font-semibold text-sm">Managed Libraries</span>
              </div>
              <div onClick={() => handleActiveViewChange('billing')} className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${activeView === 'billing' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}>
                <CreditCard size={18} className={`${activeView === 'billing' ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                <span className="font-semibold text-sm">Global Billing</span>
              </div>
              <div onClick={() => handleActiveViewChange('settings')} className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${activeView === 'settings' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}>
                <Settings size={18} className={`${activeView === 'settings' ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                <span className="font-semibold text-sm">Admin Settings</span>
              </div>
              <div onClick={() => handleActiveViewChange('logs')} className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${activeView === 'logs' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'}`}>
                <Terminal size={18} className={`${activeView === 'logs' ? 'text-white' : 'text-slate-500 group-hover:text-primary'}`} />
                <span className="font-semibold text-sm">System Health</span>
              </div>
            </div>
          )}
        </nav>

        <div className="p-6 border-t border-slate-800 bg-slate-900/50">
          <div className="group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 text-slate-400 hover:bg-red-500/10 hover:text-red-300" onClick={handleLogout}>
            <LogOut size={18} />
            <span className="font-semibold text-sm">Sign Out</span>
          </div>
        </div>
      </aside>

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
              {!isStandaloneApp && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleInstallClick} 
                  className="h-10 px-3.5 rounded-1xl font-black text-xs text-primary border-primary/30 bg-primary/5 hover:bg-primary/10 gap-2 shadow-xs transition-all hover:scale-105"
                >
                  <Download className="h-4 w-4" />
                  <span>Install App</span>
                </Button>
              )}
              <Button variant="ghost" size="icon" className="relative h-11 w-11 rounded-1xl bg-slate-100/50 hover:bg-slate-100 transition-all border border-slate-200/50" onClick={() => toggleNotifPanel(true)}>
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
                  <div className="absolute -inset-1 bg-gradient-to-r from-primary to-blue-600 rounded-1xl blur opacity-0 group-hover:opacity-20 transition duration-300"></div>
                  <div className="relative h-12 w-12 rounded-1xl bg-slate-100 border-2 border-white shadow-sm flex items-center justify-center overflow-hidden ring-1 ring-slate-200/50 group-hover:ring-primary/30 transition-all">
                    <span className="text-lg font-black text-primary">{user.name?.charAt(0).toUpperCase()}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 p-4 lg:p-8 bg-background overflow-y-auto">
          <ErrorBoundary fallbackTitle="Dashboard Error">
            {user.role === 'super-admin' && <SuperAdminDashboard user={user} activeView={activeView} onViewChange={handleActiveViewChange} targetId={notificationTargetId || undefined} />}
            {(user.role === 'library-admin' || user.role === 'library-staff') && <LibraryAdminDashboard user={user} activeTab={activeView} onTabChange={handleActiveViewChange} targetId={notificationTargetId || undefined} />}
            {user.role === 'student' && <StudentDashboard user={user} />}
          </ErrorBoundary>
        </div>
      </main>

      {/* Notifications Panel */}
      {isNotifOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/20 p-4 sm:p-6" onClick={() => toggleNotifPanel(false)}>
          <div className="w-full max-w-sm rounded-1xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" /> Notifications
              </h3>
              <div className="flex items-center gap-2">
                {notifications.some(n => !n.read) && (
                  <Button variant="ghost" size="sm" onClick={markNotifsRead} className="text-xs h-8 text-primary">
                    Mark all read
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => toggleNotifPanel(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="overflow-y-auto p-4 space-y-3">
              {notifications.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <Bell className="h-8 w-8 mx-auto mb-2 opacity-20" />
                  <p>No notifications yet</p>
                </div>
              ) : (
                notifications.map((n) => {
                  const notifImg = n.imageUrl || n.image || n.image_url || n.attachment || n.avatar || n.screenshotUrl;
                  const getIcon = (type: string) => {
                    if (type === 'bill' || type === 'payment' || type === 'platform_billing') return <CreditCard className="h-4 w-4 text-emerald-500" />;
                    if (type === 'student') return <Users className="h-4 w-4 text-blue-500" />;
                    if (type === 'inquiry' || type === 'follow_up') return <Mail className="h-4 w-4 text-purple-500" />;
                    if (type === 'reminder') return <Clock className="h-4 w-4 text-amber-500" />;
                    return <Bell className="h-4 w-4 text-primary" />;
                  };

                  return (
                    <div 
                      key={n.id} 
                      className={`p-4 rounded-xl border cursor-pointer hover:bg-slate-50 transition shadow-sm ${n.read ? 'bg-slate-50 border-slate-100' : 'bg-primary/5 border-primary/20'}`}
                      onClick={async () => {
                        try {
                          if (!n.read) {
                            await updateDoc(doc(db, 'notifications', n.id), { 
                              read: true,
                              read_at: serverTimestamp()
                            });
                          }
                        } catch (err) {
                          console.error("Failed to mark notification as read:", err);
                        }
                        toggleNotifPanel(false);
                        
                        if (n.url) {
                          navigate(n.url);
                        } else if (n.type) {
                          if (user.role === 'super-admin') {
                            if (n.type === 'bill' || n.type === 'payment' || n.type === 'platform_billing') handleActiveViewChange('billing');
                            else if (n.type === 'library') handleActiveViewChange('libraries');
                            else handleActiveViewChange('dashboard');
                          } else if (user.role === 'library-admin' || user.role === 'library-staff') {
                            if (n.type === 'bill' || n.type === 'payment' || n.type === 'platform_billing') {
                              handleActiveViewChange('payments');
                              if (n.targetId || n.billId) {
                                setNotificationTargetId(n.targetId || n.billId);
                                setTimeout(() => setNotificationTargetId(null), 1000);
                              }
                            }
                            else if (n.type === 'student') handleActiveViewChange('students');
                            else if (n.type === 'staff') handleActiveViewChange('staff');
                            else handleActiveViewChange('dashboard');
                          }
                        }
                      }}
                    >
                      <div className="flex items-start gap-2.5 mb-1.5">
                        <div className="p-1.5 rounded-lg bg-white border border-slate-200/80 shadow-xs flex-shrink-0 mt-0.5">
                          {getIcon(n.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className={`text-sm font-bold truncate ${n.read ? 'text-slate-600' : 'text-slate-900'}`}>{n.title}</h4>
                            {!n.read && <span className="h-2 w-2 rounded-full bg-primary flex-shrink-0 mt-1 shadow-xs"></span>}
                          </div>
                          <p className={`text-xs mt-0.5 leading-relaxed ${n.read ? 'text-slate-500 font-medium' : 'text-slate-800 font-semibold'}`}>{n.message}</p>
                        </div>
                      </div>

                      {notifImg && (
                        <div 
                          className="mt-2.5 relative group overflow-hidden rounded-xl border border-slate-200 bg-slate-900/5 cursor-zoom-in shadow-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxImage(notifImg);
                          }}
                        >
                          <img 
                            src={notifImg} 
                            alt={n.title || "Notification Image"} 
                            className="w-full max-h-44 object-contain bg-slate-900/10 rounded-xl transition duration-200 group-hover:scale-[1.02]"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold gap-1.5 rounded-xl backdrop-blur-xs">
                            <EyeIcon className="h-4 w-4" /> Click to enlarge
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-2.5 pt-1.5 border-t border-slate-100">
                        <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                          {n.created_at?.toDate ? n.created_at.toDate().toLocaleString() : 'Just now'}
                        </p>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-slate-400 hover:text-red-500 hover:bg-red-50"
                          onClick={async (e) => {
                            e.stopPropagation();
                            try {
                              await deleteDoc(doc(db, 'notifications', n.id));
                            } catch (err) {
                              console.error("Failed to delete notification", err);
                            }
                          }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* PWA Install Prompt */}
      <AnimatePresence>
        {showInstallPrompt && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-md"
          >
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 flex flex-col gap-4 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary to-blue-400"></div>
              
              <div className="flex items-start gap-4">
                <div className="h-16 w-16 rounded-1xl bg-primary flex-shrink-0 flex items-center justify-center shadow-lg shadow-primary/20 overflow-hidden">
                  <img src="/icon-192.jpg" alt="LibStack Icon" className="h-full w-full object-cover" onError={(e) => {
                    (e.target as any).src = 'https://img.icons8.com/fluency/96/library.png';
                  }} />
                </div>
                <div className="flex-1">
                  <h3 className="font-black text-slate-900 text-lg leading-tight">Install LibStack</h3>
                  <p className="text-sm text-slate-500 font-medium mt-1 leading-relaxed">
                    Add LibStack to your home screen for faster access and a better mobile experience.
                  </p>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full -mt-1 -mr-1" onClick={handleDismissPrompt}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              
              <div className="flex items-center gap-3 mt-2">
                <Button onClick={handleInstallClick} className="flex-1 h-12 rounded-1xl font-bold text-base shadow-lg shadow-primary/25">
                  Install App
                </Button>
                <Button variant="ghost" onClick={handleDismissPrompt} className="flex-1 h-12 rounded-1xl font-bold text-slate-500 hover:bg-slate-50">
                  Maybe Later
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PWA Step-by-Step Installation Instruction Modal */}
      <Dialog open={showPWAInstructionModal} onOpenChange={setShowPWAInstructionModal}>
        <DialogContent className="max-w-md rounded-3xl p-6 bg-white shadow-2xl border-0 overflow-hidden z-[110]">
          <DialogHeader className="space-y-1 text-left pb-2 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-1xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                <Smartphone className="h-6 w-6" />
              </div>
              <div>
                <DialogTitle className="text-xl font-black text-slate-900">Install LibStack App</DialogTitle>
                <p className="text-xs text-slate-500 font-bold">Add LibStack to your mobile Home Screen</p>
              </div>
            </div>
          </DialogHeader>

          <Tabs defaultValue="ios" className="w-full mt-2">
            <TabsList className="grid grid-cols-3 w-full p-1 bg-slate-100 rounded-1xl">
              <TabsTrigger value="ios" className="rounded-xl font-bold text-xs py-2">iPhone/iPad</TabsTrigger>
              <TabsTrigger value="android" className="rounded-xl font-bold text-xs py-2">Android</TabsTrigger>
              <TabsTrigger value="desktop" className="rounded-xl font-bold text-xs py-2">Desktop</TabsTrigger>
            </TabsList>

            <TabsContent value="ios" className="space-y-3 pt-3">
              <div className="space-y-2.5">
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">1</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed">
                    Open this app link in <span className="font-bold text-slate-900">Safari Browser</span> on your iPhone/iPad.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">2</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed flex items-center gap-1.5 flex-wrap">
                    Tap the <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold text-xs"><Share className="h-3 w-3" /> Share</span> icon at the bottom.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">3</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed flex items-center gap-1.5 flex-wrap">
                    Scroll down & tap <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-slate-900 font-bold text-xs"><Plus className="h-3 w-3" /> Add to Home Screen</span>.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">4</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed">
                    Tap <span className="font-bold text-primary">"Add"</span> at top right.
                  </p>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="android" className="space-y-3 pt-3">
              <div className="space-y-2.5">
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">1</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed">
                    Tap the browser menu <span className="font-bold text-slate-900">(⋮ or ...)</span> at top right in Chrome/Edge.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">2</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed flex items-center gap-1.5 flex-wrap">
                    Tap <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-slate-900 font-bold text-xs"><Download className="h-3 w-3" /> Install App</span> or <span className="font-bold">Add to Home screen</span>.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">3</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed">
                    Confirm by tapping <span className="font-bold text-primary">"Install"</span>.
                  </p>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="desktop" className="space-y-3 pt-3">
              <div className="space-y-2.5">
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">1</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed">
                    Look at the right side of your browser address bar.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">2</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed flex items-center gap-1.5 flex-wrap">
                    Click the <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-slate-900 font-bold text-xs"><Download className="h-3 w-3" /> Install</span> icon.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <div className="h-7 w-7 rounded-xl bg-primary text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">3</div>
                  <p className="text-xs text-slate-700 font-semibold leading-relaxed">
                    Click <span className="font-bold text-primary">"Install"</span> to open as a standalone app.
                  </p>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
            <Button onClick={() => setShowPWAInstructionModal(false)} className="rounded-xl h-10 px-5 font-black text-xs bg-primary text-white shadow-md shadow-primary/20">
              Got it!
            </Button>
          </div>
        </DialogContent>
      </Dialog>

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

