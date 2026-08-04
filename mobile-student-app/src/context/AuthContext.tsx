import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  User, 
  signInWithEmailAndPassword, 
  sendPasswordResetEmail, 
  signOut as firebaseSignOut,
  onAuthStateChanged 
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { StudentApiService } from '../services/api';
import { StudentProfile, LibraryInfo } from '../types';

interface AuthContextType {
  user: User | null;
  student: StudentProfile | null;
  library: LibraryInfo | null;
  loading: boolean;
  refreshStudentData: () => Promise<void>;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  student: null,
  library: null,
  loading: true,
  refreshStudentData: async () => {},
  login: async () => ({ success: false }),
  logout: async () => {},
  resetPassword: async () => ({ success: false })
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [library, setLibrary] = useState<LibraryInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStudentAndLibrary = async (currentUser: User) => {
    try {
      const studentData = await StudentApiService.getStudentProfileByUid(currentUser.uid);
      setStudent(studentData);

      if (studentData?.libraryId) {
        const libraryData = await StudentApiService.getLibraryInfo(studentData.libraryId);
        setLibrary(libraryData);
      }
    } catch (e) {
      console.error('Error loading student auth context:', e);
    }
  };

  const refreshStudentData = async () => {
    if (user) {
      await fetchStudentAndLibrary(user);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchStudentAndLibrary(currentUser);
      } else {
        setStudent(null);
        setLibrary(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, pass: string) => {
    try {
      setLoading(true);
      const credential = await signInWithEmailAndPassword(auth, email.trim(), pass);
      const studentProfile = await StudentApiService.getStudentProfileByUid(credential.user.uid);
      
      if (!studentProfile) {
        // Warning if user login succeeds but student doc is not found
        console.warn('Student profile document not found for logged in user');
      }

      await fetchStudentAndLibrary(credential.user);
      return { success: true };
    } catch (error: any) {
      console.error('Login error:', error);
      let errorMsg = 'Failed to sign in. Please check your credentials.';
      if (error?.code === 'auth/user-not-found' || error?.code === 'auth/wrong-password' || error?.code === 'auth/invalid-credential') {
        errorMsg = 'Invalid email or password.';
      } else if (error?.code === 'auth/too-many-requests') {
        errorMsg = 'Too many failed login attempts. Please try again later.';
      }
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await firebaseSignOut(auth);
      setUser(null);
      setStudent(null);
      setLibrary(null);
    } catch (e) {
      console.error('Error logging out:', e);
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { success: true };
    } catch (error: any) {
      console.error('Reset password error:', error);
      let errorMsg = 'Failed to send password reset email.';
      if (error?.code === 'auth/user-not-found') {
        errorMsg = 'No account found with this email address.';
      }
      return { success: false, error: errorMsg };
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      student,
      library,
      loading,
      refreshStudentData,
      login,
      logout,
      resetPassword
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
