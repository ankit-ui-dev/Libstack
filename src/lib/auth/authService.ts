import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signInWithPhoneNumber, 
  RecaptchaVerifier, 
  GoogleAuthProvider, 
  OAuthProvider, 
  signInWithPopup, 
  signOut as firebaseSignOut,
  User as FirebaseUser,
  ConfirmationResult
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  serverTimestamp 
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile, LibraryMembership, UserRole, Library } from '../../types';

export interface AuthSession {
  uid: string;
  userProfile: UserProfile;
  libraryId: string | null;
  activeLibrary: Library | null;
  role: UserRole;
  permissions: string[];
  memberships: LibraryMembership[];
}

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

/**
 * Phase 1: Resolves User Profile & Normalized Memberships from Firestore by Firebase UID
 */
export async function resolveUserAndMemberships(firebaseUser: FirebaseUser): Promise<{
  userProfile: UserProfile;
  memberships: LibraryMembership[];
}> {
  const uid = firebaseUser.uid;
  const rawEmail = (firebaseUser.email || '').trim().toLowerCase();
  const rawPhone = (firebaseUser.phoneNumber || '').replace(/\D/g, '').replace(/^91/, '');

  let userDocSnap = await getDoc(doc(db, 'users', uid));
  let userData: UserProfile | null = null;

  if (userDocSnap.exists()) {
    userData = { uid, ...userDocSnap.data() } as UserProfile;
  } else {
    // If user document isn't stored at doc('users', uid), check by phone/email to consolidate accounts
    if (rawPhone && rawPhone.length === 10) {
      const qPhone = query(collection(db, 'users'), where('phone', 'in', [rawPhone, '+91' + rawPhone, '91' + rawPhone]));
      const snapPhone = await getDocs(qPhone);
      if (!snapPhone.empty) {
        userData = { uid: snapPhone.docs[0].id, ...snapPhone.docs[0].data() } as UserProfile;
      }
    }

    if (!userData && rawEmail) {
      const qEmail = query(collection(db, 'users'), where('email', '==', rawEmail));
      const snapEmail = await getDocs(qEmail);
      if (!snapEmail.empty) {
        userData = { uid: snapEmail.docs[0].id, ...snapEmail.docs[0].data() } as UserProfile;
      }
    }

    // Auto-bootstrap Super Admin if email matches system administrator
    if (rawEmail === 'ankit111pandey@gmail.com') {
      userData = {
        uid,
        email: rawEmail,
        name: firebaseUser.displayName || 'Super Admin',
        role: 'super-admin',
        accountStatus: 'active',
        approvalStatus: 'approved'
      };
      await setDoc(doc(db, 'users', uid), userData, { merge: true });
    }

    // If still no user profile, check 'students' collection for student record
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
        } else if (rawPhone) {
          const qStud = query(collection(db, 'students'), where('phone', 'in', [rawPhone, '+91' + rawPhone, '91' + rawPhone]));
          const snapStud = await getDocs(qStud);
          if (!snapStud.empty) {
            const sData = snapStud.docs[0].data();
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
        }
      } catch (e) {
        console.warn("Student collection lookup warning:", e);
      }
    }

    // Baseline fallback creation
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
      await setDoc(doc(db, 'users', uid), userData, { merge: true });
    }
  }

  // Ensure UID in doc matches Firebase Auth UID
  if (userData.uid !== uid) {
    userData.uid = uid;
    await setDoc(doc(db, 'users', uid), userData, { merge: true });
  }

  // Fetch normalized memberships from 'memberships' collection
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

  // Auto-synthesize membership if user has a libraryId on user profile or student doc but no doc in 'memberships' collection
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

    // Save synthesized membership back to Firestore for normalized persistence
    try {
      await setDoc(doc(db, 'memberships', synthMembership.id), {
        userId: uid,
        libraryId: primaryLibId,
        libraryName: libName,
        role: userData.role || 'student',
        status: 'active',
        joinedAt: serverTimestamp(),
        permissions: synthMembership.permissions
      }, { merge: true });
    } catch (e) {
      console.warn("Failed to persist synthesized membership:", e);
    }
  }

  // Update user profile object with normalized memberships map
  const membershipsMap: Record<string, { role: UserRole; status: string; libraryName: string }> = {};
  memberships.forEach(m => {
    membershipsMap[m.libraryId] = {
      role: m.role,
      status: m.status,
      libraryName: m.libraryName
    };
  });
  userData.memberships = membershipsMap;

  return { userProfile: userData, memberships };
}

/**
 * Phase 2: Resolves Active Session containing uid, active library, role, and permissions
 */
export async function createAuthSession(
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
    try {
      const libSnap = await getDoc(doc(db, 'libraries', activeLibId));
      if (libSnap.exists()) {
        activeLibrary = { id: libSnap.id, ...libSnap.data() } as Library;
      }
    } catch (err) {
      console.warn("Error loading active library object:", err);
    }
  }

  const permissions = activeMembership?.permissions || DEFAULT_ROLE_PERMISSIONS[activeRole] || [];

  return {
    uid: userProfile.uid,
    userProfile,
    libraryId: activeLibId,
    activeLibrary,
    role: activeRole,
    permissions,
    memberships
  };
}

// Multi-Platform Authentication Providers:

export async function signInWithEmail(email: string, pass: string) {
  return await signInWithEmailAndPassword(auth, email.trim(), pass);
}

export async function signUpWithEmail(email: string, pass: string, displayName?: string, phone?: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
  const uid = cred.user.uid;
  
  const userProfile: UserProfile = {
    uid,
    email: email.trim().toLowerCase(),
    name: displayName || email.split('@')[0],
    phone: phone ? phone.replace(/\D/g, '') : '',
    role: 'student',
    accountStatus: 'active',
    approvalStatus: 'approved'
  };

  await setDoc(doc(db, 'users', uid), userProfile, { merge: true });
  return cred;
}

export async function requestPhoneOTP(phone: string, containerId: string = 'recaptcha-container'): Promise<ConfirmationResult> {
  const cleanPhone = phone.replace(/\D/g, '');
  const formattedPhone = cleanPhone.startsWith('91') && cleanPhone.length === 12 
    ? '+' + cleanPhone 
    : (cleanPhone.length === 10 ? '+91' + cleanPhone : '+' + cleanPhone);

  const verifier = new RecaptchaVerifier(auth, containerId, {
    size: 'invisible'
  });

  return await signInWithPhoneNumber(auth, formattedPhone, verifier);
}

export async function verifyPhoneOTP(confirmationResult: ConfirmationResult, code: string) {
  return await confirmationResult.confirm(code);
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  return await signInWithPopup(auth, provider);
}

export async function signInWithApple() {
  const provider = new OAuthProvider('apple.com');
  return await signInWithPopup(auth, provider);
}

export async function registerLibraryAccount(params: {
  libraryName: string;
  adminName: string;
  email: string;
  pass: string;
  phone?: string;
}) {
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.pass);
  const uid = cred.user.uid;

  const libRef = doc(collection(db, 'libraries'));
  const libraryId = libRef.id;
  const slug = params.libraryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `lib-${Date.now()}`;

  await setDoc(libRef, {
    id: libraryId,
    name: params.libraryName.trim(),
    slug,
    code: slug,
    ownerEmail: params.email.trim().toLowerCase(),
    ownerUid: uid,
    status: 'active',
    plan: 'trial',
    createdAt: new Date().toISOString()
  });

  const userProfile: UserProfile = {
    uid,
    email: params.email.trim().toLowerCase(),
    name: params.adminName.trim() || 'Library Owner',
    phone: params.phone ? params.phone.replace(/\D/g, '') : '',
    role: 'library-admin',
    libraryId: libraryId,
    accountStatus: 'active',
    approvalStatus: 'approved'
  };

  await setDoc(doc(db, 'users', uid), userProfile, { merge: true });

  const memRef = doc(db, 'memberships', `${uid}_${libraryId}`);
  await setDoc(memRef, {
    userId: uid,
    libraryId,
    libraryName: params.libraryName.trim(),
    role: 'library-admin',
    status: 'active',
    joinedAt: new Date().toISOString(),
    permissions: DEFAULT_ROLE_PERMISSIONS['library-admin']
  });

  return { cred, libraryId, userProfile };
}

export async function signOutUser() {
  localStorage.removeItem('libstack_user_profile');
  localStorage.removeItem('libstack_active_session');
  return await firebaseSignOut(auth);
}
