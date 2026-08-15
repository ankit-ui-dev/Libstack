import { 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  serverTimestamp 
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
   * Resolves User Profile and Memberships cleanly by Firebase UID
   */
  async resolveUserAndMemberships(firebaseUser: { uid: string; email?: string | null; displayName?: string | null; phoneNumber?: string | null }): Promise<{
    userProfile: UserProfile;
    memberships: LibraryMembership[];
  }> {
    const uid = firebaseUser.uid;
    const rawEmail = (firebaseUser.email || '').trim().toLowerCase();
    const rawPhone = (firebaseUser.phoneNumber || '').replace(/\D/g, '').replace(/^91/, '');

    let userDocSnap = await getDoc(doc(db, 'users', uid));
    let userData: UserProfile | null = null;
    let isAutoLinked = false;

    if (userDocSnap.exists()) {
      userData = { uid, ...userDocSnap.data() } as UserProfile;
    } else {
      isAutoLinked = true;

      // Try phone lookup
      if (rawPhone && rawPhone.length === 10) {
        const qPhone = query(collection(db, 'users'), where('phone', 'in', [rawPhone, '+91' + rawPhone, '91' + rawPhone]));
        const snapPhone = await getDocs(qPhone);
        if (!snapPhone.empty) {
          const matchedData = snapPhone.docs[0].data();
          userData = { uid, ...matchedData } as UserProfile;
        }
      }

      // Try email lookup if phone didn't match
      if (!userData && rawEmail) {
        const qEmail = query(collection(db, 'users'), where('email', '==', rawEmail));
        const snapEmail = await getDocs(qEmail);
        if (!snapEmail.empty) {
          const matchedData = snapEmail.docs[0].data();
          userData = { uid, ...matchedData } as UserProfile;
        }
      }

      // Check students collection if profile is missing in 'users'
      if (!userData && (rawPhone || rawEmail || uid)) {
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
          console.warn("Student collection lookup warning:", e);
        }
      }

      // Fallback user creation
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
      }

      // SECURITY SANITIZATION FOR AUTO-LINKED PROFILES:
      // Prevent privilege escalation: if an auto-linked matched profile claims an elevated role
      // ('super-admin', 'library-admin', 'library-staff'), default to 'student' unless a verified membership doc exists.
      if (isAutoLinked) {
        if (userData.role === 'super-admin' || userData.role === 'library-admin' || userData.role === 'library-staff') {
          console.warn(`[Security] Auto-linked user ${uid} attempted to claim elevated role '${userData.role}'. Restricting client profile to 'student'.`);
          userData.role = 'student';
        }
      }

      // Save sanitized user profile under the authentic Firebase auth UID
      await setDoc(doc(db, 'users', uid), userData, { merge: true });
    }

    // Ensure UID alignment
    if (userData.uid !== uid) {
      userData.uid = uid;
      await setDoc(doc(db, 'users', uid), userData, { merge: true });
    }

    // Fetch memberships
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

    // Synthesize membership if user has libraryId but no document in memberships
    if (memberships.length === 0 && userData.libraryId) {
      const primaryLibId = userData.libraryId;
      let libName = 'My Study Library';

      try {
        const libSnap = await getDoc(doc(db, 'libraries', primaryLibId));
        if (libSnap.exists()) {
          libName = libSnap.data().name || libName;
        }
      } catch (e) {}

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
