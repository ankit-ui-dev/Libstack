import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  addDoc, 
  updateDoc, 
  serverTimestamp,
  onSnapshot 
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../config/firebase';
import { StudentProfile, LibraryInfo, AttendanceRecord, BillRecord, PaymentRecord, AppNotification } from '../types';

// Standard Express Backend Base URL (for local dev or deployment)
const BACKEND_BASE_URL = 'https://ais-dev-ojnupgzeovfyncdebq5tep-50115400434.asia-southeast1.run.app';

export const StudentApiService = {
  // Check if identifier exists and is registered as a student
  async preLoginCheck(email: string, libraryId?: string) {
    try {
      const response = await fetch(`${BACKEND_BASE_URL}/api/auth/pre-login-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, libraryId })
      });
      return await response.json();
    } catch (e) {
      console.warn('Backend pre-login check failed, proceeding via client SDK:', e);
      return { status: 'ok' };
    }
  },

  // Lookup student profile by Firebase Auth UID
  async getStudentProfileByUid(uid: string): Promise<StudentProfile | null> {
    try {
      const q = query(collection(db, 'students'), where('uid', '==', uid));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const docSnap = snap.docs[0];
        return { id: docSnap.id, ...docSnap.data() } as StudentProfile;
      }
      
      // Fallback: search by studentUid
      const q2 = query(collection(db, 'students'), where('studentUid', '==', uid));
      const snap2 = await getDocs(q2);
      if (!snap2.empty) {
        const docSnap = snap2.docs[0];
        return { id: docSnap.id, ...docSnap.data() } as StudentProfile;
      }
      return null;
    } catch (e) {
      console.error('Error fetching student profile:', e);
      return null;
    }
  },

  // Lookup library information
  async getLibraryInfo(libraryId: string): Promise<LibraryInfo | null> {
    try {
      const docRef = doc(db, 'libraries', libraryId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() } as LibraryInfo;
      }
      return null;
    } catch (e) {
      console.error('Error fetching library info:', e);
      return null;
    }
  },

  // Get current active attendance session for student
  async getActiveAttendanceSession(studentId: string): Promise<AttendanceRecord | null> {
    try {
      const q = query(
        collection(db, 'attendance'),
        where('studentId', '==', studentId),
        where('status', '==', 'active')
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const docSnap = snap.docs[0];
        return { id: docSnap.id, ...docSnap.data() } as AttendanceRecord;
      }
      return null;
    } catch (e) {
      console.error('Error fetching active attendance session:', e);
      return null;
    }
  },

  // Fetch attendance history
  async getAttendanceHistory(studentId: string): Promise<AttendanceRecord[]> {
    try {
      const q = query(
        collection(db, 'attendance'),
        where('studentId', '==', studentId),
        orderBy('loginTime', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as AttendanceRecord[];
    } catch (e) {
      console.error('Error fetching attendance history:', e);
      return [];
    }
  },

  // Toggle QR / Manual Clock In or Clock Out
  async recordAttendanceScan(student: StudentProfile, scanType: 'in' | 'out' | 'auto'): Promise<{ success: boolean; message: string; session?: AttendanceRecord }> {
    try {
      const activeSession = await this.getActiveAttendanceSession(student.id);
      
      if (activeSession && (scanType === 'out' || scanType === 'auto')) {
        // Clock Out
        const logoutTime = new Date();
        const loginTime = activeSession.loginTime?.toDate ? activeSession.loginTime.toDate() : new Date(activeSession.loginTime);
        const durationMinutes = Math.max(1, Math.round((logoutTime.getTime() - loginTime.getTime()) / 60000));

        await updateDoc(doc(db, 'attendance', activeSession.id), {
          logoutTime: serverTimestamp(),
          status: 'completed',
          durationMinutes
        });

        return { 
          success: true, 
          message: `Successfully clocked out! Session duration: ${durationMinutes} mins.`,
          session: { ...activeSession, logoutTime, status: 'completed', durationMinutes }
        };
      } else if (!activeSession && (scanType === 'in' || scanType === 'auto')) {
        // Clock In
        const dateString = new Date().toISOString().split('T')[0];
        const newDoc = await addDoc(collection(db, 'attendance'), {
          studentId: student.id,
          studentUid: student.uid || student.id,
          studentName: student.name,
          libraryId: student.libraryId,
          loginTime: serverTimestamp(),
          logoutTime: null,
          dateString,
          status: 'active'
        });

        return {
          success: true,
          message: 'Successfully clocked in to library!',
          session: { id: newDoc.id, studentId: student.id, libraryId: student.libraryId, loginTime: new Date(), logoutTime: null, dateString, status: 'active' }
        };
      } else {
        return {
          success: false,
          message: activeSession ? 'You are already clocked in.' : 'No active session found to clock out.'
        };
      }
    } catch (e) {
      console.error('Attendance recording error:', e);
      return { success: false, message: 'Failed to record attendance. Please try again.' };
    }
  },

  // Fetch Student Bills
  async getStudentBills(studentUid: string): Promise<BillRecord[]> {
    try {
      const q = query(
        collection(db, 'bills'),
        where('studentUid', '==', studentUid),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as BillRecord[];
    } catch (e) {
      console.error('Error fetching student bills:', e);
      return [];
    }
  },

  // Fetch Student Payment Records
  async getStudentPayments(studentUid: string): Promise<PaymentRecord[]> {
    try {
      const q = query(
        collection(db, 'payments'),
        where('studentUid', '==', studentUid),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as PaymentRecord[];
    } catch (e) {
      console.error('Error fetching student payments:', e);
      return [];
    }
  },

  // Upload Payment Receipt / Proof Screenshot
  async uploadPaymentProof(billId: string, studentUid: string, libraryId: string, imageUri: string, transactionId?: string): Promise<boolean> {
    try {
      let downloadUrl = '';
      if (imageUri) {
        const response = await fetch(imageUri);
        const blob = await response.blob();
        const filename = `receipts/${studentUid}_${Date.now()}.jpg`;
        const storageRef = ref(storage, filename);
        await uploadBytes(storageRef, blob);
        downloadUrl = await getDownloadURL(storageRef);
      }

      await updateDoc(doc(db, 'bills', billId), {
        status: 'verifying',
        transactionId: transactionId || 'MANUAL_UPI',
        screenshotUrl: downloadUrl,
        updatedAt: serverTimestamp()
      });

      // Also create payment entry for admin verification
      await addDoc(collection(db, 'payments'), {
        billId,
        studentUid,
        libraryId,
        amount: 0, // Admin updates amount
        method: 'manual',
        status: 'verifying',
        transactionId: transactionId || 'MANUAL_UPI',
        screenshotUrl: downloadUrl,
        createdAt: serverTimestamp()
      });

      return true;
    } catch (e) {
      console.error('Error uploading payment proof:', e);
      return false;
    }
  },

  // Subscribe to Notifications
  subscribeNotifications(userUid: string, callback: (notifications: AppNotification[]) => void) {
    const q = query(
      collection(db, 'notifications'),
      where('user_uid', '==', userUid),
      orderBy('created_at', 'desc'),
      limit(20)
    );

    return onSnapshot(q, (snap) => {
      const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as AppNotification[];
      callback(list);
    }, (err) => {
      console.error('Notification snapshot error:', err);
      callback([]);
    });
  },

  // Mark notification as read
  async markNotificationRead(notificationId: string) {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true
      });
    } catch (e) {
      console.error('Failed to mark notification read:', e);
    }
  }
};
