import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from '../config/firebase';
import { mobileAuthService } from '../services/auth/authService';
import { firestoreService } from '../services/firebase/firestoreService';
import { AuthSession, UserProfile, LibraryMembership } from '../types';
import { storage, StorageKey } from '../utils/storage';

interface AuthContextType {
  user: FirebaseUser | null;
  session: AuthSession | null;
  isLoading: boolean;
  error: string | null;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  sendPhoneOtp: (phone: string) => Promise<{ success: boolean; message: string; code?: string }>;
  loginWithPhoneOtp: (phone: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  signOut: () => Promise<void>;
  switchLibrary: (libraryId: string) => Promise<void>;
  clearError: () => void;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const resolveAndSetSession = async (firebaseUser: FirebaseUser, selectedLibId?: string) => {
    try {
      const { userProfile, memberships } = await firestoreService.resolveUserAndMemberships(firebaseUser);
      const authSession = await mobileAuthService.createSession(userProfile, memberships, selectedLibId);
      
      setSession(authSession);
      await storage.setItem(StorageKey.ACTIVE_SESSION, authSession);
    } catch (err: any) {
      console.error("Failed to build session:", err);
      setError(err.message || 'Failed to initialize session');
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await resolveAndSetSession(currentUser);
      } else {
        setSession(null);
        await storage.removeItem(StorageKey.ACTIVE_SESSION);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const firebaseUser = await mobileAuthService.signInWithEmail(email, pass);
      await resolveAndSetSession(firebaseUser);
    } catch (err: any) {
      let msg = 'Failed to sign in. Please check your credentials.';
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        msg = 'Invalid email or password.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Too many failed login attempts. Please try again later.';
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const sendPhoneOtp = async (phone: string) => {
    setError(null);
    try {
      return await mobileAuthService.sendPhoneOtp(phone);
    } catch (err: any) {
      const msg = err.message || 'Failed to send OTP to mobile number';
      setError(msg);
      throw new Error(msg);
    }
  };

  const loginWithPhoneOtp = async (phone: string, otp: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const { user: firebaseUser, userProfile } = await mobileAuthService.signInWithPhoneOtp(phone, otp);
      if (firebaseUser) {
        await resolveAndSetSession(firebaseUser);
      } else if (userProfile) {
        const memberships: LibraryMembership[] = [];
        const authSession = await mobileAuthService.createSession(userProfile, memberships);
        setSession(authSession);
        await storage.setItem(StorageKey.ACTIVE_SESSION, authSession);
      }
    } catch (err: any) {
      const msg = err.message || 'Invalid or expired OTP code.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await mobileAuthService.signOut();
      setUser(null);
      setSession(null);
      await storage.clearAll();
    } catch (err: any) {
      console.error("Logout error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const switchLibrary = async (libraryId: string) => {
    if (!user || !session) return;
    setIsLoading(true);
    try {
      await resolveAndSetSession(user, libraryId);
    } catch (err: any) {
      setError(err.message || 'Failed to switch library');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshSession = async () => {
    if (user) {
      await resolveAndSetSession(user, session?.libraryId || undefined);
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        error,
        loginWithEmail,
        sendPhoneOtp,
        loginWithPhoneOtp,
        logout,
        signOut: logout,
        switchLibrary,
        clearError,
        refreshSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
