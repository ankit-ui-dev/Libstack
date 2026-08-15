import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db } from '../../config/firebase';
import { Student, AttendanceLog, Bill, StudentPayment, NotificationItem, Seat } from '../../types';

export const studentService = {
  /**
   * Fetches the student record for the authenticated user and library
   */
  async getStudentRecord(userUid: string, libraryId: string): Promise<Student | null> {
    try {
      // 1. Try direct lookup by doc ID
      const directDoc = await getDoc(doc(db, 'students', userUid));
      if (directDoc.exists()) {
        const data = directDoc.data();
        if (data.libraryId === libraryId || !data.libraryId) {
          return { id: directDoc.id, ...data } as Student;
        }
      }

      // 2. Query by uid
      const qUid = query(
        collection(db, 'students'),
        where('uid', '==', userUid),
        where('libraryId', '==', libraryId)
      );
      const snapUid = await getDocs(qUid);
      if (!snapUid.empty) {
        return { id: snapUid.docs[0].id, ...snapUid.docs[0].data() } as Student;
      }

      // 3. Query by studentUid
      const qStudentUid = query(
        collection(db, 'students'),
        where('studentUid', '==', userUid),
        where('libraryId', '==', libraryId)
      );
      const snapStudentUid = await getDocs(qStudentUid);
      if (!snapStudentUid.empty) {
        return { id: snapStudentUid.docs[0].id, ...snapStudentUid.docs[0].data() } as Student;
      }

      // Fallback: search across all students in library matching email or phone
      return null;
    } catch (error) {
      console.error('[StudentService] getStudentRecord error:', error);
      return null;
    }
  },

  /**
   * Fetches today's attendance log for the student
   */
  async getTodayAttendance(studentUid: string, studentRecordId: string | null, libraryId: string): Promise<AttendanceLog | null> {
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      // Query active/today's attendance logs
      const idsToCheck = [studentUid];
      if (studentRecordId && studentRecordId !== studentUid) {
        idsToCheck.push(studentRecordId);
      }

      const q = query(
        collection(db, 'attendance_logs'),
        where('libraryId', '==', libraryId),
        where('studentId', 'in', idsToCheck),
        orderBy('loginTime', 'desc'),
        limit(5)
      );

      const snap = await getDocs(q);
      if (snap.empty) return null;

      // Look for an active session (logoutTime is null or status is 'active')
      const activeDoc = snap.docs.find(d => {
        const data = d.data();
        return !data.logoutTime && (data.status === 'active' || data.status === 'present');
      });

      if (activeDoc) {
        return { id: activeDoc.id, ...activeDoc.data() } as AttendanceLog;
      }

      // Look for today's completed session
      const todayDoc = snap.docs.find(d => {
        const data = d.data();
        const dateStr = data.dateStr || data.dateString || (data.loginTime?.toDate ? data.loginTime.toDate().toISOString().split('T')[0] : '');
        return dateStr === todayStr;
      });

      if (todayDoc) {
        return { id: todayDoc.id, ...todayDoc.data() } as AttendanceLog;
      }

      return null;
    } catch (error) {
      console.error('[StudentService] getTodayAttendance error:', error);
      return null;
    }
  },

  /**
   * Performs Student Check-In
   */
  async checkIn(studentUid: string, studentRecordId: string | null, libraryId: string, studentName: string): Promise<{ success: boolean; log?: AttendanceLog; message?: string }> {
    try {
      // First check if already checked in
      const existing = await this.getTodayAttendance(studentUid, studentRecordId, libraryId);
      if (existing && (!existing.logoutTime && (existing.status === 'active' || existing.status === 'present'))) {
        return { success: false, message: 'You are already checked in.' };
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const targetStudentId = studentRecordId || studentUid;

      const newLogData = {
        studentId: targetStudentId,
        studentName: studentName || 'Student',
        libraryId,
        loginTime: serverTimestamp(),
        logoutTime: null,
        dateStr: todayStr,
        dateString: todayStr,
        status: 'active',
        type: 'mobile_checkin',
        createdAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'attendance_logs'), newLogData);
      return {
        success: true,
        log: {
          id: docRef.id,
          ...newLogData,
          checkInTime: new Date().toISOString(),
          loginTime: new Date().toISOString()
        } as unknown as AttendanceLog
      };
    } catch (error: any) {
      console.error('[StudentService] checkIn error:', error);
      return { success: false, message: error.message || 'Check-in failed.' };
    }
  },

  /**
   * Performs Student Check-Out
   */
  async checkOut(logId: string, loginTime: any): Promise<{ success: boolean; message?: string }> {
    try {
      const now = new Date();
      let startTime = new Date();

      if (loginTime?.toDate) {
        startTime = loginTime.toDate();
      } else if (typeof loginTime === 'string') {
        startTime = new Date(loginTime);
      } else if (typeof loginTime === 'number') {
        startTime = new Date(loginTime);
      }

      const diffMs = Math.max(0, now.getTime() - startTime.getTime());
      const durationMinutes = Math.round(diffMs / (1000 * 60));

      await updateDoc(doc(db, 'attendance_logs', logId), {
        logoutTime: serverTimestamp(),
        checkOutTime: serverTimestamp(),
        status: 'completed',
        durationMinutes,
        updatedAt: serverTimestamp()
      });

      return { success: true };
    } catch (error: any) {
      console.error('[StudentService] checkOut error:', error);
      return { success: false, message: error.message || 'Check-out failed.' };
    }
  },

  /**
   * Fetches attendance history for the student
   */
  async getAttendanceHistory(studentUid: string, studentRecordId: string | null, libraryId: string, limitCount: number = 30): Promise<AttendanceLog[]> {
    try {
      const idsToCheck = [studentUid];
      if (studentRecordId && studentRecordId !== studentUid) {
        idsToCheck.push(studentRecordId);
      }

      const q = query(
        collection(db, 'attendance_logs'),
        where('libraryId', '==', libraryId),
        where('studentId', 'in', idsToCheck),
        orderBy('loginTime', 'desc'),
        limit(limitCount)
      );

      const snap = await getDocs(q);
      return snap.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as AttendanceLog[];
    } catch (error) {
      console.error('[StudentService] getAttendanceHistory error:', error);
      return [];
    }
  },

  /**
   * Fetches student bills (pending & paid)
   */
  async getStudentBills(studentUid: string, studentRecordId: string | null, libraryId: string): Promise<Bill[]> {
    try {
      const idsToCheck = [studentUid];
      if (studentRecordId && studentRecordId !== studentUid) {
        idsToCheck.push(studentRecordId);
      }

      const qUid = query(
        collection(db, 'bills'),
        where('libraryId', '==', libraryId),
        where('studentUid', 'in', idsToCheck)
      );

      const snapUid = await getDocs(qUid);
      const billsMap = new Map<string, Bill>();

      snapUid.docs.forEach(d => {
        billsMap.set(d.id, { id: d.id, ...d.data() } as Bill);
      });

      // Also check by studentId
      const qStudentId = query(
        collection(db, 'bills'),
        where('libraryId', '==', libraryId),
        where('studentId', 'in', idsToCheck)
      );
      const snapStudentId = await getDocs(qStudentId);
      snapStudentId.docs.forEach(d => {
        if (!billsMap.has(d.id)) {
          billsMap.set(d.id, { id: d.id, ...d.data() } as Bill);
        }
      });

      const list = Array.from(billsMap.values());
      // Sort: unpaid/pending first, then by createdAt desc
      return list.sort((a, b) => {
        const isAUnpaid = a.status === 'unpaid' || a.status === 'pending' || a.status === 'overdue';
        const isBUnpaid = b.status === 'unpaid' || b.status === 'pending' || b.status === 'overdue';
        if (isAUnpaid && !isBUnpaid) return -1;
        if (!isAUnpaid && isBUnpaid) return 1;
        return 0;
      });
    } catch (error) {
      console.error('[StudentService] getStudentBills error:', error);
      return [];
    }
  },

  /**
   * Fetches a single bill by ID
   */
  async getBillById(billId: string): Promise<Bill | null> {
    try {
      const docSnap = await getDoc(doc(db, 'bills', billId));
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Bill;
      }
      return null;
    } catch (error) {
      console.error('[StudentService] getBillById error:', error);
      return null;
    }
  },

  /**
   * Fetches payment history for student
   */
  async getStudentPayments(studentUid: string, studentRecordId: string | null, libraryId: string): Promise<StudentPayment[]> {
    try {
      const idsToCheck = [studentUid];
      if (studentRecordId && studentRecordId !== studentUid) {
        idsToCheck.push(studentRecordId);
      }

      const q = query(
        collection(db, 'student_payments'),
        where('libraryId', '==', libraryId),
        where('studentUid', 'in', idsToCheck)
      );

      const snap = await getDocs(q);
      return snap.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as StudentPayment[];
    } catch (error) {
      console.error('[StudentService] getStudentPayments error:', error);
      return [];
    }
  },

  /**
   * Fetches in-app notifications for student
   */
  async getNotifications(userUid: string, libraryId: string): Promise<NotificationItem[]> {
    try {
      const q = query(
        collection(db, 'notifications'),
        where('user_uid', '==', userUid)
      );

      const snap = await getDocs(q);
      const list = snap.docs
        .map(d => ({ id: d.id, ...d.data() } as NotificationItem))
        .filter(item => !item.libraryId || item.libraryId === libraryId);

      return list;
    } catch (error) {
      console.error('[StudentService] getNotifications error:', error);
      return [];
    }
  },

  /**
   * Marks a notification as read
   */
  async markNotificationAsRead(notificationId: string): Promise<boolean> {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true
      });
      return true;
    } catch (error) {
      console.error('[StudentService] markNotificationAsRead error:', error);
      return false;
    }
  },

  /**
   * Marks all notifications as read for student
   */
  async markAllNotificationsAsRead(notifications: NotificationItem[]): Promise<boolean> {
    try {
      const unread = notifications.filter(n => !n.read);
      await Promise.all(unread.map(n => updateDoc(doc(db, 'notifications', n.id), { read: true })));
      return true;
    } catch (error) {
      console.error('[StudentService] markAllNotificationsAsRead error:', error);
      return false;
    }
  },

  /**
   * Fetches seat details by seat number or ID
   */
  async getSeatDetails(seatNumber: string | number, libraryId: string): Promise<Seat | null> {
    try {
      const numStr = String(seatNumber);
      const q = query(
        collection(db, 'seats'),
        where('libraryId', '==', libraryId),
        where('seatNumber', '==', numStr)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        return { id: snap.docs[0].id, ...snap.docs[0].data() } as Seat;
      }
      return null;
    } catch (error) {
      console.error('[StudentService] getSeatDetails error:', error);
      return null;
    }
  }
};
