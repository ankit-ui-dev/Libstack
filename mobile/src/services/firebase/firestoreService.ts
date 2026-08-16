import { 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  query, 
  where, 
  getDocs 
} from 'firebase/firestore';
import { db } from '../../config/firebase';
import { UserProfile, LibraryMembership, Library, UserRole } from '../../types';

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  'super-admin': ['*'],
  'library-admin': [
    'manage_library',
    'manage_seats',
    'manage_students',
    'manage_staff',
    'manage_billing',
    'view_reports',
    'manage_expenses',
    'manage_inquiries'
  ],
  'library-staff': [
    'view_students',
    'mark_attendance',
    'issue_bills',
    'view_seats',
    'view_inquiries'
  ],
  'student': [
    'view_own_profile',
    'view_own_seat',
    'view_own_attendance',
    'view_own_bills',
    'pay_bills'
  ]
};

export const firestoreService = {
  DEFAULT_ROLE_PERMISSIONS,
  /**
   * Resolves User Profile and Memberships cleanly by authenticated Firebase UID
   */
  async resolveUserAndMemberships(firebaseUser: { uid: string; email?: string | null; displayName?: string | null; phoneNumber?: string | null }): Promise<{
    userProfile: UserProfile;
    memberships: LibraryMembership[];
  }> {
    const uid = firebaseUser.uid;
    const rawEmail = (firebaseUser.email || '').trim().toLowerCase();
    const rawPhone = (firebaseUser.phoneNumber || '').replace(/\D/g, '').replace(/^91/, '');

    let userData: UserProfile | null = null;

    // 1. Direct authorized document lookup by authenticated UID: /users/{uid}
    try {
      const userDocSnap = await getDoc(doc(db, 'users', uid));
      if (userDocSnap.exists()) {
        userData = { uid, ...userDocSnap.data() } as UserProfile;
      }
    } catch (err) {
      console.warn("Direct user document lookup notice:", err);
    }

    // 2. If no /users/{uid} document exists, check /students/{uid}
    if (!userData) {
      try {
        const studentDocSnap = await getDoc(doc(db, 'students', uid));
        if (studentDocSnap.exists()) {
          const sData = studentDocSnap.data();
          userData = {
            uid,
            name: sData.name || firebaseUser.displayName || 'Student',
            email: sData.email || rawEmail || '',
            phone: sData.phone || rawPhone || '',
            role: 'student',
            libraryId: sData.libraryId,
            accountStatus: sData.status === 'left' || sData.status === 'left_library' ? 'left' : (sData.status === 'deactivated' ? 'inactive' : 'active'),
            approvalStatus: 'approved'
          };
        }
      } catch (e) {
        console.warn("Direct student document lookup notice:", e);
      }
    }

    // 3. Fallback: Initialize default student profile for authenticated user
    if (!userData) {
      userData = {
        uid,
        email: rawEmail || `${uid}@libstack.user`,
        name: firebaseUser.displayName || (rawPhone ? `User ${rawPhone}` : 'LibStack User'),
        phone: rawPhone,
        role: 'student',
        accountStatus: 'active',
        approvalStatus: 'approved'
      };

      // Safely persist student profile to /users/{uid} (authorized by existing student create rule)
      try {
        await setDoc(doc(db, 'users', uid), userData, { merge: true });
      } catch (e) {
        console.warn("Initial user profile persistence notice:", e);
      }
    }

    // Ensure UID alignment
    if (userData.uid !== uid) {
      userData.uid = uid;
    }

    // 4. Authorized /memberships query where userId == auth.uid
    const memberships: LibraryMembership[] = [];
    try {
      const qMem = query(collection(db, 'memberships'), where('userId', '==', uid));
      const snapMem = await getDocs(qMem);
      snapMem.docs.forEach(docSnap => {
        const data = docSnap.data();
        memberships.push({
          id: docSnap.id,
          userId: uid,
          libraryId: data.libraryId,
          libraryName: data.libraryName || 'Library Center',
          role: data.role || userData?.role || 'student',
          status: data.status || 'active',
          joinedAt: data.joinedAt || new Date().toISOString(),
          seatId: data.seatId,
          seatNumber: data.seatNumber,
          permissions: data.permissions || DEFAULT_ROLE_PERMISSIONS[data.role as UserRole] || []
        });
      });
    } catch (err) {
      console.warn("Error fetching memberships collection:", err);
    }

    // 5. Synthesize membership if user has libraryId but no document in memberships collection
    if (memberships.length === 0 && userData.libraryId) {
      const primaryLibId = userData.libraryId;
      let libName = 'My Study Library';

      try {
        const libSnap = await getDoc(doc(db, 'libraries', primaryLibId));
        if (libSnap.exists()) {
          libName = libSnap.data().name || libName;
        }
      } catch (e) {
        console.warn("Error fetching primary library info:", e);
      }

      const synthMembership: LibraryMembership = {
        id: `${uid}_${primaryLibId}`,
        userId: uid,
        libraryId: primaryLibId,
        libraryName: libName,
        role: userData.role || 'student',
        status: 'active',
        joinedAt: new Date().toISOString(),
        permissions: DEFAULT_ROLE_PERMISSIONS[userData.role || 'student']
      };

      memberships.push(synthMembership);
    }

    return { userProfile: userData, memberships };
  },

  async getLibrary(libraryId: string): Promise<Library | null> {
    try {
      const libSnap = await getDoc(doc(db, 'libraries', libraryId));
      if (libSnap.exists()) {
        return { id: libSnap.id, ...libSnap.data() } as Library;
      }
      return null;
    } catch (e) {
      console.warn(`Error fetching library ${libraryId}:`, e);
      return null;
    }
  }
};
