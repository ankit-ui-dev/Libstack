/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, getDocs, query, where, orderBy, onSnapshot, collection, addDoc, serverTimestamp, deleteField } from 'firebase/firestore';
import { UserProfile, UserRole, Library, AppNotification } from './types';
import { themes } from './constants';
import { cn } from './lib/utils';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Toaster } from './components/ui/sonner';
import { toast } from 'sonner';
import { LibraryAdminDashboard } from './components/LibraryAdminDashboard';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { StudentDashboard } from './components/StudentDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicInquiryForm } from './components/PublicInquiryForm';
import { Loader2, LogOut, Library as LibraryIcon, LayoutDashboard, Users, Armchair, CreditCard, CalendarCheck, Settings, Mail, Lock, User, HelpCircle, CheckCircle2, XCircle, Clock, Menu, Bell, X, Shield, Crown, Terminal } from 'lucide-react';

function ProtectedRoute({ user, role, children }: { user: UserProfile | null, role?: UserRole | 'any', children: React.ReactNode }) {
  if (!user) {
    const p = window.location.pathname;
    if (p.startsWith('/super-admin')) return <Navigate to="/super-admin/login" replace />;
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

function LoginPage({ type }: { type: 'admin' | 'student' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const navigate = useNavigate();

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      toast.success('Logged in successfully');
      // Redirection handled by App.tsx useEffect
    } catch (error) {
      console.error(error);
      toast.error('Login failed');
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, password);
      toast.success('Logged in successfully');
      // Redirection handled by App.tsx useEffect
    } catch (error: any) {
      toast.error(error.message || 'Login failed');
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) {
      toast.error('Please enter your email to reset password');
      return;
    }
    const emailToReset = resetEmail.trim();
    setIsResetting(true);
    try {
      await sendPasswordResetEmail(auth, emailToReset);
      toast.success('Password reset link has been sent to your email');
      setIsResetDialogOpen(false);
      setResetEmail('');
    } catch (error: any) {
      console.error('Reset Password Error:', error);
      if (error.code === 'auth/user-not-found') {
        toast.error('Email not found');
      } else if (error.code === 'auth/invalid-email') {
        toast.error('Invalid email address');
      } else {
        toast.error(error.message || 'Failed to send reset email');
      }
    } finally {
      setIsResetting(false);
    }
  };

  const handleDemoMode = () => {
    if (type === 'admin') {
      toast.info('Entering Demo Mode as Admin...');
      const demoUser: UserProfile = {
        uid: 'demo-admin-uid',
        email: 'demo@libstack.com',
        role: 'library-admin',
        name: 'Demo Admin User',
        approvalStatus: 'approved'
      };
      window.dispatchEvent(new CustomEvent('demo-login', { detail: demoUser }));
    } else {
      toast.info('Entering Demo Mode as Student...');
      const demoStudent: UserProfile = {
        uid: 'demo-student-uid',
        email: 'student@demo.com',
        role: 'student',
        name: 'Demo Student',
        approvalStatus: 'approved',
        libraryId: 'demo-library-uid'
      };
      window.dispatchEvent(new CustomEvent('demo-login', { detail: demoStudent }));
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 rounded-2xl bg-primary p-4 text-white shadow-xl">
          <LibraryIcon size={48} />
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">LibStack SaaS</h1>
        <p className="mt-2 text-slate-600">
          {type === 'admin' ? 'Library Administration Portal' : 'Student Access Portal'}
        </p>
      </div>
      
      <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden">
        <CardHeader className="text-center bg-white pb-8">
          <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
          <CardDescription>Sign in to your {type} account</CardDescription>
        </CardHeader>
        <CardContent className="p-8 pt-0">
          <div className="mb-6 rounded-xl bg-blue-50 p-4 text-sm text-blue-800 border border-blue-100">
            <p className="font-semibold mb-1">How to access your account:</p>
            <p>Please enter your credentials below, or <strong>Sign in with Google</strong> using your registered email address.</p>
          </div>
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input id="email" type="email" placeholder="name@example.com" className="rounded-xl h-11" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Button type="button" variant="link" onClick={() => setIsResetDialogOpen(true)} className="px-0 h-auto font-normal text-xs">
                  Forgot password?
                </Button>
              </div>
              <Input id="password" type="password" placeholder="••••••••" className="rounded-xl h-11" value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
            <Button type="submit" className="w-full h-11 rounded-xl font-bold border-none bg-primary text-white shadow-lg shadow-primary/20">Sign In</Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 text-slate-500 font-bold">Or</span></div>
          </div>

          <Button onClick={handleGoogleLogin} variant="outline" className="w-full h-11 rounded-xl font-bold mb-2 shadow-sm border-slate-200">
            Continue with Google
          </Button>

          <Button onClick={() => toast.info('Functionality coming soon')} variant="ghost" className="w-full h-11 rounded-xl font-bold text-slate-500 hover:text-slate-900 hover:bg-slate-100">
            {type === 'admin' ? 'Try Admin Demo' : 'Try Student Demo'}
          </Button>

          {type === 'admin' && (
            <div className="mt-6 text-center text-sm">
              <p className="text-slate-500">Not registered yet?</p>
              <Button variant="link" onClick={() => navigate('/admin/register')} className="font-bold text-primary p-0">
                Register your Library
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Forgot Password Dialog */}
      {isResetDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-sm rounded-2xl border-none shadow-2xl">
            <CardHeader className="text-center">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                <Mail size={24} />
              </div>
              <CardTitle>Reset Password</CardTitle>
              <CardDescription>Enter your email to receive a reset link</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-2">
                  <Input 
                    type="email" 
                    placeholder="name@example.com" 
                    className="rounded-xl" 
                    value={resetEmail} 
                    onChange={e => setResetEmail(e.target.value)} 
                    required 
                  />
                </div>
                <div className="space-y-2 pt-2">
                  <Button type="submit" className="w-full rounded-xl font-bold" disabled={isResetting}>
                    {isResetting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Send Reset Link
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setIsResetDialogOpen(false)} className="w-full rounded-xl" disabled={isResetting}>Cancel</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function LandingPage() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2">Welcome to LibStack</h1>
        <p className="text-slate-600">Select your portal to continue</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-3xl">
        <Button onClick={() => navigate('/student/login')} variant="outline" className="h-32 flex flex-col gap-3 rounded-2xl shadow-sm hover:shadow-md bg-white">
           <User className="h-8 w-8 text-primary" />
           Student Login
        </Button>
        <Button onClick={() => navigate('/admin/login')} variant="outline" className="h-32 flex flex-col gap-3 rounded-2xl shadow-sm hover:shadow-md bg-white">
           <Shield className="h-8 w-8 text-primary" />
           Admin Login
        </Button>
        <Button onClick={() => navigate('/super-admin/login')} variant="outline" className="h-32 flex flex-col gap-3 rounded-2xl shadow-sm hover:shadow-md bg-white">
           <Crown className="h-8 w-8 text-primary" />
           Super Admin
        </Button>
      </div>
    </div>
  );
}

function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [name, setName] = useState('');
  const [libName, setLibName] = useState('');
  const [gst, setGst] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    if (val && val.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
    } else {
      setPasswordError('');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      return;
    }
    setIsSubmitting(true);
    try {
      // Create auth user
      const res = await createUserWithEmailAndPassword(auth, email, password);
      
      // Store pending admin profile with extra details
      const newUser: UserProfile = {
        uid: res.user.uid,
        email: email,
        role: 'library-admin',
        name: name,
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
        uid: res.user.uid,
        ...newUser,
        createdAt: serverTimestamp()
      });

      // Notify Super Admin
      try {
        const superAdminQ = query(collection(db, 'users'), where('role', '==', 'super-admin'));
        const superAdminSnap = await getDocs(superAdminQ);
        const notifyPromises = superAdminSnap.docs.map(saDoc => 
          addDoc(collection(db, 'notifications'), {
            user_uid: saDoc.id,
            title: 'New Library Registration',
            message: `New library "${libName}" registered by ${name}. Approval pending.`,
            type: 'system',
            read: false,
            created_at: serverTimestamp(),
            link: '/admin/dashboard'
          })
        );
        await Promise.all(notifyPromises);
      } catch (notifErr) {
        console.error('Failed to notify super admin:', notifErr);
      }
      
      toast.success('Registration request submitted! Please wait for Super Admin approval.');
      // Keep them signed in so they get cleanly routed to the pending screen.
      navigate('/');
    } catch (error: any) {
        setIsSubmitting(false);
        console.error('Registration Error:', error);
      if (error.code === 'auth/email-already-in-use') {
        toast.error('User is already registered, please try again.');
        navigate('/admin/login');
      } else {
        toast.error('There was an issue with registration. Please contact the Admin.');
      }
    }
  };

  const isFormValid = libName && phone && name && email && password && password.length >= 6;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-md border-none shadow-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Library Registration</CardTitle>
          <CardDescription>Submit your library for approval</CardDescription>
        </CardHeader>
        <CardContent className="p-8 pt-0">
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-2">
              <Label>Library Name</Label>
              <Input placeholder="City Central Library" value={libName} onChange={e => setLibName(e.target.value)} required className="rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>GST Number</Label>
                <Input placeholder="Optional" value={gst} onChange={e => setGst(e.target.value)} className="rounded-xl" />
              </div>
              <div className="space-y-2">
                <Label>Contact Phone</Label>
                <Input placeholder="9876543210" value={phone} onChange={e => setPhone(e.target.value)} required className="rounded-xl" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Admin Name</Label>
              <Input placeholder="Your Name" value={name} onChange={e => setName(e.target.value)} required className="rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" placeholder="admin@library.com" value={email} onChange={e => setEmail(e.target.value)} required className="rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label>Password</Label>
              <Input 
                type="password" 
                placeholder="••••••••" 
                value={password} 
                onChange={e => handlePasswordChange(e.target.value)} 
                required 
                className={cn("rounded-xl", passwordError && "border-red-500 focus-visible:ring-red-500")} 
              />
              {passwordError && <p className="text-xs text-red-500 font-medium">{passwordError}</p>}
            </div>
            <Button type="submit" className="w-full h-11 rounded-xl font-bold mt-4" disabled={isSubmitting || !isFormValid}>
              {isSubmitting && <Loader2 className="animate-spin h-4 w-4 mr-2" />} Submit Request
            </Button>
            <Button variant="ghost" onClick={() => navigate('/admin/login')} className="w-full h-11 rounded-xl">Back to Login</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export const ThemeContext = React.createContext<{ theme: keyof typeof themes, setTheme: (t: keyof typeof themes) => void }>({ theme: 'light', setTheme: () => {} });

function MainApp() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const { theme, setTheme } = useContext(ThemeContext);
  const [library, setLibrary] = useState<Library | null>(null);
  const [activeView, setActiveView] = useState('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  
  const toggleNotifPanel = async (open: boolean) => {
    if (!open && isNotifOpen) {
      // Closing the panel, mark all as read
      await markNotifsRead();
    }
    setIsNotifOpen(open);
  };
  const [notificationTargetId, setNotificationTargetId] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const activeTheme = themes[theme];


  useEffect(() => {
    if (!user) {
      setLibrary(null);
      return;
    }

    if (user.role === 'super-admin') {
      setLibrary(null);
      return;
    }

    const fetchLibrary = async () => {
      try {
        let q;
        if (user.role === 'library-admin') {
          q = query(collection(db, 'libraries'), where('ownerUid', '==', user.uid));
        } else if (user.role === 'library-staff') {
          q = query(collection(db, 'libraries'), where('id', '==', user.libraryId));
        } else if (user.role === 'student' && user.libraryId) {
          q = query(collection(db, 'libraries'), where('id', '==', user.libraryId));
        }

        if (q) {
          const snap = await getDocs(q);
          if (!snap.empty) {
            const data = snap.docs[0].data() as Record<string, any>;
            setLibrary({ id: snap.docs[0].id, ...data } as Library);
          }
        }
      } catch (err) {
        console.error("fetchLibrary error:", err);
      }
    };
    fetchLibrary();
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
        await updateDoc(doc(db, 'notifications', n.id), { read: true });
      }
    } catch (err) {
      console.error("markNotifsRead error:", err);
    }
  };

  useEffect(() => {
    const handleDemoLogin = (e: any) => {
      setUser(e.detail);
      setLoading(false);
    };
    window.addEventListener('demo-login', handleDemoLogin);

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Add a small delay if it's email auth, to allow RegisterPage to run setDoc.
          const isGoogleAuth = firebaseUser.providerData.some(p => p.providerId === 'google.com');
          if (!isGoogleAuth) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }

          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data() as UserProfile;
            
            // Block staff if not active or not assigned to a library
            if (userData.role === 'library-staff') {
              if (userData.accountStatus === 'released' || !userData.libraryId) {
                await signOut(auth);
                setUser(null);
                setLoading(false);
                toast.error("Your staff account is currently not assigned to any library. Please contact your library administrator.");
                return;
              }
            }

            setUser({ uid: firebaseUser.uid, ...userData });
          } else {
            // Check if Super Admin hardcoding
            if (firebaseUser.email === 'ankit111pandey@gmail.com') {
              const newUser: UserProfile = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || '',
                role: 'super-admin',
                name: firebaseUser.displayName || 'Super Admin',
                approvalStatus: 'approved'
              };
              await setDoc(doc(db, 'users', firebaseUser.uid), newUser);
              setUser(newUser);
            } else {
              // Unknown user scenario: NEVER auto-assign role, MUST be created by Admin.
              await signOut(auth);
              setUser(null);
              toast.error("Access Denied: Account not found. Please contact administration.");
            }
          }
        } catch (error) {
          console.error("Auth sync error:", error);
        }
      } else if (!user?.uid.startsWith('demo')) {
        setUser(null);
      }
      setLoading(false);
    });

    return () => {
      unsubscribe();
      window.removeEventListener('demo-login', handleDemoLogin);
    };
  }, []); // Only run once on mount

  useEffect(() => {
    if (user && user.approvalStatus === 'approved') {
      if (user.role === 'super-admin' && !location.pathname.startsWith('/admin/dashboard')) {
        navigate('/admin/dashboard');
      } else if (user.role === 'library-admin' && !location.pathname.startsWith('/admin/dashboard')) {
        navigate('/admin/dashboard');
      } else if (user.role === 'student' && !location.pathname.startsWith('/student/dashboard')) {
        navigate('/student/dashboard');
      }
    }
  }, [user, location.pathname, navigate]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const handleLogout = async () => {
    try {
      const role = user?.role;
      await signOut(auth);
      setUser(null);
      toast.success('Logged out successfully');
      if (role === 'library-admin') navigate('/admin/login');
      else if (role === 'super-admin') navigate('/super-admin/login');
      else navigate('/student/login');
    } catch (err) {
      console.error("Logout error:", err);
      toast.error('Failed to logout');
    }
  };

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/super-admin/login" element={<LoginPage type="admin" />} />
        <Route path="/admin/login" element={<LoginPage type="admin" />} />
        <Route path="/admin/register" element={<RegisterPage />} />
        <Route path="/student/login" element={<LoginPage type="student" />} />
        <Route path="/inquiry/:libraryId" element={<PublicInquiryForm />} />
        <Route path="*" element={<Navigate to="/" replace />} />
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

  // BLOCKED STATES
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
            <div className="grid h-7 w-7 place-items-center rounded-lg bg-primary font-bold text-white text-xs">L</div>
            <span className="text-base font-bold tracking-tight">LibStack</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="relative" onClick={() => toggleNotifPanel(true)}>
            <Bell className="h-5 w-5 text-slate-600" />
            {notifications.some(n => !n.read) && (
              <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-red-500 border-2 border-white"></span>
            )}
          </Button>
          <Button variant="ghost" size="icon" onClick={handleLogout} className="text-slate-600">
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
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary font-bold text-white">L</div>
                <span className="text-lg font-bold tracking-tight">LibStack</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(false)} className="text-slate-400">
                 <X className="h-5 w-5" />
              </Button>
            </div>
            
            <nav className="flex-1 space-y-2">
              <div onClick={() => { setActiveView('dashboard'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'dashboard' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                <LayoutDashboard size={20} /><span className="font-medium">{user.role === 'super-admin' ? 'Dashboard' : 'Overview'}</span>
              </div>
              {(user.role === 'library-admin' || user.role === 'library-staff') && (
                <>
                  <div onClick={() => { setActiveView('students'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'students' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Users size={20} /><span className="font-medium">People</span>
                  </div>
                  <div onClick={() => { setActiveView('seats'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'seats' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Armchair size={20} /><span className="font-medium">Seats</span>
                  </div>
                  <div onClick={() => { setActiveView('attendance'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'attendance' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <CalendarCheck size={20} /><span className="font-medium">Attendance</span>
                  </div>
                  <div onClick={() => { setActiveView('followups'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'followups' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Clock size={20} /><span className="font-medium">Follow-ups</span>
                  </div>
                  <div onClick={() => { setActiveView('inquiries'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'inquiries' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Mail size={20} /><span className="font-medium">Inquiries</span>
                  </div>
                  <div onClick={() => { setActiveView('payments'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'payments' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <CreditCard size={20} /><span className="font-medium">Payments</span>
                  </div>
                  {user.role === 'library-admin' && (
                    <div onClick={() => { setActiveView('staff'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'staff' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                      <Shield size={20} /><span className="font-medium">Staff</span>
                    </div>
                  )}
                  <div onClick={() => { setActiveView('settings'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'settings' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Settings size={20} /><span className="font-medium">Settings</span>
                  </div>
                </>
              )}
              {user.role === 'super-admin' && (
                <>
                  <div onClick={() => { setActiveView('libraries'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'libraries' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <LibraryIcon size={20} /><span className="font-medium">Libraries</span>
                  </div>
                  <div onClick={() => { setActiveView('billing'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'billing' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <CreditCard size={20} /><span className="font-medium">Global Billing</span>
                  </div>
                  <div onClick={() => { setActiveView('settings'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'settings' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
                    <Settings size={20} /><span className="font-medium">Settings</span>
                  </div>
                  <div onClick={() => { setActiveView('logs'); setIsMobileMenuOpen(false); }} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'logs' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-sidebar-muted hover:bg-white/5 hover:text-white'}`}>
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
        className="hidden w-64 flex-col p-6 bg-sidebar text-sidebar-foreground lg:flex fixed inset-y-0 left-0 z-30"
        >
        <div className="mb-10 flex items-center gap-3">
          {library?.branding?.enableCustomTheme && library.branding.logoUrl ? (
             <img src={library.branding.logoUrl} alt={library.name} className="h-8 w-8 object-contain rounded-lg" />
          ) : (
             <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary font-bold text-primary-foreground">L</div>
          )}
          <span className="text-lg font-bold tracking-tight">{library?.name || 'LibStack SaaS'}</span>
        </div>

        <nav className="flex-1 space-y-2">
          <div 
            onClick={() => setActiveView('dashboard')} 
            className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'dashboard' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}
          >
            <LayoutDashboard size={20} /><span className="font-medium">{user.role === 'super-admin' ? 'Dashboard' : 'Overview'}</span>
          </div>
          {(user.role === 'library-admin' || user.role === 'library-staff') && (
            <>
              <div onClick={() => setActiveView('students')} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${['students', 'seats', 'attendance'].includes(activeView) ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}>
                <Users size={20} /><span className="font-medium">Students</span>
              </div>
              <div onClick={() => setActiveView('followups')} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${['followups', 'inquiries'].includes(activeView) ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}>
                <Mail size={20} /><span className="font-medium">Inquiry</span>
              </div>
              <div onClick={() => setActiveView('payments')} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'payments' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}>
                <CreditCard size={20} /><span className="font-medium">Payments</span>
              </div>
              <div onClick={() => setActiveView('staff')} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${['staff', 'settings'].includes(activeView) ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}>
                <Shield size={20} /><span className="font-medium">Office</span>
              </div>
            </>
          )}
          {user.role === 'super-admin' && (
            <>
              <div onClick={() => setActiveView('libraries')} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'libraries' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}>
                <LibraryIcon size={20} /><span className="font-medium">Libraries</span>
              </div>
              <div onClick={() => setActiveView('billing')} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'billing' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}>
                <CreditCard size={20} /><span className="font-medium">Global Billing</span>
              </div>
              <div onClick={() => setActiveView('settings')} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'settings' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}>
                <Settings size={20} /><span className="font-medium">Settings</span>
              </div>
              <div onClick={() => setActiveView('logs')} className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${activeView === 'logs' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground'}`}>
                <Terminal size={20} /><span className="font-medium">System Logs</span>
              </div>
            </>
          )}
        </nav>

        <div className="mt-auto pt-4 border-t border-sidebar-foreground/10">
          <div className="mb-4 rounded-xl bg-sidebar-foreground/5 p-4">
            <p className="text-[10px] font-bold uppercase text-sidebar-foreground/50 mb-1">Signed in as</p>
            <p className="text-xs font-bold truncate">{user.name || user.email}</p>
            <p className="text-[10px] text-sidebar-foreground/50 capitalize">{user.role}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="w-full justify-start gap-2 text-sidebar-foreground/60 hover:text-red-400">
            <LogOut size={16} /> Sign Out
          </Button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 lg:ml-64">
        {/* Desktop Header */}
        <header className="hidden lg:flex sticky top-0 z-40 items-center justify-between bg-background px-8 py-4 shadow-sm border-b border-border">
          <h1 className="text-2xl font-bold tracking-tight text-foreground capitalize">{activeView.replace('-', ' ')}</h1>
          <div className="flex items-center gap-4">
            <Select value={theme} onValueChange={(v: any) => setTheme(v)}>
              <SelectTrigger className="w-[150px] rounded-xl font-bold border-border bg-card">
                <SelectValue placeholder="Select Theme">
                  {themes[theme].name}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.keys(themes).map(key => (
                  <SelectItem key={key} value={key}>{themes[key as keyof typeof themes].name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" className="relative gap-2 rounded-xl" onClick={() => toggleNotifPanel(true)}>
              <Bell className="h-4 w-4" />
              Notifications
              {notifications.some(n => !n.read) && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                  {notifications.filter(n => !n.read).length}
                </span>
              )}
            </Button>
          </div>
        </header>

        <div className="flex-1 p-4 lg:p-8 bg-background overflow-y-auto">
          <ErrorBoundary fallbackTitle="Dashboard Error">
            {user.role === 'super-admin' && <SuperAdminDashboard user={user} activeView={activeView} onViewChange={setActiveView} targetId={notificationTargetId || undefined} />}
            {(user.role === 'library-admin' || user.role === 'library-staff') && <LibraryAdminDashboard user={user} activeTab={activeView} onTabChange={setActiveView} targetId={notificationTargetId || undefined} />}
            {user.role === 'student' && <StudentDashboard user={user} />}
          </ErrorBoundary>
        </div>
      </main>

      {/* Notifications Panel */}
      {isNotifOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/20 p-4 sm:p-6" onClick={() => toggleNotifPanel(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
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
                notifications.map((n) => (
                  <div 
                    key={n.id} 
                    className={`p-4 rounded-xl border cursor-pointer hover:bg-slate-50 transition ${n.read ? 'bg-slate-50 border-slate-100' : 'bg-primary/5 border-primary/20'}`}
                    onClick={async () => {
                      try {
                        if (!n.read) {
                          await updateDoc(doc(db, 'notifications', n.id), { read: true });
                        }
                      } catch (err) {
                        console.error("Failed to mark notification as read:", err);
                      }
                      toggleNotifPanel(false);
                      
                      if (n.url) {
                        navigate(n.url);
                      } else if (n.type) {
                        if (user.role === 'super-admin') {
                          if (n.type === 'bill' || n.type === 'payment' || n.type === 'platform_billing') setActiveView('billing');
                          else if (n.type === 'library') setActiveView('libraries');
                          else setActiveView('dashboard');
                        } else if (user.role === 'library-admin' || user.role === 'library-staff') {
                          if (n.type === 'bill' || n.type === 'payment' || n.type === 'platform_billing') {
                            setActiveView('payments');
                            if (n.targetId || n.billId) {
                              setNotificationTargetId(n.targetId || n.billId);
                              // Clear after a delay to allow LibraryAdminDashboard to process it
                              setTimeout(() => setNotificationTargetId(null), 1000);
                            }
                          }
                          else if (n.type === 'student') setActiveView('students');
                          else if (n.type === 'staff') setActiveView('staff');
                          else setActiveView('dashboard');
                        } else if (user.role === 'student') {
                          if (n.type === 'bill' || n.type === 'payment') {
                            // Students logic handled in StudentDashboard likely
                          }
                        }
                      }
                    }}
                  >
                    <div className="flex items-start justify-between mb-1">
                      <h4 className={`font-bold text-sm ${n.read ? 'text-slate-700' : 'text-slate-900'}`}>{n.title}</h4>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-primary flex-shrink-0 mt-1"></span>}
                    </div>
                    <p className={`text-xs ${n.read ? 'text-slate-500' : 'text-slate-700'} mb-2`}>{n.message}</p>
                    <p className="text-[10px] text-slate-400 font-medium uppercase">
                      {n.created_at?.toDate ? n.created_at.toDate().toLocaleString() : 'Just now'}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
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

