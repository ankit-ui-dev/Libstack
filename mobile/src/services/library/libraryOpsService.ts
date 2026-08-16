import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  addDoc, 
  setDoc,
  updateDoc, 
  query, 
  where, 
  orderBy, 
  limit as limitTo, 
  serverTimestamp, 
  writeBatch,
  runTransaction
} from 'firebase/firestore';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, secondaryAuth } from '../../config/firebase';
import { 
  Student, 
  AttendanceLog, 
  Bill, 
  PaymentRecord, 
  Inquiry, 
  AppNotification, 
  LibraryNotification,
  Library, 
  Seat 
} from '../../types';

export interface DashboardMetrics {
  totalStudents: number;
  activeStudents: number;
  totalSeats: number;
  occupiedSeats: number;
  availableSeats: number;
  todayAttendance: number;
  pendingDuesAmount: number;
  pendingBillsCount: number;
  todayRevenue: number;
  pendingInquiriesCount: number;
  unreadNotificationsCount: number;
}

export const libraryOpsService = {
  /**
   * Fetches real operational metrics for the active library dashboard
   */
  async getDashboardMetrics(libraryId: string, userUid: string): Promise<DashboardMetrics> {
    if (!libraryId) {
      throw new Error("Library ID is required to fetch metrics");
    }

    try {
      // 1. Fetch Students
      const studentsQ = query(
        collection(db, 'students'),
        where('libraryId', '==', libraryId)
      );
      const studentsSnap = await getDocs(studentsQ);
      const totalStudents = studentsSnap.size;
      let activeStudents = 0;
      studentsSnap.docs.forEach(docSnap => {
        const status = docSnap.data().status;
        if (status === 'active') activeStudents++;
      });

      // 2. Fetch Library Config for seat limit
      let totalSeats = 50;
      const libSnap = await getDoc(doc(db, 'libraries', libraryId));
      if (libSnap.exists()) {
        const libData = libSnap.data();
        totalSeats = libData.totalSeats || 50;
      }

      // 3. Fetch Seats Collection
      const seatsQ = query(
        collection(db, 'seats'),
        where('libraryId', '==', libraryId)
      );
      const seatsSnap = await getDocs(seatsQ);
      let occupiedSeats = 0;
      seatsSnap.docs.forEach(docSnap => {
        const data = docSnap.data();
        if (data.isOccupied || data.status === 'occupied' || data.assignedStudentId) occupiedSeats++;
      });
      const availableSeats = Math.max(0, totalSeats - occupiedSeats);

      // 4. Fetch Today's Attendance
      const todayStr = new Date().toISOString().split('T')[0];
      const attendanceQ = query(
        collection(db, 'attendance_logs'),
        where('libraryId', '==', libraryId),
        where('dateString', '==', todayStr)
      );
      const attendanceSnap = await getDocs(attendanceQ);
      const todayAttendance = attendanceSnap.size;

      // 5. Fetch Pending Bills
      const billsQ = query(
        collection(db, 'bills'),
        where('libraryId', '==', libraryId),
        where('status', 'in', ['pending', 'verifying'])
      );
      const billsSnap = await getDocs(billsQ);
      let pendingDuesAmount = 0;
      const pendingBillsCount = billsSnap.size;
      billsSnap.docs.forEach(docSnap => {
        pendingDuesAmount += Number(docSnap.data().amount || 0);
      });

      // 6. Fetch Today's Revenue (payments paid today)
      let todayRevenue = 0;
      try {
        const paymentsQ = query(
          collection(db, 'student_payments'),
          where('libraryId', '==', libraryId),
          where('status', '==', 'paid')
        );
        const paymentsSnap = await getDocs(paymentsQ);
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        paymentsSnap.docs.forEach(pDoc => {
          const data = pDoc.data();
          const paidAt = data.paidAt?.toDate ? data.paidAt.toDate() : new Date(data.paidAt || data.createdAt);
          if (paidAt >= startOfToday) {
            todayRevenue += Number(data.amount || 0);
          }
        });
      } catch (e) {
        console.warn("Error calculating today revenue:", e);
      }

      // 7. Fetch Pending Inquiries
      let pendingInquiriesCount = 0;
      try {
        const inquiriesQ = query(
          collection(db, 'inquiries'),
          where('libraryId', '==', libraryId),
          where('status', 'in', ['pending', 'new'])
        );
        const inquiriesSnap = await getDocs(inquiriesQ);
        pendingInquiriesCount = inquiriesSnap.size;
      } catch (e) {
        console.warn("Error fetching inquiries count:", e);
      }

      // 8. Fetch Unread Notifications
      let unreadNotificationsCount = 0;
      try {
        const notifQ = query(
          collection(db, 'notifications'),
          where('libraryId', '==', libraryId),
          where('read', '==', false)
        );
        const notifSnap = await getDocs(notifQ);
        unreadNotificationsCount = notifSnap.size;
      } catch (e) {
        console.warn("Error fetching unread notifications count:", e);
      }

      return {
        totalStudents,
        activeStudents,
        totalSeats,
        occupiedSeats,
        availableSeats,
        todayAttendance,
        pendingDuesAmount,
        pendingBillsCount,
        todayRevenue,
        pendingInquiriesCount,
        unreadNotificationsCount
      };
    } catch (err) {
      console.error("[libraryOpsService] Error getting dashboard metrics:", err);
      return {
        totalStudents: 0,
        activeStudents: 0,
        totalSeats: 0,
        occupiedSeats: 0,
        availableSeats: 0,
        todayAttendance: 0,
        pendingDuesAmount: 0,
        pendingBillsCount: 0,
        todayRevenue: 0,
        pendingInquiriesCount: 0,
        unreadNotificationsCount: 0
      };
    }
  },

  /**
   * STUDENTS MANAGEMENT
   */
  async getStudents(
    libraryId: string, 
    filterStatus: string = 'all', 
    searchQuery: string = ''
  ): Promise<Student[]> {
    if (!libraryId) return [];

    let q = query(
      collection(db, 'students'),
      where('libraryId', '==', libraryId)
    );

    const snap = await getDocs(q);
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() } as Student));

    // Status filter
    if (filterStatus && filterStatus !== 'all') {
      if (filterStatus === 'active') {
        list = list.filter(s => s.status === 'active');
      } else if (filterStatus === 'inactive' || filterStatus === 'left') {
        list = list.filter(s => s.status === 'inactive' || s.status === 'left' || s.status === 'left_library');
      }
    }

    // Search query
    if (searchQuery.trim()) {
      const term = searchQuery.toLowerCase().trim();
      list = list.filter(s => 
        (s.name && s.name.toLowerCase().includes(term)) ||
        (s.phone && s.phone.includes(term)) ||
        (s.studentCustomId && s.studentCustomId.toLowerCase().includes(term)) ||
        (s.email && s.email.toLowerCase().includes(term)) ||
        (s.seatNumber && String(s.seatNumber) === term)
      );
    }

    // Sort active first, then name
    return list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  },

  async getStudentDetails(libraryId: string, studentId: string): Promise<Student | null> {
    if (!libraryId || !studentId) return null;
    const docSnap = await getDoc(doc(db, 'students', studentId));
    if (!docSnap.exists()) return null;
    const data = docSnap.data();
    if (data.libraryId !== libraryId) {
      throw new Error("Unauthorized access to student record from different library");
    }
    return { id: docSnap.id, ...data } as Student;
  },

  async addStudent(
    libraryId: string, 
    data: {
      name: string;
      phone: string;
      email?: string;
      seatNumber?: number | string;
      planName?: string;
      planType?: 'monthly' | 'weekly' | 'quarterly' | 'custom_date';
      amount?: number;
      joiningDate?: string;
      expiryDate?: string;
    }
  ): Promise<string> {
    if (!libraryId) throw new Error("Library ID is required");

    const cleanPhone = data.phone.trim().replace(/\D/g, '');
    const cleanEmail = (data.email || '').trim().toLowerCase();

    // 1. Duplicate checks
    if (cleanEmail) {
      const qEmail = query(collection(db, 'students'), where('libraryId', '==', libraryId), where('email', '==', cleanEmail));
      const snapEmail = await getDocs(qEmail);
      if (!snapEmail.empty) {
        throw new Error("This email is already registered in this library.");
      }
    }

    const qPhone = query(collection(db, 'students'), where('libraryId', '==', libraryId), where('phone', '==', cleanPhone));
    const snapPhone = await getDocs(qPhone);
    if (!snapPhone.empty) {
      throw new Error("This phone number is already registered in this library.");
    }

    // Get library name if possible for memberships
    let libraryName = 'My Study Library';
    try {
      const libSnap = await getDoc(doc(db, 'libraries', libraryId));
      if (libSnap.exists()) {
        libraryName = libSnap.data().name || libraryName;
      }
    } catch (e) {
      console.warn("Library fetch error during onboarding:", e);
    }

    // 2. Resolve Auth UID (using secondaryAuth to prevent logging out admin)
    let targetUid = '';
    const tempPassword = `lib${cleanPhone.substring(0, 5)}!`;
    const finalEmail = cleanEmail || `${cleanPhone}@libstack.user`;

    try {
      const authRes = await createUserWithEmailAndPassword(secondaryAuth, finalEmail, tempPassword);
      targetUid = authRes.user.uid;
      await signOut(secondaryAuth);
    } catch (authErr: any) {
      console.error("[libraryOpsService] Auth creation error:", authErr);
      if (authErr.code === 'auth/email-already-in-use') {
        throw new Error("This email is already registered under another account on the system.");
      }
      throw new Error(authErr.message || "Failed to create authentication credentials for student.");
    }

    // 3. Create profile and student entries (using writeBatch)
    const libPrefix = libraryName.replace(/\s+/g, '').substring(0, 4).toUpperCase() || 'LIB';
    const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
    const customId = `${libPrefix}-${randomPart}`;

    const userProfile = {
      uid: targetUid,
      email: finalEmail,
      name: data.name.trim(),
      role: 'student',
      phone: cleanPhone,
      approvalStatus: 'approved',
      libraryId,
      memberships: {
        [libraryId]: {
          role: 'student',
          status: 'active',
          libraryName
        }
      }
    };

    const joiningDate = data.joiningDate ? new Date(data.joiningDate) : new Date();
    let expiryDate = new Date(joiningDate);
    if (data.planType === 'weekly') {
      expiryDate.setDate(expiryDate.getDate() + 7);
    } else if (data.planType === 'monthly' || !data.planType) {
      expiryDate.setMonth(expiryDate.getMonth() + 1);
    } else if (data.planType === 'quarterly') {
      expiryDate.setMonth(expiryDate.getMonth() + 3);
    } else if (data.planType === 'custom_date' && data.expiryDate) {
      expiryDate = new Date(data.expiryDate);
    } else {
      expiryDate.setDate(expiryDate.getDate() + 30);
    }

    const studentDocData: any = {
      libraryId,
      studentUid: targetUid,
      studentCustomId: customId,
      name: data.name.trim(),
      phone: cleanPhone,
      email: finalEmail,
      status: 'active',
      planName: data.planName || 'Full Day',
      planType: data.planType || 'monthly',
      amount: Number(data.amount || 0),
      monthlyFee: Number(data.amount || 0),
      joiningDate,
      expiryDate,
      createdAt: serverTimestamp()
    };

    if (data.seatNumber && String(data.seatNumber).trim()) {
      studentDocData.seatNumber = String(data.seatNumber);
    }

    // Atomic Batch Commit for User Profile & Student Profile
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', targetUid), userProfile, { merge: true });
    batch.set(doc(db, 'students', targetUid), studentDocData, { merge: true });
    await batch.commit();

    // 4. Assign Seat if seatNumber is specified
    if (studentDocData.seatNumber) {
      try {
        await this.assignSeat(libraryId, studentDocData.seatNumber, targetUid, studentDocData.name);
      } catch (seatErr: any) {
        console.warn("Seat assignment failed during registration:", seatErr);
        // We still consider registration successful but log/alert the user
      }
    }

    return targetUid;
  },

  async updateStudent(
    libraryId: string, 
    studentId: string, 
    updateData: Partial<Student>
  ): Promise<void> {
    const student = await this.getStudentDetails(libraryId, studentId);
    if (!student) throw new Error("Student not found or access denied");

    const oldSeatNumber = student.seatNumber;
    const newSeatNumber = updateData.seatNumber;

    const payload: any = {
      ...updateData,
      updatedAt: serverTimestamp()
    };

    delete payload.id;
    delete payload.libraryId; // Prevent changing libraryId

    await updateDoc(doc(db, 'students', studentId), payload);

    // If seat changed
    if (newSeatNumber !== undefined && newSeatNumber !== oldSeatNumber) {
      if (oldSeatNumber) {
        await this.releaseSeat(libraryId, oldSeatNumber, studentId);
      }
      if (newSeatNumber && String(newSeatNumber).trim()) {
        await this.assignSeat(libraryId, newSeatNumber, studentId, student.name);
      }
    }
  },

  async setStudentStatus(
    libraryId: string, 
    studentId: string, 
    status: 'active' | 'inactive' | 'left'
  ): Promise<void> {
    const student = await this.getStudentDetails(libraryId, studentId);
    if (!student) throw new Error("Student not found");

    await updateDoc(doc(db, 'students', studentId), {
      status,
      updatedAt: serverTimestamp(),
      ...(status === 'left' ? { leftLibraryAt: serverTimestamp() } : {})
    });

    // If student marked inactive/left, release their seat
    if ((status === 'inactive' || status === 'left') && student.seatNumber) {
      await this.releaseSeat(libraryId, student.seatNumber, studentId);
    }
  },

  /**
   * SEAT MANAGEMENT WITH CONCURRENCY & TRANSACTIONAL SANITY
   */
  async getSeats(libraryId: string): Promise<Seat[]> {
    if (!libraryId) return [];

    // Get total seats setting from library
    let totalSeats = 50;
    const libSnap = await getDoc(doc(db, 'libraries', libraryId));
    if (libSnap.exists()) {
      totalSeats = libSnap.data().totalSeats || 50;
    }

    // Get recorded seats from 'seats' collection
    const seatsQ = query(collection(db, 'seats'), where('libraryId', '==', libraryId));
    const seatsSnap = await getDocs(seatsQ);
    const existingSeatsMap = new Map<string, Seat>();

    seatsSnap.docs.forEach(docSnap => {
      const data = docSnap.data();
      const s = { 
        id: docSnap.id, 
        ...data,
        isOccupied: data.isOccupied ?? (data.status === 'occupied' || Boolean(data.assignedStudentId)),
        assignedStudentUid: data.assignedStudentUid || data.assignedStudentId
      } as Seat;
      existingSeatsMap.set(String(s.seatNumber), s);
    });

    // Generate full seat list (1 to totalSeats)
    const result: Seat[] = [];
    for (let i = 1; i <= totalSeats; i++) {
      const numStr = String(i);
      if (existingSeatsMap.has(numStr)) {
        result.push(existingSeatsMap.get(numStr)!);
      } else {
        result.push({
          id: `seat_${libraryId}_${numStr}`,
          libraryId,
          seatNumber: numStr,
          status: 'available',
          isOccupied: false
        });
      }
    }

    return result;
  },

  async assignSeat(
    libraryId: string, 
    seatNumber: number | string, 
    studentId: string, 
    studentName?: string
  ): Promise<void> {
    if (!libraryId || !seatNumber || !studentId) {
      throw new Error("Invalid parameters for seat assignment");
    }

    const seatNumStr = String(seatNumber);
    const seatDocId = `seat_${libraryId}_${seatNumStr}`;
    const seatRef = doc(db, 'seats', seatDocId);

    // Use standard setDoc and updateDoc instead of runTransaction to avoid infinite retry/hangs
    const seatSnap = await getDoc(seatRef);

    if (seatSnap.exists()) {
      const data = seatSnap.data();
      const currentStudentId = data.assignedStudentId || data.assignedStudentUid;
      if ((data.isOccupied || data.status === 'occupied') && currentStudentId && currentStudentId !== studentId) {
        throw new Error(`Seat #${seatNumStr} is already occupied by another student.`);
      }
    }

    await setDoc(seatRef, {
      libraryId,
      seatNumber: seatNumStr,
      status: 'occupied',
      isOccupied: true,
      assignedStudentId: studentId,
      assignedStudentUid: studentId,
      assignedStudentName: studentName || 'Student',
      updatedAt: serverTimestamp()
    }, { merge: true });

    // Update student record
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      seatNumber: seatNumStr,
      updatedAt: serverTimestamp()
    });
  },

  async releaseSeat(libraryId: string, seatNumber: number | string, studentId?: string): Promise<void> {
    if (!libraryId || !seatNumber) return;

    const seatNumStr = String(seatNumber);
    const seatDocId = `seat_${libraryId}_${seatNumStr}`;
    const seatRef = doc(db, 'seats', seatDocId);

    await updateDoc(seatRef, {
      status: 'available',
      isOccupied: false,
      assignedStudentId: null,
      assignedStudentUid: null,
      assignedStudentName: null,
      updatedAt: serverTimestamp()
    }).catch(async () => {
      // If doc doesn't exist, ignore or set
    });

    if (studentId) {
      const studentRef = doc(db, 'students', studentId);
      await updateDoc(studentRef, {
        seatNumber: null,
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }
  },

  /**
   * ATTENDANCE MANAGEMENT
   */
  async getAttendanceLogs(libraryId: string, dateString?: string): Promise<AttendanceLog[]> {
    if (!libraryId) return [];

    const targetDate = dateString || new Date().toISOString().split('T')[0];

    const q = query(
      collection(db, 'attendance_logs'),
      where('libraryId', '==', libraryId),
      where('dateString', '==', targetDate)
    );

    const snap = await getDocs(q);
    const logs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceLog));
    return logs.sort((a, b) => {
      const tA = a.loginTime?.toDate ? a.loginTime.toDate().getTime() : 0;
      const tB = b.loginTime?.toDate ? b.loginTime.toDate().getTime() : 0;
      return tB - tA;
    });
  },

  async markAttendanceOnBehalf(
    libraryId: string, 
    studentId: string, 
    studentName: string, 
    action: 'check_in' | 'check_out'
  ): Promise<void> {
    if (!libraryId || !studentId) throw new Error("Missing parameters");

    const todayStr = new Date().toISOString().split('T')[0];

    // Check existing active log
    const q = query(
      collection(db, 'attendance_logs'),
      where('libraryId', '==', libraryId),
      where('studentId', '==', studentId),
      where('dateString', '==', todayStr),
      where('status', '==', 'active')
    );

    const snap = await getDocs(q);

    if (action === 'check_in') {
      if (!snap.empty) {
        throw new Error(`${studentName} is already checked in.`);
      }

      await addDoc(collection(db, 'attendance_logs'), {
        libraryId,
        studentId,
        studentName,
        dateString: todayStr,
        loginTime: serverTimestamp(),
        logoutTime: null,
        status: 'active',
        createdAt: serverTimestamp()
      });
    } else {
      if (snap.empty) {
        throw new Error(`No active check-in session found for ${studentName} today.`);
      }

      const activeDoc = snap.docs[0];
      const data = activeDoc.data();
      const loginTime = data.loginTime?.toDate ? data.loginTime.toDate() : new Date();
      const logoutTime = new Date();
      const durationMinutes = Math.max(1, Math.round((logoutTime.getTime() - loginTime.getTime()) / (1000 * 60)));

      await updateDoc(doc(db, 'attendance_logs', activeDoc.id), {
        logoutTime: serverTimestamp(),
        status: 'completed',
        durationMinutes,
        updatedAt: serverTimestamp()
      });
    }
  },

  /**
   * FEES & BILLS MANAGEMENT
   */
  async getBills(libraryId: string, statusFilter: string = 'all'): Promise<Bill[]> {
    if (!libraryId) return [];

    let q = query(
      collection(db, 'bills'),
      where('libraryId', '==', libraryId)
    );

    const snap = await getDocs(q);
    let bills = snap.docs.map(d => ({ id: d.id, ...d.data() } as Bill));

    if (statusFilter && statusFilter !== 'all') {
      bills = bills.filter(b => b.status === statusFilter);
    }

    return bills.sort((a, b) => {
      const tA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
      const tB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
      return tB - tA;
    });
  },

  async getBillDetails(libraryId: string, billId: string): Promise<Bill | null> {
    if (!libraryId || !billId) return null;
    const docSnap = await getDoc(doc(db, 'bills', billId));
    if (!docSnap.exists()) return null;
    const data = docSnap.data();
    if (data.libraryId !== libraryId) {
      throw new Error("Unauthorized access to bill record");
    }
    return { id: docSnap.id, ...data } as Bill;
  },

  async createManualBill(
    libraryId: string, 
    studentUid: string, 
    studentName: string, 
    amount: number, 
    dueDate?: string, 
    billingMonth?: string
  ): Promise<string> {
    if (!libraryId || !studentUid || !amount) {
      throw new Error("Student, library, and amount are required to generate bill");
    }

    const billNumber = `BILL-${Date.now().toString().slice(-6)}`;

    const newBill: any = {
      libraryId,
      studentUid,
      studentId: studentUid,
      studentName: studentName || 'Student',
      billNumber,
      amount: Number(amount),
      status: 'pending',
      billingMonth: billingMonth || new Date().toLocaleString('default', { month: 'long', year: 'numeric' }),
      dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, 'bills'), newBill);
    return docRef.id;
  },

  async verifyPayment(
    libraryId: string, 
    billId: string, 
    verifiedByUid: string, 
    paymentMethod: string = 'cash'
  ): Promise<void> {
    const bill = await this.getBillDetails(libraryId, billId);
    if (!bill) throw new Error("Bill not found");

    if (bill.status === 'paid') {
      throw new Error("This bill has already been verified and paid.");
    }

    // 1. Update bill status
    await updateDoc(doc(db, 'bills', billId), {
      status: 'paid',
      paidAt: serverTimestamp(),
      verifiedBy: verifiedByUid,
      paymentMethod,
      updatedAt: serverTimestamp()
    });

    // 2. Add payment record
    await addDoc(collection(db, 'student_payments'), {
      libraryId,
      billId,
      studentUid: bill.studentUid || bill.studentId,
      studentName: bill.studentName || 'Student',
      amount: bill.amount,
      method: paymentMethod,
      status: 'paid',
      paidAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      verifiedBy: verifiedByUid
    });
  },

  async rejectPayment(libraryId: string, billId: string, reason: string): Promise<void> {
    const bill = await this.getBillDetails(libraryId, billId);
    if (!bill) throw new Error("Bill not found");

    await updateDoc(doc(db, 'bills', billId), {
      status: 'rejected',
      rejectionReason: reason || 'Payment details could not be verified.',
      updatedAt: serverTimestamp()
    });
  },

  /**
   * INQUIRIES & LEADS MANAGEMENT
   */
  async getInquiries(libraryId: string, filterStatus: string = 'all'): Promise<Inquiry[]> {
    if (!libraryId) return [];

    const q = query(
      collection(db, 'inquiries'),
      where('libraryId', '==', libraryId)
    );

    const snap = await getDocs(q);
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() } as Inquiry));

    if (filterStatus && filterStatus !== 'all') {
      list = list.filter(i => i.status === filterStatus);
    }

    return list.sort((a, b) => {
      const tA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
      const tB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
      return tB - tA;
    });
  },

  async addInquiry(
    libraryId: string, 
    data: { name: string; phone: string; email?: string; notes?: string; source?: string }
  ): Promise<string> {
    if (!libraryId || !data.name || !data.phone) {
      throw new Error("Name and Phone are required for inquiry");
    }

    const newInquiry: any = {
      libraryId,
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: (data.email || '').trim().toLowerCase(),
      source: data.source || 'Walk-in Mobile',
      notes: data.notes || '',
      status: 'pending',
      createdAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, 'inquiries'), newInquiry);
    return docRef.id;
  },

  async updateInquiryStatus(
    libraryId: string, 
    inquiryId: string, 
    status: 'pending' | 'converted' | 'rejected' | 'closed',
    notes?: string
  ): Promise<void> {
    if (!libraryId || !inquiryId) return;

    await updateDoc(doc(db, 'inquiries', inquiryId), {
      status,
      ...(notes ? { notes } : {}),
      updatedAt: serverTimestamp()
    });
  },

  /**
   * NOTIFICATIONS FOR STAFF / ADMIN
   */
  async getNotifications(libraryId: string, userUid: string): Promise<AppNotification[]> {
    if (!libraryId) return [];

    const q = query(
      collection(db, 'notifications'),
      where('libraryId', '==', libraryId)
    );

    const snap = await getDocs(q);
    const notifs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AppNotification));

    return notifs.sort((a, b) => {
      const tA = a.created_at?.toDate ? a.created_at.toDate().getTime() : (a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0);
      const tB = b.created_at?.toDate ? b.created_at.toDate().getTime() : (b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0);
      return tB - tA;
    });
  },

  async getLibraryNotifications(libraryId: string, userUid?: string): Promise<AppNotification[]> {
    return this.getNotifications(libraryId, userUid || '');
  },

  async sendBroadcastNotification(libraryId: string, title: string, message: string, type: string = 'general'): Promise<void> {
    if (!libraryId || !title || !message) throw new Error("Library ID, title, and message are required");
    await addDoc(collection(db, 'notifications'), {
      libraryId,
      user_uid: 'all',
      title: title.trim(),
      message: message.trim(),
      type,
      read: false,
      createdAt: serverTimestamp(),
      created_at: serverTimestamp()
    });
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    if (!notificationId) return;
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true
    }).catch(err => console.warn("Error marking notification read:", err));
  },

  /**
   * LIBRARY SETTINGS & PROFILE
   */
  async getLibraryDetails(libraryId: string): Promise<Library | null> {
    if (!libraryId) return null;
    const libSnap = await getDoc(doc(db, 'libraries', libraryId));
    if (!libSnap.exists()) return null;
    return { id: libSnap.id, ...libSnap.data() } as Library;
  },

  async updateLibraryProfile(libraryId: string, updateData: Partial<Library>): Promise<void> {
    return this.updateLibrarySettings(libraryId, updateData);
  },

  async updateLibrarySettings(libraryId: string, updateData: Partial<Library>): Promise<void> {
    if (!libraryId) throw new Error("Library ID is required");

    // Clean sensitive secret fields from client payload to maintain strict security
    const safePayload: Record<string, any> = { ...updateData };
    delete safePayload.razorpayKeySecret;
    delete safePayload.razorpayWebhookSecret;

    await updateDoc(doc(db, 'libraries', libraryId), {
      ...safePayload,
      updatedAt: serverTimestamp()
    });
  }
};
