import { 
  signInWithEmailAndPassword, 
  signInWithCustomToken,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  User as FirebaseUser
} from 'firebase/auth';
import { auth } from '../../config/firebase';
import { apiClient } from '../api/apiClient';
import { firestoreService } from '../firebase/firestoreService';
import { UserProfile, LibraryMembership, Library, AuthSession, UserRole } from '../../types';

export const mobileAuthService = {
  async signInWithEmail(email: string, pass: string): Promise<FirebaseUser> {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
    return cred.user;
  },

  async sendPhoneOtp(phone: string): Promise<{ success: boolean; message: string; code?: string }> {
    const res = await apiClient.post('/api/auth/send-otp', { phone });
    if (!res.ok) {
      throw new Error(res.error || 'Failed to send OTP to mobile number');
    }
    return res.data;
  },

  async signInWithPhoneOtp(phone: string, otp: string): Promise<{ user: FirebaseUser | null; userProfile?: UserProfile }> {
    const res = await apiClient.post('/api/auth/verify-otp', { phone, otp });
    if (!res.ok) {
      throw new Error(res.error || 'Invalid or expired OTP code');
    }

    const { customToken, user } = res.data;
    if (customToken) {
      try {
        const cred = await signInWithCustomToken(auth, customToken);
        return { user: cred.user, userProfile: user };
      } catch (tokenErr: any) {
        console.warn("signInWithCustomToken notice:", tokenErr);
      }
    }

    return { user: auth.currentUser, userProfile: user };
  },

  async resetPassword(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email.trim());
  },

  async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  },

  async createSession(
    userProfile: UserProfile,
    memberships: LibraryMembership[],
    selectedLibraryId?: string
  ): Promise<AuthSession> {
    let activeMembership: LibraryMembership | null = null;

    if (selectedLibraryId) {
      activeMembership = memberships.find(m => m.libraryId === selectedLibraryId) || null;
    }

    if (!activeMembership && memberships.length > 0) {
      activeMembership = memberships[0];
    }

    const activeLibId = activeMembership?.libraryId || userProfile.libraryId || null;
    const activeRole = activeMembership?.role || userProfile.role || 'student';

    let activeLibrary: Library | null = null;
    if (activeLibId) {
      activeLibrary = await firestoreService.getLibrary(activeLibId);
    }

    const permissions = activeMembership?.permissions || firestoreService.DEFAULT_ROLE_PERMISSIONS[activeRole as UserRole] || [];

    return {
      uid: userProfile.uid,
      userProfile,
      libraryId: activeLibId,
      activeLibrary,
      role: activeRole as UserRole,
      permissions,
      memberships
    };
  }
};
