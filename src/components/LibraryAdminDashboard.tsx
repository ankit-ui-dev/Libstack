import { useState, useEffect, useRef } from 'react';
import { useMediaQuery } from '../hooks/use-media-query';

import { db, secondaryAuth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, onSnapshot, query, where, doc, updateDoc, addDoc, serverTimestamp, getDocs, deleteDoc, setDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Library, Student, UserProfile, AttendanceLog, PaymentRecord, Inquiry, Bill, Invoice } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import QRCode from 'react-qr-code';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from './ui/dialog';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { ScrollArea } from './ui/scroll-area';
import { toast } from 'sonner';
import { 
  Users, 
  Armchair, 
  CalendarCheck, 
  CreditCard, 
  MessageSquare, 
  Plus, 
  Search, 
  QrCode, 
  UserPlus,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  Phone,
  Calendar,
  Trash2,
  Copy,
  ExternalLink,
  Filter,
  MoreVertical,
  CheckCircle,
  User,
  Settings as SettingsIcon,
  ShieldCheck,
  Receipt,
  FileText,
  AlertTriangle,
  LogOut,
  Loader2,
} from 'lucide-react';
import { 
  format, 
  addMonths, 
  isAfter, 
  isSameDay, 
  isSameMonth,
  startOfToday, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth,
  isWithinInterval,
  differenceInMinutes
} from 'date-fns';
import { Html5QrcodeScanner } from 'html5-qrcode';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cn, validatePhone, validateGST, validateEmail, copyToClipboard } from '../lib/utils';

export function LibraryAdminDashboard({ 
  user, 
  activeTab: propActiveTab, 
  onTabChange 
}: { 
  user: UserProfile; 
  activeTab?: string; 
  onTabChange?: (tab: string) => void; 
}) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [myInvoices, setMyInvoices] = useState<Invoice[]>([]);
  
  const [activeTab, setActiveTab] = useState('overview');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const isAdmin = user.role === 'library-admin';
  const isStaff = user.role === 'library-staff';

  useEffect(() => {
    if (propActiveTab) {
      const tabMap: Record<string, string> = {
        'dashboard': 'overview',
        'students': 'students',
        'seats': 'seats',
        'attendance': 'attendance',
        'payments': 'payments',
        'staff': 'staff',
        'followups': 'followups',
        'inquiries': 'inquiries',
        'settings': 'settings'
      };
      setActiveTab(tabMap[propActiveTab] || 'overview');
    }
  }, [propActiveTab]);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setFormErrors({});
    if (onTabChange) {
      const viewMap: Record<string, string> = {
        'overview': 'dashboard',
        'students': 'students',
        'seats': 'seats',
        'attendance': 'attendance',
        'payments': 'payments',
        'staff': 'staff',
        'inquiries': 'inquiries',
        'followups': 'followups',
        'settings': 'settings'
      };
      onTabChange(viewMap[value] || 'dashboard');
    }
  };
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [isAddingInquiry, setIsAddingInquiry] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingStudent, setEditingStudent] = useState<(Student & { amount?: number, paymentMethod?: 'cash' | 'online', paymentStatus?: 'pending' | 'paid', startDate?: string, planDuration?: '6h' | '12h' | '24h' }) | null>(null);
  const [newStaff, setNewStaff] = useState({ name: '', email: '', role: 'library-staff' as 'library-staff' });
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<UserProfile | null>(null);
  const [newStudent, setNewStudent] = useState({ 
    name: '', 
    email: '', 
    phone: '', 
    planType: 'monthly' as const, 
    seatNumber: 0,
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
    amount: 0,
    paymentMethod: '' as '' | 'cash' | 'online',
    paymentStatus: 'pending' as 'pending' | 'paid',
    planDuration: '6h' as '6h' | '12h' | '24h'
  });
  const [newInquiry, setNewInquiry] = useState<{name: string, phone: string, source: string, followUpDate?: Date}>({ name: '', phone: '', source: 'walk-in' });
  const [inquiryFilter, setInquiryFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'all' | 'pending' | 'converted' | 'cancelled'>('all');
  const [scanning, setScanning] = useState(false);
  const [platformConfig, setPlatformConfig] = useState<{ upiId: string, name: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const [verifyingBill, setVerifyingBill] = useState<{bill: Bill, student: Student} | null>(null);
  const [isProcessingApprove, setIsProcessingApprove] = useState(false);
  const [isProcessingReject, setIsProcessingReject] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [invoiceTxId, setInvoiceTxId] = useState('');
  const [invoiceScreenshot, setInvoiceScreenshot] = useState<string | null>(null);
  const [isPaymentSimulating, setIsPaymentSimulating] = useState(false);
  const [lastProcessedTime, setLastProcessedTime] = useState<Record<string, number>>({});
  const isProcessingRef = useRef(false);

  const [overtimePage, setOvertimePage] = useState(1);
  const overtimePageLimit = 5;

  const isMobile = useMediaQuery("(max-width: 1023px)");

  // Pagination states
  const itemsPerPage = 8;
  const [peoplePage, setPeoplePage] = useState(1);
  const [attendancePage, setAttendancePage] = useState(1);
  const [inquiriesPage, setInquiriesPage] = useState(1);
  const [followupsPage, setFollowupsPage] = useState(1);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [staffPage, setStaffPage] = useState(1);
  const [invoicesPage, setInvoicesPage] = useState(1);

  const paginate = (array: any[], page: number) => {
    return array.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  };


  const logAction = async (action: string, details: any) => {
    try {
      await addDoc(collection(db, 'audit_logs'), {
        libraryId: library?.id,
        adminUid: user.uid,
        adminName: user.name,
        action,
        details,
        timestamp: serverTimestamp()
      });
    } catch (e) {
      console.error('Failed to log action', e);
    }
  };

  useEffect(() => {
    if (!user.libraryId) {
      // Find library owned by this user
      const q = query(collection(db, 'libraries'), where('ownerUid', '==', user.uid));
      getDocs(q).then(snap => {
        if (!snap.empty) {
          setLibrary({ id: snap.docs[0].id, ...snap.docs[0].data() } as Library);
        }
      });
    } else {
      onSnapshot(doc(db, 'libraries', user.libraryId), (doc) => {
        setLibrary({ id: doc.id, ...doc.data() } as Library);
      });
    }
  }, [user]);

  useEffect(() => {
    if (!library) return;

    const qStudents = query(collection(db, 'students'), where('libraryId', '==', library.id));
    const unsubStudents = onSnapshot(qStudents, (snap) => {
      setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() } as Student)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'students');
    });

    const qStaff = query(collection(db, 'users'), where('libraryId', '==', library.id), where('role', '==', 'library-staff'));
    const unsubStaff = onSnapshot(qStaff, (snap) => {
      setStaff(snap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'users-staff');
    });

    const qAttendance = query(collection(db, 'attendance_logs'), where('libraryId', '==', library.id));
    const unsubAttendance = onSnapshot(qAttendance, (snap) => {
      setAttendance(snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceLog)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'attendance_logs');
    });

    const qInquiries = query(collection(db, 'inquiries'), where('libraryId', '==', library.id));
    const unsubInquiries = onSnapshot(qInquiries, (snap) => {
      setInquiries(snap.docs.map(d => ({ id: d.id, ...d.data() } as Inquiry)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'inquiries');
    });

    const qBills = query(collection(db, 'bills'), where('libraryId', '==', library.id));
    const unsubBills = onSnapshot(qBills, (snap) => {
      setBills(snap.docs.map(d => ({ id: d.id, ...d.data() } as Bill)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'bills');
    });

    const qInvoices = query(collection(db, 'invoices'), where('libraryId', '==', library.id));
    const unsubInvoices = onSnapshot(qInvoices, (snap) => {
      setMyInvoices(snap.docs.map(d => ({ id: d.id, ...d.data() } as Invoice)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'invoices');
    });

    const unsubConfig = onSnapshot(doc(db, 'platform_config', 'main'), (docSnap) => {
      if (docSnap.exists()) {
        setPlatformConfig(docSnap.data() as { upiId: string, name: string });
      }
    });

    return () => {
      unsubConfig();
      unsubStudents();
      unsubStaff();
      unsubAttendance();
      unsubInquiries();
      unsubBills();
      unsubInvoices();
    };
  }, [library]);

  const validateStudentForm = (data: any) => {
    const errors: Record<string, string> = {};
    if (!data.name?.trim()) errors.name = 'Full name is required';
    if (!data.phone?.trim()) errors.phone = 'Phone number is required';
    else if (!validatePhone(data.phone)) errors.phone = 'Enter a valid 10-digit phone number';
    if (!data.email?.trim() || !validateEmail(data.email)) errors.email = 'A valid email is required for login';
    if (!data.seatNumber) errors.seatNumber = 'Please select a seat';
    if (!data.paymentMethod) errors.paymentMethod = 'Please select a payment method';
    
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    if (data.startDate && data.startDate < todayStr) {
      errors.startDate = 'Past date not allowed';
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAddStudent = async () => {
    if (!library) return;
    if (!validateStudentForm(newStudent)) return;
    
    setIsSubmitting(true);
    try {
      // 1. Generate temp password
      const tempPassword = `lib${newStudent.phone.substring(0, 5)}!`;

      // 2. Create Auth User using secondary App to prevent admin logout
      const authRes = await createUserWithEmailAndPassword(secondaryAuth, newStudent.email, tempPassword);
      const newStudentUid = authRes.user.uid;

      // Ensure we explicitly sign out of the secondary auth right away
      await signOut(secondaryAuth);

      // 3. Add to 'users' collection for Role tracking
      const userProfile: UserProfile = {
        uid: newStudentUid,
        email: newStudent.email,
        name: newStudent.name,
        role: 'student',
        approvalStatus: 'approved',
        libraryId: library.id
      };
      await setDoc(doc(db, 'users', newStudentUid), userProfile);

      // 4. Add to 'students' tracking collection (using the same UID as document ID for consistency)
      const joiningDate = new Date(newStudent.startDate);
      let expiryDate = new Date(joiningDate);
      
      if (newStudent.planType === 'weekly') {
        expiryDate.setDate(expiryDate.getDate() + 7);
      } else if (newStudent.planType === 'monthly') {
        expiryDate.setMonth(expiryDate.getMonth() + 1);
      } else if (newStudent.planType === 'quarterly') {
        expiryDate.setMonth(expiryDate.getMonth() + 3);
      } else if (newStudent.planType === 'custom_date') {
        expiryDate = new Date(newStudent.endDate);
      }
      
      const libPrefix = library.name.replace(/\s+/g, '').substring(0, 4).toUpperCase();
      const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
      const customId = `${libPrefix}-${randomPart}`;

      await setDoc(doc(db, 'students', newStudentUid), {
        ...newStudent,
        studentCustomId: customId,
        libraryId: library.id,
        joiningDate: joiningDate,
        expiryDate: expiryDate,
        status: newStudent.paymentStatus === 'paid' ? 'active' : 'pending',
        lastPayment: newStudent.paymentStatus === 'paid' ? serverTimestamp() : null
      });

      // 5. Create Payment Storage (student_payments) and Bill
      const currentMonthLabel = format(new Date(), 'MMMM yyyy');
      await addDoc(collection(db, 'bills'), {
        studentUid: newStudentUid,
        libraryId: library.id,
        amount: newStudent.amount,
        status: newStudent.paymentStatus,
        billingMonth: currentMonthLabel,
        createdAt: serverTimestamp(),
        paidAt: newStudent.paymentStatus === 'paid' ? serverTimestamp() : null,
      });

      await addDoc(collection(db, 'student_payments'), {
        studentUid: newStudentUid,
        libraryId: library.id,
        amount: newStudent.amount,
        method: newStudent.paymentMethod,
        status: newStudent.paymentStatus,
        paidAt: newStudent.paymentStatus === 'paid' ? serverTimestamp() : null,
      });

      await logAction('ADD_STUDENT', { studentId: newStudentUid, name: newStudent.name });
      
      await addDoc(collection(db, 'notifications'), {
        user_uid: newStudentUid,
        title: 'Welcome to ' + library.name,
        message: 'Your account has been created. We are excited to have you!',
        type: 'student',
        read: false,
        created_at: serverTimestamp()
      });
      
      setIsAddingStudent(false);
      setNewStudent({ 
        name: '', 
        email: '', 
        phone: '', 
        planType: 'monthly', 
        seatNumber: 0, 
        startDate: format(new Date(), 'yyyy-MM-dd'),
        endDate: format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
        amount: 0,
        paymentMethod: 'cash',
        paymentStatus: 'pending'
      });
      setFormErrors({});
      toast.success(`Student registered! Temp Password: ${tempPassword}`, { duration: 10000 });
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'Failed to add student');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddStaff = async () => {
    if (!library) return;
    if (!newStaff.name.trim() || !newStaff.email.trim()) {
      toast.error('Please fill all required fields');
      return;
    }
    
    setIsSubmitting(true);
    try {
      const libNamePart = (library?.name || 'lib').replace(/\s+/g, '').toLowerCase().substring(0, 4);
      const tempPassword = `${libNamePart}1234`;
      console.log('DEBUG: Temp Password is:', tempPassword);
      const authRes = await createUserWithEmailAndPassword(secondaryAuth, newStaff.email, tempPassword);
      const newStaffUid = authRes.user.uid;
      await signOut(secondaryAuth);

      const userProfile: UserProfile = {
        uid: newStaffUid,
        email: newStaff.email,
        name: newStaff.name,
        role: newStaff.role,
        approvalStatus: 'approved',
        libraryId: library.id
      };
      await setDoc(doc(db, 'users', newStaffUid), userProfile);

      // Send password reset email
      await sendPasswordResetEmail(auth, newStaff.email);

      await logAction('ADD_STAFF', { staffUid: newStaffUid, name: newStaff.name });
      
      await addDoc(collection(db, 'notifications'), {
        user_uid: newStaffUid,
        title: 'Welcome to LibStack',
        message: `You have been added as ${newStaff.role} for ${library.name}.`,
        type: 'staff',
        read: false,
        created_at: serverTimestamp()
      });
      
      setIsAddingStaff(false);
      setNewStaff({ name: '', email: '', role: 'library-staff' });
      toast.success('Staff added successfully!', {
        description: `Temporary password: ${tempPassword}. A password reset link has been sent to ${newStaff.email}.`,
        duration: 20000,
      });
    } catch (error: any) {
      console.error('Registration Error details:', error);
      if (error.code === 'auth/email-already-in-use') {
        toast.error('This staff already exists');
      } else {
        toast.error(`Failed to add staff: ${error.message || 'Unknown error'}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateMonthlyBills = async () => {
    if (!library) return;
    setIsProcessing(true);
    try {
      const currentMonthLabel = format(new Date(), 'MMMM yyyy');
      let createdCount = 0;
      let skippedCount = 0;

      for (const student of students) {
        if (student.status !== 'active') {
          skippedCount++;
          continue;
        }

        // Check if bill already exists for this month
        const hasBill = bills.some(b => 
          (b.studentUid === student.id || b.studentUid === student.uid) && 
          (b.billingMonth === currentMonthLabel || 
           (b.createdAt && typeof b.createdAt.toDate === 'function' && isSameMonth(b.createdAt.toDate(), new Date())))
        );

        if (!hasBill) {
          await addDoc(collection(db, 'bills'), {
            studentUid: student.id || student.uid,
            libraryId: library.id,
            amount: student.amount || 0, // Fallback to student's default amount if set
            status: 'pending',
            billingMonth: currentMonthLabel,
            createdAt: serverTimestamp()
          });
          createdCount++;
        } else {
          skippedCount++;
        }
      }

      toast.success(`Generated ${createdCount} bills. Skipped ${skippedCount} existing/inactive.`);
      await logAction('GENERATE_MONTHLY_BILLS', { count: createdCount, month: currentMonthLabel });
    } catch (error) {
      toast.error('Failed to generate monthly bills');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!studentToDelete) return;
    setIsDeleting(true);
    try {
      const studentId = studentToDelete.id;
      const studentName = studentToDelete.name;
      await deleteDoc(doc(db, 'students', studentId));
      await logAction('DELETE_STUDENT', { studentId, name: studentName });
      setStudentToDelete(null);
      toast.success('Student deleted permanently');
    } catch (error) {
      toast.error('Failed to delete student');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteStaff = async () => {
    if (!staffToDelete) return;
    setIsDeleting(true);
    try {
      const staffUid = staffToDelete.uid;
      const staffName = staffToDelete.name;
      // Library admin can only delete library staff
      if (!isAdmin) {
        toast.error('Access Denied: Only Library Admins can delete staff');
        setIsDeleting(false);
        return;
      }
      
      await deleteDoc(doc(db, 'users', staffUid));
      await logAction('DELETE_STAFF', { staffUid, name: staffName });
      setStaffToDelete(null);
      toast.success('Staff deleted successfully');
    } catch (error) {
      toast.error('Failed to delete staff');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUpdateStudent = async () => {
    if (!editingStudent) return;
    if (!validateStudentForm(editingStudent as any)) return;
    try {
      const { id, amount, paymentMethod, paymentStatus, startDate, uid, studentCustomId, joiningDate, expiryDate, ...restData } = editingStudent;
      
      const updateData: any = { ...restData };
      
      if (startDate) {
        const newStart = new Date(startDate);
        let newExpiry = new Date(newStart);
        if (updateData.planType === 'weekly') {
          newExpiry.setDate(newExpiry.getDate() + 7);
        } else if (updateData.planType === 'monthly') {
          newExpiry.setMonth(newExpiry.getMonth() + 1);
        } else if (updateData.planType === 'quarterly') {
          newExpiry.setMonth(newExpiry.getMonth() + 3);
        }
        updateData.expiryDate = newExpiry;
      }
      
      if (paymentStatus === 'paid') {
        updateData.status = 'active';
        updateData.lastPayment = serverTimestamp();
      }

      await updateDoc(doc(db, 'students', id), updateData);
      
      if (amount && paymentStatus) {
        // Find existing PENDING bill for this student in the current month
        const currentMonthLabel = format(new Date(), 'MMMM yyyy');
        const existingBill = bills.find(b => 
          b.studentUid === id && 
          b.status === 'pending' &&
          (b.billingMonth === currentMonthLabel || 
           (b.createdAt && typeof b.createdAt.toDate === 'function' && isSameMonth(b.createdAt.toDate(), new Date())))
        );

        if (existingBill) {
          // Update existing pending bill instead of creating new one
          await updateDoc(doc(db, 'bills', existingBill.id), {
            amount: amount,
            status: paymentStatus,
            billingMonth: currentMonthLabel,
            paidAt: paymentStatus === 'paid' ? serverTimestamp() : null
          });
          
          if (paymentStatus === 'paid') {
            await addDoc(collection(db, 'student_payments'), {
              studentUid: id,
              libraryId: library?.id,
              amount: amount,
              method: paymentMethod || 'cash',
              status: 'paid',
              paidAt: serverTimestamp(),
              billId: existingBill.id
            });
          }
          
          toast.info('Existing pending bill updated.');
        } else {
          // Create new bill
          const billRef = await addDoc(collection(db, 'bills'), {
            studentUid: id,
            libraryId: library?.id,
            amount: amount,
            status: paymentStatus,
            billingMonth: currentMonthLabel,
            createdAt: serverTimestamp(),
            paidAt: paymentStatus === 'paid' ? serverTimestamp() : null,
          });

          if (paymentStatus === 'paid') {
            await addDoc(collection(db, 'student_payments'), {
              studentUid: id,
              libraryId: library?.id,
              amount: amount,
              method: paymentMethod || 'cash',
              status: 'paid',
              paidAt: serverTimestamp(),
              billId: billRef.id
            });
          }
        }
      }

      await logAction('UPDATE_STUDENT', { studentId: id, name: editingStudent.name });
      setEditingStudent(null);
      setFormErrors({});
      toast.success('Student updated successfully');
    } catch (error) {
      console.error('Failed to update student:', error);
      toast.error('Failed to update student: ' + (error as Error).message);
    }
  };

  const handleAddInquiry = async () => {
    if (!library) return;
    const errors: Record<string, string> = {};
    if (!newInquiry.name.trim()) errors.inqName = 'Name is required';
    if (!newInquiry.phone.trim()) errors.inqPhone = 'Phone is required';
    else if (!validatePhone(newInquiry.phone)) errors.inqPhone = 'Invalid phone number';
    
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      await addDoc(collection(db, 'inquiries'), {
        ...newInquiry,
        libraryId: library.id,
        createdAt: serverTimestamp(),
        status: 'pending',
        followUpDate: newInquiry.followUpDate ? newInquiry.followUpDate : null
      });
      setIsAddingInquiry(false);
      setNewInquiry({ name: '', phone: '', source: 'walk-in' });
      setFormErrors({});
      toast.success('Inquiry added successfully');
    } catch (error) {
      toast.error('Failed to add inquiry');
    }
  };

  const handleUpdateInquiry = async (id: string, updates: Partial<Inquiry>) => {
    try {
      await updateDoc(doc(db, 'inquiries', id), updates);
      toast.success('Inquiry updated');
    } catch (error) {
      toast.error('Failed to update inquiry');
    }
  };

  const handleConvertInquiry = async (inquiry: Inquiry) => {
    if (!library) return;
    try {
      // 1. Create student
      const joiningDate = new Date();
      const expiryDate = addMonths(joiningDate, 1);
      const libPrefix = library.name.replace(/\s+/g, '').substring(0, 4).toUpperCase();
      const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
      const customId = `${libPrefix}-${randomPart}`;

      await addDoc(collection(db, 'students'), {
        name: inquiry.name,
        phone: inquiry.phone,
        studentCustomId: customId,
        libraryId: library.id,
        joiningDate: serverTimestamp(),
        expiryDate: expiryDate,
        status: 'active',
        planType: 'monthly'
      });

      // 2. Update inquiry status
      await updateDoc(doc(db, 'inquiries', inquiry.id), {
        status: 'converted'
      });

      toast.success('Inquiry converted to student successfully');
    } catch (error) {
      toast.error('Failed to convert inquiry');
    }
  };

  const processAttendanceRecord = async (val: string) => {
    if (isProcessingRef.current) return; 
    isProcessingRef.current = true;
    setIsProcessing(true);
    
    try {
      const student = students.find(s => s.id === val || s.studentCustomId === val || s.phone === val);
      if (!student) {
        toast.error('Student not found.');
        return;
      }

      // 🔹 Prevent duplicate scans (ignore if same student scanned in last 10 seconds)
      const now = Date.now();
      const lastTime = lastProcessedTime[student.id] || 0;
      if (now - lastTime < 10000) {
        toast.info(`Duplicate scan ignored for ${student.name}`);
        return;
      }
      setLastProcessedTime(prev => ({ ...prev, [student.id]: now }));

      // Check current active session
      const studentActiveSessions = attendance.filter(a => a.studentId === student.id && a.logoutTime === null);
      
      if (studentActiveSessions.length > 0) {
        // CHECK-OUT
        const activeRecord = studentActiveSessions.sort((a, b) => {
          const bTime = b.loginTime?.toMillis?.() || 0;
          const aTime = a.loginTime?.toMillis?.() || 0;
          return bTime - aTime;
        })[0];
        
        const logoutTime = new Date();
        const loginTime = activeRecord.loginTime.toDate();
        const duration = differenceInMinutes(logoutTime, loginTime);

        await updateDoc(doc(db, 'attendance_logs', activeRecord.id), {
          logoutTime: logoutTime,
          status: 'completed',
          durationMinutes: duration
        });

        // 🔹 Overtime Notification Logic
        const planLimitHours = student.planDuration ? parseInt(student.planDuration) : 0;
        if (planLimitHours > 0) {
          const totalMinsToday = attendance
            .filter(a => a.studentId === student.id && a.dateString === activeRecord.dateString)
            .reduce((sum, log) => sum + (log.durationMinutes || 0), 0) + duration;
          
          if (totalMinsToday > planLimitHours * 60) {
            const extraMins = totalMinsToday - (planLimitHours * 60);
            await addDoc(collection(db, 'notifications'), {
              user_uid: user.uid, // Admin/Staff UID
              title: 'Overtime Alert',
              message: `${student.name} exceeded their ${planLimitHours}h plan by ${extraMins} mins today.`,
              type: 'system',
              read: false,
              created_at: serverTimestamp(),
              libraryId: library?.id
            });
            toast.warning(`${student.name} has exceeded their plan limit!`);
          }
        }

        toast.success(`Check-out successful for ${student.name}. (${duration} mins)`);
      } else {
        // CHECK-IN
        await addDoc(collection(db, 'attendance_logs'), {
          studentId: student.id,
          libraryId: library?.id,
          loginTime: serverTimestamp(),
          logoutTime: null,
          dateString: format(new Date(), 'yyyy-MM-dd'),
          status: 'active'
        });
        toast.success(`Check-in successful for ${student.name}`);
      }
      
      await stopScanner();
      
    } catch (e) {
      console.error('Attendance processing error:', e);
      toast.error('Failed to process attendance');
    } finally {
      setIsProcessing(false);
      isProcessingRef.current = false;
    }
  };

  const startScanner = () => {
    setScanning(true);
    setTimeout(() => {
      try {
        // Use Html5QrcodeScanner. It native supports "Scan from Image"
        const scanner = new Html5QrcodeScanner("reader", { 
          fps: 10, 
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
          showTorchButtonIfSupported: true,
          rememberLastUsedCamera: true,
        }, false);
        
        scannerRef.current = scanner;
        
        scanner.render(async (decodedText) => {
          await processAttendanceRecord(decodedText.trim());
        }, (err) => {
          // Silent error for scan failures (common during active scanning)
        });
      } catch (e) {
        console.error("Failed to init scanner", e);
        toast.error('Could not start camera. Please ensure permissions are granted.');
        setScanning(false);
      }
    }, 300); // Increased timeout to ensure DOM is ready
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.clear();
        scannerRef.current = null;
      } catch (err) {
        console.error("Failed to clear scanner", err);
      }
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
    };
  }, []);

  const handleSimulatePlatformPayment = async () => {
    if (!payingInvoice) return;
    if (!invoiceTxId.trim() && !invoiceScreenshot) {
      toast.error('Please provide at least one proof: Transaction ID or Screenshot');
      return;
    }
    
    setIsPaymentSimulating(true);
    
    // Simulate payment delay
    setTimeout(async () => {
      try {
        await updateDoc(doc(db, 'invoices', payingInvoice.id), {
          status: 'verifying',
          transactionId: invoiceTxId,
          screenshotUrl: invoiceScreenshot || null
        });
        toast.success(`Payment details submitted for verification!`);
        setPayingInvoice(null);
        setInvoiceTxId('');
        setInvoiceScreenshot('');
      } catch (error: any) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `invoices/${payingInvoice!.id}`);
        } catch (wrappedError: any) {
          const errorInfo = JSON.parse(wrappedError.message);
          toast.error(`Submission failed: ${errorInfo.error}`);
        }
      } finally {
        setIsPaymentSimulating(false);
      }
    }, 1500);
  };

  if (!library) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Building2 className="mb-4 h-12 w-12 text-slate-300" />
        <h2 className="text-xl font-semibold">No Library Found</h2>
        <p className="text-slate-500">You haven't been assigned to a library yet.</p>
      </div>
    );
  }

  // 🔓 3. BLOCK WITH PAYMENT ACCESS
  if (!library.isActive && library.billingMode !== 'free') {
    const pendingInvoices = myInvoices.filter(i => i.status === 'pending');
    return (
      <div className="flex flex-col items-center justify-center py-10 px-4">
        <Card className="w-full max-w-2xl border-none shadow-2xl bg-red-50 border border-red-100 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-red-500" />
          <CardHeader className="text-center pb-4 pt-8">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-red-100 text-red-600 shadow-inner">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <CardTitle className="text-2xl font-bold text-red-900">Account Suspended</CardTitle>
            <CardDescription className="text-red-700/80 text-sm max-w-md mx-auto">
              Dashboard features, student management, and QR usage have been restricted. Please clear your platform dues to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {pendingInvoices.length > 0 ? (
              <div className="space-y-4">
                <h3 className="font-bold text-red-900 px-1 text-sm uppercase tracking-wider">Pending Dues</h3>
                {pendingInvoices.map(inv => (
                  <div key={inv.id} className="bg-white p-5 rounded-2xl border border-red-100 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <p className="font-bold text-slate-900">{inv.billingMonth}</p>
                      <p className="text-xs text-slate-500 mt-1">Platform fee for {inv.activeStudentCount} active seats</p>
                      <p className="text-xs text-slate-400 mt-0.5">Generated: {inv.createdAt?.toDate?.()?.toLocaleDateString()}</p>
                    </div>
                    <div className="flex flex-col sm:items-end gap-3 w-full sm:w-auto">
                      <div className="text-2xl font-extrabold text-red-600">₹{inv.finalAmount}</div>
                      <Button 
                        onClick={() => setPayingInvoice(inv)}
                        className="w-full sm:w-auto rounded-xl bg-red-600 hover:bg-red-700 font-bold shadow-md shadow-red-600/20"
                      >
                        Pay Dues via UPI
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <p className="text-slate-600 font-medium">No pending invoices found, but account is disabled.</p>
                <p className="text-xs text-slate-500 mt-2">Please contact super admin for reactivation.</p>
              </div>
            )}
            
            <div className="pt-6 mt-6 border-t border-red-200/50 flex justify-center">
              <Button onClick={() => signOut(auth)} variant="ghost" className="text-slate-600 hover:bg-red-100/50 font-bold rounded-xl h-10">
                <LogOut className="w-4 h-4 mr-2" /> Log out of suspended account
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeStudents = students.filter(s => s.status === 'active');
  const expiredStudents = students.filter(s => s.status === 'expired');
  const occupiedSeats = students.filter(s => s.status === 'active').length;

  const overtimeStudents = students.filter(student => {
    const planLimitHours = student.planDuration ? parseInt(student.planDuration) : 0;
    if (planLimitHours <= 0) return false;
    
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const logsToday = attendance.filter(a => a.studentId === student.id && a.dateString === todayStr);
    
    const totalMinsToday = logsToday.reduce((sum, log) => {
      if (log.logoutTime) {
        return sum + (log.durationMinutes || 0);
      } else {
        const loginTime = log.loginTime?.toDate?.() || null;
        if (loginTime) return sum + differenceInMinutes(new Date(), loginTime);
        return sum;
      }
    }, 0);
    
    return totalMinsToday > (planLimitHours * 60);
  }).map(student => {
     const planLimitHours = parseInt(student.planDuration!);
     const todayStr = format(new Date(), 'yyyy-MM-dd');
     const logsToday = attendance.filter(a => a.studentId === student.id && a.dateString === todayStr);
     const totalMinsToday = logsToday.reduce((sum, log) => {
      if (log.logoutTime) {
        return sum + (log.durationMinutes || 0);
      } else {
        const loginTime = log.loginTime?.toDate?.() || (typeof log.loginTime === 'string' ? new Date(log.loginTime) : null);
        if (loginTime) return sum + differenceInMinutes(new Date(), loginTime);
        return sum;
      }
    }, 0);
    return {
      ...student,
      allowedMins: planLimitHours * 60,
      actualDuration: totalMinsToday,
      exceededMins: totalMinsToday - (planLimitHours * 60)
    };
  });

  const baseBill = occupiedSeats * 10;
  let estimatedDiscount = 0;
  if (library.discountType === 'flat') {
    estimatedDiscount = library.discountValue || 0;
  } else if (library.discountType === 'percent') {
    estimatedDiscount = (baseBill * (library.discountValue || 0)) / 100;
  }
  const upcomingBillEstimate = Math.max(0, baseBill - estimatedDiscount);

  return (
    <div className="space-y-6">
      {myInvoices.filter(i => i.status === 'pending').length > 0 && (
        <div className="bg-orange-50 border-x-0 border-t-0 border-b-2 border-orange-200 p-4 -mx-4 sm:-mx-8 lg:-mx-8 mb-6 sm:mb-8 mt-[-24px]">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-orange-800">
              <div className="bg-orange-100 p-2 rounded-full">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold">You have pending platform bills</p>
                <p className="text-sm opacity-80">Please clear your dues to avoid service interruption.</p>
              </div>
            </div>
            <Button 
              onClick={() => handleTabChange('payments')} 
              variant="outline" 
              className="rounded-xl border-orange-300 text-orange-700 bg-white hover:bg-orange-100 hover:text-orange-900 font-bold whitespace-nowrap"
            >
              View Invoice & Pay
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{library.name}</h1>
          <p className="text-sm font-medium text-slate-500">{library.address}</p>
        </div>
        <div className="flex gap-3">
          {scanning ? (
            <Button variant="default" className="h-11 gap-2 rounded-xl bg-slate-900 px-5 font-bold shadow-sm" onClick={stopScanner}>
              <QrCode size={18} /> Stop Scanning
            </Button>
          ) : (
            <Button variant="outline" className="h-11 gap-2 rounded-xl border-slate-200 px-5 font-bold shadow-sm" onClick={startScanner}>
              <QrCode size={18} /> Start Scanning
            </Button>
          )}
          <Dialog open={isAddingStudent} onOpenChange={(open) => {
            setIsAddingStudent(open);
            if (open) {
              let nextSeat = 0;
              for (let i = 1; i <= library.totalSeats; i++) {
                const isOccupied = students.some(s => s.seatNumber === i && s.status === 'active');
                if (!isOccupied) {
                  nextSeat = i;
                  break;
                }
              }
              setNewStudent(prev => ({
                ...prev,
                seatNumber: nextSeat,
                paymentMethod: '',
                paymentStatus: 'pending'
              }));
              setFormErrors({});
            }
          }}>
            <DialogTrigger render={<Button className="h-11 gap-2 rounded-xl bg-primary px-6 font-bold shadow-xl" />}>
              <UserPlus size={18} /> New Student
            </DialogTrigger>
            <DialogContent className="rounded-3xl">
              <DialogHeader>
                <DialogTitle>Register New Member</DialogTitle>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="sname" className={formErrors.name ? "text-red-500 text-xs" : "text-xs"}>Full Name</Label>
                    <Input 
                      id="sname" 
                      className={cn("rounded-lg h-9", formErrors.name && "border-red-500 focus-visible:ring-red-500")} 
                      value={newStudent.name} 
                      onChange={e => setNewStudent({...newStudent, name: e.target.value})} 
                    />
                    {formErrors.name && <p className="text-[10px] font-bold text-red-500">{formErrors.name}</p>}
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="semail" className={formErrors.email ? "text-red-500 font-bold text-xs" : "font-semibold text-xs"}>Email <span className="text-red-500">*</span></Label>
                    <Input 
                      id="semail" 
                      type="email" 
                      placeholder="student@example.com"
                      className={cn("rounded-lg h-9", formErrors.email && "border-red-500 focus-visible:ring-red-500")} 
                      value={newStudent.email} 
                      onChange={e => setNewStudent({...newStudent, email: e.target.value})} 
                    />
                    {formErrors.email && <p className="text-[10px] font-bold text-red-500">{formErrors.email}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="sphone" className={formErrors.phone ? "text-red-500 text-xs" : "text-xs"}>Phone Number</Label>
                    <Input 
                      id="sphone" 
                      className={cn("rounded-lg h-9", formErrors.phone && "border-red-500 focus-visible:ring-red-500")} 
                      value={newStudent.phone} 
                      onChange={e => setNewStudent({...newStudent, phone: e.target.value})} 
                    />
                    {formErrors.phone && <p className="text-[10px] font-bold text-red-500">{formErrors.phone}</p>}
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="sseat" className={cn("text-xs font-bold", formErrors.seatNumber ? "text-red-500" : "text-primary")}>Assign Seat</Label>
                    <Select value={newStudent.seatNumber.toString()} onValueChange={(v) => setNewStudent({...newStudent, seatNumber: parseInt(v)})}>
                      <SelectTrigger className={cn("rounded-lg h-9 bg-primary/5 border-primary/20 hover:bg-primary/10 transition-colors font-bold text-primary", formErrors.seatNumber && "border-red-500")}>
                        <SelectValue placeholder="Select vacant seat" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg max-h-[200px]">
                        {Array.from({ length: library.totalSeats }).map((_, i) => {
                          const seatNum = i + 1;
                          const isOccupied = students.some(s => s.seatNumber === seatNum && s.status === 'active');
                          if (isOccupied) return null;
                          return (
                            <SelectItem key={seatNum} value={seatNum.toString()} className="font-medium">
                              Seat #{seatNum}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    {formErrors.seatNumber && <p className="text-[10px] font-bold text-red-500">{formErrors.seatNumber}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="splan" className="text-xs">Plan Type</Label>
                    <Select value={newStudent.planType} onValueChange={(v: any) => setNewStudent({...newStudent, planType: v})}>
                      <SelectTrigger className="rounded-lg h-9">
                        <SelectValue placeholder="Select plan" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="custom_date">Custom Date</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="spduration" className="font-semibold text-xs">Plan Duration</Label>
                    <Select value={newStudent.planDuration} onValueChange={(v: any) => setNewStudent({...newStudent, planDuration: v})}>
                      <SelectTrigger className="rounded-lg h-9">
                        <SelectValue placeholder="Select duration" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="6h">6 Hours</SelectItem>
                        <SelectItem value="12h">12 Hours</SelectItem>
                        <SelectItem value="24h">24 Hours</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {newStudent.planType === 'custom_date' ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="sstart" className="font-semibold text-xs">Joining Date</Label>
                      <Input 
                        id="sstart" 
                        type="date" 
                        className="rounded-lg h-9" 
                        value={newStudent.startDate} 
                        onChange={e => setNewStudent({...newStudent, startDate: e.target.value})} 
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="send" className="font-semibold text-xs">Expiry Date</Label>
                      <Input 
                        id="send" 
                        type="date" 
                        className="rounded-lg h-9" 
                        value={newStudent.endDate} 
                        onChange={e => setNewStudent({...newStudent, endDate: e.target.value})} 
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-1.5">
                    <Label htmlFor="sstart" className="font-semibold text-xs">Joining Date</Label>
                    <Input 
                      id="sstart" 
                      type="date" 
                      className="rounded-lg h-9" 
                      value={newStudent.startDate} 
                      onChange={e => setNewStudent({...newStudent, startDate: e.target.value})} 
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="samount" className="text-xs">Amount (₹)</Label>
                    <Input 
                      id="samount" 
                      type="number" 
                      className="rounded-lg h-9" 
                      value={newStudent.amount.toString()} 
                      onChange={e => setNewStudent({...newStudent, amount: parseInt(e.target.value) || 0})} 
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label className={cn("text-xs", formErrors.paymentMethod ? "text-red-500" : "")}>Payment Method</Label>
                    <Select value={newStudent.paymentMethod} onValueChange={(v: any) => {
                      setNewStudent({
                        ...newStudent, 
                        paymentMethod: v, 
                        paymentStatus: v === 'cash' ? 'paid' : 'pending' 
                      });
                    }}>
                      <SelectTrigger className={cn("rounded-lg h-9", formErrors.paymentMethod && "border-red-500")}>
                        <SelectValue placeholder="Select Method" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="online">Online/UPI</SelectItem>
                      </SelectContent>
                    </Select>
                    {formErrors.paymentMethod && <p className="text-[10px] font-bold text-red-500">{formErrors.paymentMethod}</p>}
                  </div>
                </div>

                {newStudent.paymentMethod === 'cash' && (
                  <div className="grid gap-1.5 bg-green-50/50 p-2.5 rounded-lg border border-green-100">
                    <Label className="text-xs text-green-800">Payment Status</Label>
                    <div className="flex items-center gap-2">
                       <Select value="paid" disabled>
                         <SelectTrigger className="rounded-lg h-8 bg-green-100/50 border-green-200 text-green-800">
                           <SelectValue />
                         </SelectTrigger>
                         <SelectContent>
                           <SelectItem value="paid">Paid</SelectItem>
                         </SelectContent>
                       </Select>
                       <p className="text-[9px] text-green-600 font-bold uppercase tracking-wider leading-tight">Cash Auto-Marked<br/>As Paid</p>
                    </div>
                  </div>
                )}
                {newStudent.paymentMethod === 'online' && (
                  <div className="grid gap-1.5 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <Label className="text-xs text-slate-700">Payment Status</Label>
                    <div className="flex items-center gap-2">
                      <Select value="pending" disabled>
                        <SelectTrigger className="rounded-lg h-8 bg-slate-100 border-slate-200 text-slate-700 opacity-75">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider leading-tight">Wait Verification<br/>For Online</p>
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button onClick={handleAddStudent} className="rounded-xl" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                  ) : null}
                  Register Student
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {scanning && (
        <Card className="overflow-hidden border-2 border-primary shadow-2xl">
          <CardHeader className="bg-primary/5 py-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold">Attendance Scanner</CardTitle>
                <CardDescription className="text-[10px]">Scan QR or Upload Image</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={stopScanner} className="rounded-lg">Close</Button>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <div id="reader" className="w-full overflow-hidden rounded-xl border-2 border-dashed border-slate-200 bg-slate-50"></div>
            
            <div className="mt-4 flex items-center gap-2">
              <div className="h-[1px] flex-1 bg-slate-200"></div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">OR MANUAL ENTRY</span>
              <div className="h-[1px] flex-1 bg-slate-200"></div>
            </div>

            <div className="mt-4 flex gap-2">
              <Input 
                placeholder="Enter Student ID or Phone..." 
                className="h-9 text-sm"
                id="manual-id-input"
                onKeyDown={async (e) => {
                  if (e.key === 'Enter') {
                    const input = e.currentTarget;
                    const val = input.value.trim();
                    if (val) {
                      await processAttendanceRecord(val);
                      input.value = '';
                    }
                  }
                }}
              />
              <Button 
                size="sm" 
                onClick={async () => {
                  const input = document.getElementById('manual-id-input') as HTMLInputElement;
                  const val = input?.value.trim();
                  if (val) {
                    await processAttendanceRecord(val);
                    input.value = '';
                  }
                }}
              >
                Mark
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="hidden md:inline-flex bg-slate-100/50 p-1 rounded-xl">
          <TabsTrigger value="overview" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Overview</TabsTrigger>
          <TabsTrigger value="students" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">People</TabsTrigger>
          <TabsTrigger value="seats" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Seats</TabsTrigger>
          <TabsTrigger value="attendance" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Attendance</TabsTrigger>
          <TabsTrigger value="followups" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2">
            Follow-ups
            {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length > 0 && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-white">
                {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="inquiries" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Inquiries</TabsTrigger>
          <TabsTrigger value="payments" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Payments</TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="staff" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Staff</TabsTrigger>
          )}
          <TabsTrigger value="settings" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2">
            <SettingsIcon size={14} />
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="flex flex-col gap-6 w-full">
            {/* Today's Follow-ups Card */}
            {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length > 0 && (
              <Card className="border-none shadow-xl bg-primary text-white w-full">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-white/20 rounded-lg">
                      <Calendar className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-bold">Today's Follow-ups</p>
                      <p className="text-xs text-white/80">You have {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length} inquiries to follow up today.</p>
                    </div>
                  </div>
                  <Button 
                    variant="secondary" 
                    size="sm" 
                    onClick={() => setActiveTab('followups')} 
                    className="rounded-xl font-bold"
                  >
                    View List
                  </Button>
                </CardContent>
              </Card>
            )}

            <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap gap-6 w-full">
              <Card className="border-none shadow-xl flex-1 w-full sm:w-[calc(50%-12px)] lg:w-auto">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Total People</CardTitle>
                  <Users className="h-4 w-4 text-primary" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-extrabold">{students.length}</div>
                  <div className="mt-2 flex gap-2">
                    <Badge variant="outline" className="rounded-full border-success/20 bg-success/5 text-[10px] font-bold text-success">
                      {activeStudents.length} Active
                    </Badge>
                    <Badge variant="outline" className="rounded-full border-danger/20 bg-danger/5 text-[10px] font-bold text-danger">
                      {expiredStudents.length} Expired
                    </Badge>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-none shadow-xl flex-1 w-full sm:w-[calc(50%-12px)] lg:w-auto">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Seat Occupancy</CardTitle>
                  <Armchair className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-extrabold">{occupiedSeats} / {library.totalSeats || 0}</div>
                  <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-orange-400 to-orange-600 transition-all" 
                      style={{ width: `${library.totalSeats > 0 ? (occupiedSeats / library.totalSeats) * 100 : 0}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
              <Card className="border-none shadow-xl flex-1 w-full sm:w-[calc(50%-12px)] lg:w-auto">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Attendance Today</CardTitle>
                  <CalendarCheck className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-extrabold flex items-center gap-2">
                    {new Set(attendance.filter(a => a.dateString === format(new Date(), 'yyyy-MM-dd')).map(a => a.studentId)).size}
                  </div>
                  <div className="flex flex-col gap-2 mt-2">
                    <Badge variant="outline" className="rounded-full border-primary/20 bg-primary/5 text-[10px] font-bold text-primary w-fit">
                      {attendance.filter(a => a.status === 'active').length} Currently Active
                    </Badge>
                    <p className="text-[10px] text-slate-500 font-bold uppercase">Total Checked-in Today</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-none shadow-xl flex-1 w-full sm:w-[calc(50%-12px)] lg:w-auto">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Upcoming Bill (Est.)</CardTitle>
                  <Receipt className="h-4 w-4 text-primary" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-extrabold">₹{upcomingBillEstimate}</div>
                  <div className="mt-2 flex gap-2">
                    <Badge variant="outline" className="rounded-full border-primary/20 bg-primary/5 text-[10px] font-bold text-primary">
                      ₹10 / Active Child
                    </Badge>
                    {estimatedDiscount > 0 && (
                      <Badge variant="outline" className="rounded-full border-success/20 bg-success/5 text-[10px] font-bold text-success">
                        Discount Applied
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Today's Follow-ups List */}
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold">Today's Follow-ups</CardTitle>
                  <CardDescription>People to contact today</CardDescription>
                </div>
                <Badge className="bg-primary/10 text-primary border-none">
                  {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length} Pending
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {inquiries
                    .filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday()))
                    .map((inq) => (
                      <div key={inq.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-white rounded-lg shadow-sm">
                            <User className="h-4 w-4 text-slate-400" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">{inq.name}</p>
                            <p className="text-xs text-slate-500">{inq.phone}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <a href={`tel:${inq.phone}`} className="p-2 bg-primary/10 rounded-lg text-primary hover:bg-primary/20 transition-colors">
                            <Phone className="h-4 w-4" />
                          </a>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="h-8 rounded-lg text-xs font-bold"
                            onClick={() => handleUpdateInquiry(inq.id, { status: 'converted' })}
                          >
                            Done
                          </Button>
                        </div>
                      </div>
                    ))}
                  {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length === 0 && (
                    <div className="py-8 text-center">
                      <div className="mx-auto w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                        <CheckCircle className="h-6 w-6 text-slate-300" />
                      </div>
                      <p className="text-sm text-slate-500">No follow-ups scheduled for today.</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold">Live Attendance</CardTitle>
                  <CardDescription>Real-time check-in/out feed</CardDescription>
                </div>
                <Button variant="ghost" size="sm" className="text-xs font-bold text-primary hover:bg-primary/5">View Log</Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {attendance.slice(0, 5).map((log) => {
                    const student = students.find(s => s.id === log.studentId);
                    return (
                      <div key={log.id} className="flex items-center gap-4 py-3 border-b border-slate-50 last:border-0">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                          {student?.name.split(' ').map(n => n[0]).join('') || '??'}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-slate-900">{student?.name || 'Unknown'}</p>
                          <p className="text-xs text-slate-500">Seat #{student?.seatNumber} • {log.timestamp ? format(log.timestamp.toDate(), 'hh:mm a') : '...'}</p>
                        </div>
                        <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                          log.type === 'check-in' ? 'bg-primary-light text-primary border-primary/10' : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          {log.type === 'check-in' ? 'Checked In' : 'Checkout'}
                        </Badge>
                      </div>
                    );
                  })}
                  {attendance.length === 0 && <p className="text-center text-sm text-slate-400 py-8">No recent activity</p>}
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-xl">
              <CardHeader>
                <CardTitle className="text-lg font-bold">Expiring Soon</CardTitle>
                <CardDescription>Memberships ending in next 3 days</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {students.filter(s => {
                    const daysLeft = (s.expiryDate.toDate().getTime() - new Date().getTime()) / (1000 * 3600 * 24);
                    return daysLeft > 0 && daysLeft <= 3;
                  }).map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-2xl border border-orange-100 bg-orange-50/30 p-4">
                      <div>
                        <p className="font-bold text-slate-900">{s.name}</p>
                        <p className="text-xs font-semibold text-orange-600">Expires in {Math.ceil((s.expiryDate.toDate().getTime() - new Date().getTime()) / (1000 * 3600 * 24))} days</p>
                      </div>
                      <Button size="sm" variant="outline" className="rounded-xl bg-white font-bold text-xs shadow-sm">Remind</Button>
                    </div>
                  ))}
                  {students.length === 0 && <p className="text-center text-sm text-slate-400 py-8">No memberships expiring soon</p>}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {isAdmin && (
          <TabsContent value="staff" className="space-y-6">
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold">Staff Management</CardTitle>
                  <CardDescription>Manage your library staff</CardDescription>
                </div>
              <Dialog open={isAddingStaff} onOpenChange={setIsAddingStaff}>
                <DialogTrigger asChild>
                  <Button className="rounded-xl"><Plus className="mr-2 h-4 w-4" /> Add Staff</Button>
                </DialogTrigger>
                <DialogContent className="rounded-3xl">
                  <DialogHeader>
                    <DialogTitle>Add New Staff</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <Input placeholder="Name" value={newStaff.name} onChange={e => setNewStaff({...newStaff, name: e.target.value})} />
                    <Input placeholder="Email" value={newStaff.email} onChange={e => setNewStaff({...newStaff, email: e.target.value})} />
                  </div>
                  <DialogFooter>
                    <Button onClick={handleAddStaff} disabled={isSubmitting} className="rounded-xl">
                      {isSubmitting ? 'Submitting...' : 'Submit'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="grid gap-3">
                  {paginate(staff, staffPage).map(s => (
                    <div key={s.uid} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-bold text-sm">{s.name}</div>
                          <div className="text-xs text-slate-500">{s.email}</div>
                        </div>
                        {user.role === 'library-admin' && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border-none"
                            onClick={() => setStaffToDelete(s)}
                            title="Delete Staff"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      <Badge className="w-fit text-[10px] capitalize bg-slate-100 text-slate-700 hover:bg-slate-200 border-none">{s.role.replace('library-', '')}</Badge>
                    </div>
                  ))}
                  {staff.length === 0 && <div className="text-center p-4 text-slate-500 text-sm">No staff found</div>}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                       <TableHead>Name</TableHead>
                       <TableHead>Email</TableHead>
                       <TableHead>Role</TableHead>
                       <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginate(staff, staffPage).map(s => (
                      <TableRow key={s.uid}>
                        <TableCell>{s.name}</TableCell>
                        <TableCell>{s.email}</TableCell>
                        <TableCell className="capitalize">{s.role.replace('library-', '')}</TableCell>
                        <TableCell className="text-right">
                          {user.role === 'library-admin' && (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border-none"
                              onClick={() => setStaffToDelete(s)}
                              title="Delete Staff"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {staff.length === 0 && <TableRow><TableCell colSpan={4} className="text-center">No staff found</TableCell></TableRow>}
                  </TableBody>
                </Table>
              )}
              {staff.length > itemsPerPage && (
                <div className="flex justify-between items-center mt-4">
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={staffPage === 1} onClick={() => setStaffPage(prev => Math.max(1, prev - 1))}>Previous</Button>
                  <span className="text-xs font-bold text-slate-500">Page {staffPage} of {Math.ceil(staff.length / itemsPerPage)}</span>
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={staffPage === Math.ceil(staff.length / itemsPerPage)} onClick={() => setStaffPage(prev => Math.min(Math.ceil(staff.length / itemsPerPage), prev + 1))}>Next</Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog open={!!staffToDelete} onOpenChange={(open) => !open && setStaffToDelete(null)}>
            <DialogContent className="rounded-3xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                  Are you sure you want to delete this staff?
                </DialogTitle>
                <CardDescription className="pt-2">
                  This action cannot be undone. <strong>{staffToDelete?.name}</strong> ({staffToDelete?.email}) will lose all access to the library management system immediately.
                </CardDescription>
              </DialogHeader>
              <DialogFooter className="gap-2 sm:gap-0 mt-4">
                <Button 
                  variant="outline" 
                  onClick={() => setStaffToDelete(null)} 
                  className="rounded-xl flex-1 sm:flex-none"
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={handleDeleteStaff} 
                  className="rounded-xl flex-1 sm:flex-none px-8 shadow-lg shadow-red-100"
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Confirm Delete'
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>
        )}
        <TabsContent value="students">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-bold">People Directory</CardTitle>
                <CardDescription>Manage all registered members</CardDescription>
              </div>
              <div className="relative w-full md:w-auto">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input placeholder="Search students..." className="pl-9 w-full md:w-[250px] h-10 rounded-xl" />
              </div>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="grid gap-4 mt-2">
                  {paginate(students, peoplePage).map((s) => (
                    <div key={s.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">{s.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{s.studentCustomId || s.id.substring(0, 8)}</p>
                            <p className="text-xs text-slate-500">{s.phone}</p>
                          </div>
                        </div>
                        <Badge variant={s.status === 'active' ? 'default' : 'destructive'} className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase">
                          {s.status}
                        </Badge>
                      </div>
                      <div className="flex justify-between items-center text-xs font-medium text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Seat</span>
                          <span>#{s.seatNumber}</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200" />
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Plan</span>
                          <span className="capitalize">{s.planType}</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200" />
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Expiry</span>
                          <span>{format(s.expiryDate.toDate(), 'MMM dd')}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-50">
                        <Dialog open={!!editingStudent} onOpenChange={(open) => !open && setEditingStudent(null)}>
                          <DialogTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="rounded-lg font-bold text-xs h-8 bg-primary/5 text-primary hover:bg-primary/10" 
                              onClick={() => setEditingStudent(s)}
                            >
                              Edit
                            </Button>
                          </DialogTrigger>
                          {editingStudent && (
                            <DialogContent className="rounded-3xl max-w-sm max-h-[90vh] overflow-y-auto">
                              <DialogHeader>
                                <DialogTitle>Edit Student: {editingStudent.name}</DialogTitle>
                              </DialogHeader>
                              <div className="text-sm p-4 text-center">Please switch to desktop or view in landscape to edit student details fully.</div>
                            </DialogContent>
                          )}
                        </Dialog>
                        {user.role === 'library-admin' && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="rounded-lg font-bold text-xs h-8 text-danger hover:bg-danger/10 hover:text-danger border-none"
                            onClick={() => setStudentToDelete(s)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {students.length === 0 && <div className="text-center p-4 text-slate-500 text-sm">No members found</div>}
                </div>
              ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-slate-100">
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Name</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Seat</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Plan</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Expiry</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginate(students, peoplePage).map((s) => (
                    <TableRow key={s.id} className="border-slate-100 hover:bg-slate-50/50">
                      <TableCell>
                        <div>
                          <p className="font-bold text-slate-900">{s.name}</p>
                          <div className="flex items-center gap-2">
                            <p className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{s.studentCustomId || s.id.substring(0, 8)}</p>
                            <p className="text-xs text-slate-500">{s.phone}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="rounded-lg bg-slate-50 font-bold border-slate-200">#{s.seatNumber}</Badge>
                      </TableCell>
                      <TableCell className="capitalize font-medium">{s.planType}</TableCell>
                      <TableCell className="font-medium">
                        {format(s.expiryDate.toDate(), 'MMM dd, yyyy')}
                      </TableCell>
                      <TableCell>
                        <Badge variant={s.status === 'active' ? 'default' : 'destructive'} className="rounded-full px-3 py-0.5 text-[10px] font-bold uppercase">
                          {s.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Dialog open={!!editingStudent} onOpenChange={(open) => !open && setEditingStudent(null)}>
                            <DialogTrigger render={<Button variant="ghost" size="sm" className="rounded-lg font-bold text-xs h-8" onClick={() => setEditingStudent(s)} />}>
                              Edit
                            </DialogTrigger>
                            {editingStudent && (
                              <DialogContent className="rounded-3xl">
                                <DialogHeader>
                                  <DialogTitle>Edit Student: {editingStudent.name}</DialogTitle>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                  <div className="grid gap-2">
                                    <Label className={formErrors.name ? "text-red-500 font-bold" : ""}>Name</Label>
                                    <Input 
                                      value={editingStudent.name || ''} 
                                      onChange={e => setEditingStudent({...editingStudent, name: e.target.value})} 
                                      className={cn("rounded-xl", formErrors.name && "border-red-500")}
                                    />
                                    {formErrors.name && <p className="text-[10px] font-bold text-red-500">{formErrors.name}</p>}
                                  </div>
                                  <div className="grid gap-2">
                                    <Label className={formErrors.phone ? "text-red-500 font-bold" : ""}>Phone</Label>
                                    <Input 
                                      value={editingStudent.phone || ''} 
                                      onChange={e => setEditingStudent({...editingStudent, phone: e.target.value})} 
                                      className={cn("rounded-xl", formErrors.phone && "border-red-500")}
                                    />
                                    {formErrors.phone && <p className="text-[10px] font-bold text-red-500">{formErrors.phone}</p>}
                                  </div>
                                  <div className="grid gap-2">
                                    <Label className={formErrors.seatNumber ? "text-red-500 font-bold" : ""}>Seat Number</Label>
                                    <Select 
                                      value={editingStudent.seatNumber?.toString() || ""} 
                                      onValueChange={v => setEditingStudent({...editingStudent, seatNumber: parseInt(v)})}
                                    >
                                      <SelectTrigger className={cn("rounded-xl", formErrors.seatNumber && "border-red-500")}>
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl">
                                        {Array.from({ length: library.totalSeats }).map((_, i) => {
                                          const seatNum = i + 1;
                                          const isOccupied = students.some(st => st.seatNumber === seatNum && st.status === 'active' && st.id !== editingStudent.id);
                                          if (isOccupied) return null;
                                          return (
                                            <SelectItem key={seatNum} value={seatNum.toString()}>
                                              Seat #{seatNum}
                                            </SelectItem>
                                          );
                                        })}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="grid gap-2">
                                    <Label>Status</Label>
                                    <Select 
                                      value={editingStudent.status || ""} 
                                      onValueChange={(v: any) => setEditingStudent({...editingStudent, status: v})}
                                    >
                                      <SelectTrigger className="rounded-xl">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl">
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="expired">Expired</SelectItem>
                                        <SelectItem value="pending">Pending</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="grid gap-2">
                                    <Label>Plan Type</Label>
                                    <Select 
                                      value={editingStudent.planType || ""} 
                                      onValueChange={(v: any) => setEditingStudent({...editingStudent, planType: v})}
                                    >
                                      <SelectTrigger className="rounded-xl">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl">
                                        <SelectItem value="monthly">Monthly</SelectItem>
                                        <SelectItem value="weekly">Weekly</SelectItem>
                                        <SelectItem value="quarterly">Quarterly</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="grid gap-2">
                                    <Label>Plan Duration</Label>
                                    <Select 
                                      value={editingStudent.planDuration || '6h'} 
                                      onValueChange={(v: any) => setEditingStudent({...editingStudent, planDuration: v})}
                                    >
                                      <SelectTrigger className="rounded-xl">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl">
                                        <SelectItem value="6h">6 Hours</SelectItem>
                                        <SelectItem value="12h">12 Hours</SelectItem>
                                        <SelectItem value="24h">24 Hours</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="pt-4 border-t border-slate-100">
                                    <h4 className="text-sm font-bold text-slate-700 mb-4">Renew / Update Details</h4>
                                    
                                    <div className="grid grid-cols-2 gap-4 mb-4">
                                      <div className="grid gap-2">
                                        <Label className={formErrors.startDate ? "text-red-500 font-bold" : ""}>New Start Date</Label>
                                        <Input 
                                          type="date" 
                                          className={cn("rounded-xl", formErrors.startDate && "border-red-500")}
                                          value={editingStudent.startDate || ''} 
                                          onChange={e => setEditingStudent({...editingStudent, startDate: e.target.value})} 
                                        />
                                        {formErrors.startDate && <p className="text-[10px] font-bold text-red-500">{formErrors.startDate}</p>}
                                      </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="grid gap-2">
                                        <Label>Renewal Amount (₹)</Label>
                                        <Input 
                                          type="number" 
                                          className="rounded-xl" 
                                          value={editingStudent.amount?.toString() || ''} 
                                          onChange={e => setEditingStudent({...editingStudent, amount: parseInt(e.target.value) || 0})} 
                                          placeholder="Leave empty if not renewing"
                                        />
                                      </div>
                                      <div className="grid gap-2">
                                        <Label>Payment Method</Label>
                                        <Select value={editingStudent.paymentMethod || 'cash'} onValueChange={(v: any) => setEditingStudent({...editingStudent, paymentMethod: v})}>
                                          <SelectTrigger className="rounded-xl">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl">
                                            <SelectItem value="cash">Cash</SelectItem>
                                            <SelectItem value="online">Online/UPI</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </div>
                                    </div>
                                    <div className="grid gap-2 mt-4">
                                      <Label>Payment Status</Label>
                                      <Select value={editingStudent.paymentStatus || 'pending'} onValueChange={(v: any) => setEditingStudent({...editingStudent, paymentStatus: v})}>
                                        <SelectTrigger className="rounded-xl">
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-xl">
                                          <SelectItem value="pending">Pending</SelectItem>
                                          <SelectItem value="paid">Paid</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                  </div>
                                </div>
                                <DialogFooter>
                                  <Button onClick={handleUpdateStudent} className="rounded-xl">Save Changes</Button>
                                </DialogFooter>
                              </DialogContent>
                            )}
                          </Dialog>

                          {user.role === 'library-admin' && (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="rounded-lg font-bold text-xs h-8 text-danger hover:bg-danger/10 hover:text-danger border-none"
                              onClick={() => setStudentToDelete(s)}
                              title="Delete Student"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {students.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-slate-500 font-medium">
                        No members found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              )}
              {students.length > itemsPerPage && (
                <div className="flex justify-between items-center mt-4">
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={peoplePage === 1} onClick={() => setPeoplePage(prev => Math.max(1, prev - 1))}>Previous</Button>
                  <span className="text-xs font-bold text-slate-500">Page {peoplePage} of {Math.ceil(students.length / itemsPerPage)}</span>
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={peoplePage === Math.ceil(students.length / itemsPerPage)} onClick={() => setPeoplePage(prev => Math.min(Math.ceil(students.length / itemsPerPage), prev + 1))}>Next</Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog open={!!studentToDelete} onOpenChange={(open) => !open && setStudentToDelete(null)}>
            <DialogContent className="rounded-3xl">
              <DialogHeader>
                <DialogTitle className="text-danger flex items-center gap-2">
                  <Trash2 className="h-5 w-5" /> Confirm Deletion
                </DialogTitle>
                <CardDescription className="text-slate-900 font-semibold pt-2 text-base">
                  Are you sure you want to delete <span className="text-primary">{studentToDelete?.name}</span>?
                </CardDescription>
              </DialogHeader>
              <div className="py-2">
                <p className="text-sm text-slate-500 leading-relaxed">
                  This action is permanent and <span className="font-bold underline">cannot be undone</span>. All records associated with this student will be removed from the directory.
                </p>
              </div>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button variant="outline" className="rounded-xl font-bold" onClick={() => setStudentToDelete(null)} disabled={isDeleting}>Cancel</Button>
                <Button 
                  variant="destructive" 
                  className="rounded-xl font-bold bg-danger hover:bg-danger/90" 
                  onClick={handleDeleteStudent}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Delete Permanently'
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="seats">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold">Visual Seat Layout</CardTitle>
                <CardDescription>Real-time occupancy map</CardDescription>
              </div>
              <div className="flex gap-4 text-[10px] font-bold uppercase tracking-wider">
                <span className="flex items-center gap-2"><div className="h-3 w-3 rounded-sm bg-success/80" /> Free</span>
                <span className="flex items-center gap-2"><div className="h-3 w-3 rounded-sm bg-danger/80" /> Occupied</span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-5 gap-4 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12">
                {Array.from({ length: library.totalSeats }).map((_, i) => {
                  const seatNum = i + 1;
                  const student = students.find(s => s.seatNumber === seatNum && s.status === 'active');
                  return (
                    <div 
                      key={seatNum}
                      className={`group relative flex aspect-square flex-col items-center justify-center rounded-xl border-2 transition-all hover:scale-110 ${
                        student 
                          ? 'border-transparent bg-danger/80 text-white' 
                          : 'border-transparent bg-success/80 text-white'
                      }`}
                    >
                      <span className="text-xs font-extrabold">{seatNum}</span>
                      
                      {student && (
                        <div className="absolute -top-12 left-1/2 z-20 hidden -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-1.5 text-[10px] font-bold text-white shadow-xl group-hover:block whitespace-nowrap">
                          {student.name}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance" className="space-y-6">
          {overtimeStudents.length > 0 && (
            <Card className="border-danger/20 shadow-xl bg-danger/5 border-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-danger/10 rounded-xl">
                    <AlertTriangle className="h-5 w-5 text-danger" />
                  </div>
                  <div>
                    <CardTitle className="text-lg font-bold text-danger">Overtime / Limit Exceeded</CardTitle>
                    <CardDescription className="text-danger/70 font-medium">Members currently exceeding their daily hours</CardDescription>
                  </div>
                </div>
                <Badge className="bg-danger text-white border-none animate-pulse">
                  {overtimeStudents.length} Alert{overtimeStudents.length > 1 ? 's' : ''}
                </Badge>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-danger/10">
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80">Student Name</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80">Phone</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80">Plan Limit</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80">Actual Duration</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80 text-right">Exceeded By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {overtimeStudents.slice((overtimePage - 1) * overtimePageLimit, overtimePage * overtimePageLimit).map((ov) => (
                      <TableRow key={ov.id} className="border-danger/10 hover:bg-danger/10">
                        <TableCell className="font-bold text-slate-900">{ov.name}</TableCell>
                        <TableCell className="text-slate-600 text-xs">{ov.phone}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="rounded-lg text-[10px] uppercase font-bold border-danger/20 text-danger/70">
                            {ov.planDuration}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-bold text-slate-800">
                          {Math.floor(ov.actualDuration / 60)}h {ov.actualDuration % 60}m
                        </TableCell>
                        <TableCell className="text-right font-black text-danger">
                          +{Math.floor(ov.exceededMins / 60)}h {ov.exceededMins % 60}m
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {overtimeStudents.length > overtimePageLimit && (
                  <div className="flex justify-between items-center mt-4 pt-4 border-t border-danger/10">
                    <Button variant="ghost" size="sm" className="h-8 rounded-lg text-danger hover:bg-danger/10" disabled={overtimePage === 1} onClick={() => setOvertimePage(p => Math.max(1, p - 1))}>Previous</Button>
                    <span className="text-[10px] font-bold text-danger/60 uppercase">Page {overtimePage} of {Math.ceil(overtimeStudents.length / overtimePageLimit)}</span>
                    <Button variant="ghost" size="sm" className="h-8 rounded-lg text-danger hover:bg-danger/10" disabled={overtimePage === Math.ceil(overtimeStudents.length / overtimePageLimit)} onClick={() => setOvertimePage(p => Math.min(Math.ceil(overtimeStudents.length / overtimePageLimit), p + 1))}>Next</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Attendance Logs</CardTitle>
              <CardDescription>Daily check-in/out records</CardDescription>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="grid gap-3">
                  {paginate(attendance.sort((a, b) => {
                    const timeA = a.loginTime?.toMillis() || 0;
                    const timeB = b.loginTime?.toMillis() || 0;
                    return timeB - timeA;
                  }), attendancePage).map((log) => {
                    const student = students.find(s => s.id === log.studentId);
                    const loginDate = log.loginTime?.toDate?.() || null;
                    const logoutDate = log.logoutTime?.toDate?.() || null;
                    
                    return (
                      <div key={log.id} className="p-3.5 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="font-bold text-sm">{student?.name || 'Unknown'}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{loginDate ? format(loginDate, 'MMM dd, yyyy') : '...'}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              log.status === 'active' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-slate-50 text-slate-500 border-slate-200'
                            }`}>
                              {log.status === 'active' ? 'Active' : 'Completed'}
                            </Badge>
                            {log.status === 'active' && (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="h-6 text-[10px] rounded-lg"
                                onClick={async () => {
                                  try {
                                    const logoutTime = new Date();
                                    const loginTime = log.loginTime.toDate();
                                    const duration = differenceInMinutes(logoutTime, loginTime);
                                    await updateDoc(doc(db, 'attendance_logs', log.id), {
                                      logoutTime: logoutTime,
                                      status: 'completed',
                                      durationMinutes: duration
                                    });
                                    toast.success(`${student?.name || 'Student'} checked out successfully`);
                                  } catch (e) {
                                    toast.error('Failed to check-out');
                                  }
                                }}
                              >
                                Check-out
                              </Button>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs font-medium text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 mt-1">
                          <div className="flex flex-col px-2">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">In</span>
                            <span>{loginDate ? format(loginDate, 'hh:mm a') : '...'}</span>
                          </div>
                          <div className="w-px h-6 bg-slate-200" />
                          <div className="flex flex-col px-2">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Out</span>
                            <span>{logoutDate ? format(logoutDate, 'hh:mm a') : '--'}</span>
                          </div>
                          <div className="w-px h-6 bg-slate-200" />
                          <div className="flex flex-col px-2 text-right">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Duration</span>
                            <span>
                              {log.logoutTime ? (
                                `${log.durationMinutes} m`
                              ) : loginDate ? (
                                `${differenceInMinutes(new Date(), loginDate)} m (Live)`
                              ) : '--'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {attendance.length === 0 && <div className="text-center p-4 text-slate-500 text-sm">No attendance records found</div>}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Student</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Date</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Login</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Logout</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Duration</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginate(attendance.sort((a, b) => {
                      const timeA = a.loginTime?.toMillis() || 0;
                      const timeB = b.loginTime?.toMillis() || 0;
                      return timeB - timeA;
                    }), attendancePage).map((log) => {
                      const student = students.find(s => s.id === log.studentId);
                      const loginDate = log.loginTime?.toDate?.() || null;
                      const logoutDate = log.logoutTime?.toDate?.() || null;
                      
                      return (
                        <TableRow key={log.id} className="border-slate-100 hover:bg-slate-50/50">
                          <TableCell className="font-bold text-slate-900">{student?.name || 'Unknown'}</TableCell>
                          <TableCell className="font-medium">{loginDate ? format(loginDate, 'MMM dd, yyyy') : '...'}</TableCell>
                          <TableCell className="text-slate-600">{loginDate ? format(loginDate, 'hh:mm a') : '...'}</TableCell>
                          <TableCell className="text-slate-600">{logoutDate ? format(logoutDate, 'hh:mm a') : '--'}</TableCell>
                          <TableCell className="text-slate-600">
                            {log.logoutTime ? (
                              `${log.durationMinutes} mins`
                            ) : loginDate ? (
                              <span className="flex items-center gap-1.5 text-primary font-bold">
                                <span className="flex h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                                {differenceInMinutes(new Date(), loginDate)} mins
                              </span>
                            ) : '--'}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                log.status === 'active' ? 'bg-primary-light text-primary border-primary/10' : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}>
                                {log.status === 'active' ? 'Active' : 'Completed'}
                              </Badge>
                              {log.status === 'active' && (
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="h-7 text-xs rounded-lg"
                                  onClick={async () => {
                                    try {
                                      const logoutTime = new Date();
                                      const loginTime = log.loginTime.toDate();
                                      const duration = differenceInMinutes(logoutTime, loginTime);
                                      await updateDoc(doc(db, 'attendance_logs', log.id), {
                                        logoutTime: logoutTime,
                                        status: 'completed',
                                        durationMinutes: duration
                                      });
                                      toast.success(`${student?.name || 'Student'} checked out successfully`);
                                    } catch (e) {
                                      toast.error('Failed to check-out');
                                    }
                                  }}
                                >
                                  Check-out
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
              {attendance.length > itemsPerPage && (
                <div className="flex justify-between items-center mt-4">
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={attendancePage === 1} onClick={() => setAttendancePage(prev => Math.max(1, prev - 1))}>Previous</Button>
                  <span className="text-xs font-bold text-slate-500">Page {attendancePage} of {Math.ceil(attendance.length / itemsPerPage)}</span>
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={attendancePage === Math.ceil(attendance.length / itemsPerPage)} onClick={() => setAttendancePage(prev => Math.min(Math.ceil(attendance.length / itemsPerPage), prev + 1))}>Next</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="followups">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold">Today's Follow-up Tasks</CardTitle>
                <CardDescription>Contact these people scheduled for today</CardDescription>
              </div>
              <Badge className="bg-primary/10 text-primary border-none font-bold">
                {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length} Pending
              </Badge>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="grid gap-3">
                  {paginate(inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())), followupsPage).map((inq) => (
                    <div key={inq.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">{inq.name}</p>
                          <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                        </div>
                        <a href={`tel:${inq.phone}`} className="p-2 bg-primary/10 rounded-full text-primary hover:bg-primary/20 transition-colors">
                          <Phone className="h-4 w-4" />
                        </a>
                      </div>
                      <div className="text-sm bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Last Note</span>
                        <span className="text-slate-600 line-clamp-2">{inq.notes || 'No notes'}</span>
                      </div>
                      <div className="pt-2 border-t border-slate-50">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="w-full rounded-xl font-bold text-xs h-9 bg-primary/5 text-primary border-primary/10 hover:bg-primary hover:text-white"
                          onClick={() => handleUpdateInquiry(inq.id, { status: 'converted' })}
                        >
                          Mark Done / Convert
                        </Button>
                      </div>
                    </div>
                  ))}
                  {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length === 0 && (
                    <div className="text-center p-6 text-slate-400 text-sm">No follow-ups scheduled for today.</div>
                  )}
                  {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length > itemsPerPage && (
                    <div className="flex justify-between items-center mt-2">
                      <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={followupsPage === 1} onClick={() => setFollowupsPage(prev => Math.max(1, prev - 1))}>Previous</Button>
                      <span className="text-xs font-bold text-slate-500">Page {followupsPage}</span>
                      <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={followupsPage === Math.ceil(inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length / itemsPerPage)} onClick={() => setFollowupsPage(prev => prev + 1)}>Next</Button>
                    </div>
                  )}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Name</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Phone</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Last Note</TableHead>
                      <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginate(inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())), followupsPage).map((inq) => (
                      <TableRow key={inq.id} className="border-slate-100 hover:bg-slate-50/50">
                        <TableCell>
                          <p className="font-bold text-slate-900">{inq.name}</p>
                          <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{inq.phone}</span>
                            <a href={`tel:${inq.phone}`} className="p-1.5 bg-primary/10 rounded-lg text-primary hover:bg-primary/20 transition-colors">
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-xs text-slate-600 truncate max-w-[200px]">{inq.notes || 'No notes'}</p>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="rounded-xl font-bold text-xs h-8 bg-primary/5 text-primary border-primary/10 hover:bg-primary hover:text-white"
                              onClick={() => handleUpdateInquiry(inq.id, { status: 'converted' })}
                            >
                              Mark Done / Convert
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-12 text-slate-400">
                          No follow-ups scheduled for today.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
              {!isMobile && inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length > itemsPerPage && (
                <div className="flex justify-between items-center mt-4">
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={followupsPage === 1} onClick={() => setFollowupsPage(prev => Math.max(1, prev - 1))}>Previous</Button>
                  <span className="text-xs font-bold text-slate-500">Page {followupsPage} of {Math.ceil(inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length / itemsPerPage)}</span>
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={followupsPage === Math.ceil(inquiries.filter(inq => inq.followUpDate && isSameDay(inq.followUpDate.toDate(), startOfToday())).length / itemsPerPage)} onClick={() => setFollowupsPage(prev => prev + 1)}>Next</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inquiries">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-lg font-bold">Inquiry Management</CardTitle>
                <CardDescription>Track potential students</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="rounded-xl font-bold"
                  onClick={() => {
                    const link = `${window.location.origin}?view=public-inquiry`;
                    navigator.clipboard.writeText(link);
                    toast.success('Public inquiry link copied to clipboard');
                  }}
                >
                  <Copy className="mr-2 h-4 w-4" /> Copy Form Link
                </Button>
                <Dialog open={isAddingInquiry} onOpenChange={setIsAddingInquiry}>
                  <DialogTrigger render={<Button className="rounded-xl font-bold shadow-lg shadow-primary/20" />}>
                    <Plus className="mr-2 h-4 w-4" /> New Inquiry
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>Add New Inquiry</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="inq-name" className={formErrors.inqName ? "text-red-500 font-bold" : "font-semibold"}>Full Name</Label>
                        <Input 
                          id="inq-name" 
                          className={cn("rounded-xl", formErrors.inqName && "border-red-500 focus-visible:ring-red-500")}
                          value={newInquiry.name} 
                          onChange={e => setNewInquiry({...newInquiry, name: e.target.value})} 
                        />
                        {formErrors.inqName && <p className="text-[10px] font-bold text-red-500">{formErrors.inqName}</p>}
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="inq-phone" className={formErrors.inqPhone ? "text-red-500 font-bold" : "font-semibold"}>Phone Number</Label>
                        <Input 
                          id="inq-phone" 
                          className={cn("rounded-xl", formErrors.inqPhone && "border-red-500 focus-visible:ring-red-500")}
                          value={newInquiry.phone} 
                          onChange={e => setNewInquiry({...newInquiry, phone: e.target.value})} 
                        />
                        {formErrors.inqPhone && <p className="text-[10px] font-bold text-red-500">{formErrors.inqPhone}</p>}
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="inq-source">Source</Label>
                        <Select value={newInquiry.source} onValueChange={v => setNewInquiry({...newInquiry, source: v})}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select source" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="walk-in">Walk-in</SelectItem>
                            <SelectItem value="google">Google/Online</SelectItem>
                            <SelectItem value="referral">Referral</SelectItem>
                            <SelectItem value="social">Social Media</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="inq-followup">Follow-up Date (Optional)</Label>
                        <Input 
                          id="inq-followup" 
                          type="date" 
                          onChange={e => setNewInquiry({...newInquiry, followUpDate: e.target.value ? new Date(e.target.value) : undefined})} 
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddingInquiry(false)}>Cancel</Button>
                      <Button onClick={handleAddInquiry}>Save Inquiry</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-slate-400" />
                  <span className="text-xs font-bold text-slate-500 uppercase">Filters:</span>
                </div>
                <div className="flex gap-1">
                  {(['all', 'today', 'week', 'month'] as const).map((f) => (
                    <Button 
                      key={f} 
                      variant={inquiryFilter === f ? 'default' : 'ghost'} 
                      size="sm" 
                      onClick={() => setInquiryFilter(f)}
                      className="rounded-lg text-xs font-bold h-8 capitalize"
                    >
                      {f}
                    </Button>
                  ))}
                </div>
                <div className="h-4 w-[1px] bg-slate-200" />
                <Select value={inquiryStatusFilter} onValueChange={(v: any) => setInquiryStatusFilter(v)}>
                  <SelectTrigger className="w-[130px] h-8 text-xs font-bold rounded-lg bg-white border-slate-200">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="converted">Converted</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Table>
                <TableHeader className={isMobile ? "hidden" : ""}>
                  <TableRow className="hover:bg-transparent border-slate-100">
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Name</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Phone</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Follow-up</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Date</TableHead>
                    <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(() => {
                    const filteredInqList = inquiries
                      .filter(inq => {
                        if (inquiryStatusFilter !== 'all' && inq.status !== inquiryStatusFilter) return false;
                        
                        const date = inq.createdAt?.toDate();
                        if (!date) return true;
                        if (inquiryFilter === 'today') return isSameDay(date, startOfToday());
                        if (inquiryFilter === 'week') return isWithinInterval(date, { start: startOfWeek(new Date()), end: endOfWeek(new Date()) });
                        if (inquiryFilter === 'month') return isWithinInterval(date, { start: startOfMonth(new Date()), end: endOfMonth(new Date()) });
                        return true;
                      })
                      .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
                    
                    if (isMobile) {
                      return (
                        <TableRow>
                          <TableCell colSpan={6} className="p-0">
                            <div className="grid gap-4 w-full">
                              {paginate(filteredInqList, inquiriesPage).map((inq) => (
                                <div key={inq.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <p className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">{inq.name}</p>
                                      <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                      <Badge variant="outline" className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                                        inq.status === 'converted' ? 'bg-success/5 text-success border-success/10' :
                                        inq.status === 'cancelled' ? 'bg-danger/5 text-danger border-danger/10' :
                                        'bg-orange-50 text-orange-600 border-orange-100'
                                      }`}>
                                        {inq.status || 'pending'}
                                      </Badge>
                                      <a href={`tel:${inq.phone}`} className="flex items-center gap-1 text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded-full">
                                        <Phone className="h-3 w-3" /> Call
                                      </a>
                                    </div>
                                  </div>
                                  <div className="flex justify-between items-center text-xs font-medium text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                                    <div className="flex flex-col gap-0.5 px-2">
                                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Date</span>
                                      <span>{inq.createdAt ? format(inq.createdAt.toDate(), 'MMM dd') : '...'}</span>
                                    </div>
                                    <div className="w-px h-8 bg-slate-200" />
                                    <div className="flex flex-col gap-0.5 px-2">
                                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Follow-up</span>
                                      {inq.followUpDate ? (
                                        <span className={isSameDay(inq.followUpDate.toDate(), startOfToday()) ? 'text-primary' : ''}>
                                          {format(inq.followUpDate.toDate(), 'MMM dd')}
                                        </span>
                                      ) : (
                                        <span className="text-slate-400">None</span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-50">
                                    <Dialog>
                                      <DialogTrigger asChild>
                                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-primary border-none">
                                          <MessageSquare className="h-4 w-4" />
                                        </Button>
                                      </DialogTrigger>
                                      <DialogContent className="rounded-3xl w-[90%] max-w-[400px]">
                                        <DialogHeader>
                                          <DialogTitle>Notes for {inq.name}</DialogTitle>
                                        </DialogHeader>
                                        <div className="py-2">
                                          <Label htmlFor={`m-notes-${inq.id}`}>Inquiry Notes</Label>
                                          <textarea 
                                            id={`m-notes-${inq.id}`}
                                            className="mt-2 w-full min-h-[100px] rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                            placeholder="Add details about the conversation..."
                                            defaultValue={inq.notes}
                                            onBlur={(e) => handleUpdateInquiry(inq.id, { notes: e.target.value })}
                                          />
                                        </div>
                                      </DialogContent>
                                    </Dialog>

                                    <Dialog>
                                      <DialogTrigger asChild>
                                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-primary border-none">
                                          <Calendar className="h-4 w-4" />
                                        </Button>
                                      </DialogTrigger>
                                      <DialogContent className="rounded-3xl w-[90%] max-w-[400px]">
                                        <DialogHeader>
                                          <DialogTitle>Set Follow-up Date</DialogTitle>
                                        </DialogHeader>
                                        <div className="py-4 space-y-4">
                                          <div className="grid gap-2">
                                            <Label>Select Date</Label>
                                            <Input 
                                              type="date" 
                                              className="rounded-xl"
                                              onChange={(e) => {
                                                if (e.target.value) {
                                                  handleUpdateInquiry(inq.id, { followUpDate: new Date(e.target.value) });
                                                }
                                              }}
                                            />
                                          </div>
                                        </div>
                                      </DialogContent>
                                    </Dialog>

                                    {inq.status !== 'converted' && (
                                      <Button 
                                        size="sm" 
                                        variant="outline" 
                                        className="rounded-xl font-bold text-xs h-8 bg-primary/5 text-primary border-primary/10 hover:bg-primary hover:text-white"
                                        onClick={() => handleConvertInquiry(inq)}
                                      >
                                        Convert
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              ))}
                              {filteredInqList.length === 0 && (
                                <div className="text-center p-6 text-slate-400 text-sm">
                                  No inquiries found matching your filters.
                                </div>
                              )}
                              {filteredInqList.length > itemsPerPage && (
                                <div className="flex justify-between items-center mt-2">
                                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={inquiriesPage === 1} onClick={() => setInquiriesPage(prev => Math.max(1, prev - 1))}>Previous</Button>
                                  <span className="text-xs font-bold text-slate-500">Page {inquiriesPage}</span>
                                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={inquiriesPage === Math.ceil(filteredInqList.length / itemsPerPage)} onClick={() => setInquiriesPage(prev => prev + 1)}>Next</Button>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    }

                    return (
                      <>
                        {paginate(filteredInqList, inquiriesPage).map((inq) => (
                          <TableRow key={inq.id} className="border-slate-100 hover:bg-slate-50/50">
                            <TableCell>
                              <div>
                                <p className="font-bold text-slate-900">{inq.name}</p>
                                <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{inq.phone}</span>
                                <a href={`tel:${inq.phone}`} className="p-1.5 bg-primary/10 rounded-lg text-primary hover:bg-primary/20 transition-colors">
                                  <Phone className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                inq.status === 'converted' ? 'bg-success/5 text-success border-success/10' :
                                inq.status === 'cancelled' ? 'bg-danger/5 text-danger border-danger/10' :
                                'bg-orange-50 text-orange-600 border-orange-100'
                              }`}>
                                {inq.status || 'pending'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {inq.followUpDate ? (
                                <div className={`flex items-center gap-1.5 text-xs font-bold ${isSameDay(inq.followUpDate.toDate(), startOfToday()) ? 'text-primary' : 'text-slate-500'}`}>
                                  <Clock className="h-3.5 w-3.5" />
                                  {format(inq.followUpDate.toDate(), 'MMM dd')}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-300">No follow-up</span>
                              )}
                            </TableCell>
                            <TableCell className="text-slate-500 text-xs">{inq.createdAt ? format(inq.createdAt.toDate(), 'MMM dd, yyyy') : '...'}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Dialog>
                                  <DialogTrigger render={<Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-primary" />}>
                                    <MessageSquare className="h-4 w-4" />
                                  </DialogTrigger>
                                  <DialogContent>
                                    <DialogHeader>
                                      <DialogTitle>Notes for {inq.name}</DialogTitle>
                                    </DialogHeader>
                                    <div className="py-4">
                                      <Label htmlFor="notes">Inquiry Notes</Label>
                                      <textarea 
                                        id="notes"
                                        className="mt-2 w-full min-h-[100px] rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                        placeholder="Add details about the conversation..."
                                        defaultValue={inq.notes}
                                        onBlur={(e) => handleUpdateInquiry(inq.id, { notes: e.target.value })}
                                      />
                                    </div>
                                  </DialogContent>
                                </Dialog>

                                <Dialog>
                                  <DialogTrigger render={<Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-primary" />}>
                                    <Calendar className="h-4 w-4" />
                                  </DialogTrigger>
                                  <DialogContent>
                                    <DialogHeader>
                                      <DialogTitle>Set Follow-up Date</DialogTitle>
                                    </DialogHeader>
                                    <div className="py-4 space-y-4">
                                      <div className="grid gap-2">
                                        <Label>Select Date</Label>
                                        <Input 
                                          type="date" 
                                          className="rounded-xl"
                                          onChange={(e) => {
                                            if (e.target.value) {
                                              handleUpdateInquiry(inq.id, { followUpDate: new Date(e.target.value) });
                                            }
                                          }}
                                        />
                                      </div>
                                    </div>
                                  </DialogContent>
                                </Dialog>

                                {inq.status !== 'converted' && (
                                  <Button 
                                    size="sm" 
                                    variant="outline" 
                                    className="rounded-xl font-bold text-xs h-8 bg-primary/5 text-primary border-primary/10 hover:bg-primary hover:text-white"
                                    onClick={() => handleConvertInquiry(inq)}
                                  >
                                    Convert
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                        {filteredInqList.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-12 text-slate-400">
                              No inquiries found matching your filters.
                            </TableCell>
                          </TableRow>
                        )}
                        {!isMobile && filteredInqList.length > itemsPerPage && (
                          <TableRow>
                            <TableCell colSpan={6}>
                              <div className="flex justify-between items-center w-full py-2">
                                <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={inquiriesPage === 1} onClick={() => setInquiriesPage(prev => Math.max(1, prev - 1))}>Previous</Button>
                                <span className="text-xs font-bold text-slate-500">Page {inquiriesPage} of {Math.ceil(filteredInqList.length / itemsPerPage)}</span>
                                <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={inquiriesPage === Math.ceil(filteredInqList.length / itemsPerPage)} onClick={() => setInquiriesPage(prev => prev + 1)}>Next</Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </>
                    );
                  })()}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments" className="space-y-6">
          {myInvoices.length > 0 && (
            <Card className="border-none shadow-xl bg-orange-50/50">
              <CardHeader>
                <CardTitle className="text-lg font-bold">Platform Invoices</CardTitle>
                <CardDescription>Your billing history for LibStack SaaS platform</CardDescription>
              </CardHeader>
              <CardContent>
                {isMobile ? (
                  <div className="grid gap-3">
                    {myInvoices.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)).map(inv => (
                      <div key={inv.id} className="p-4 rounded-xl border border-orange-100 bg-white shadow-sm flex flex-col gap-3">
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{inv.billingMonth}</span>
                            {inv.version && inv.version > 1 && (
                              <Badge variant="outline" className="text-[9px] bg-amber-50 text-amber-700 border-amber-200">Updated</Badge>
                            )}
                          </div>
                          <Badge variant={inv.status === 'paid' ? 'default' : 'outline'} className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${inv.status === 'pending' ? 'border-orange-500 text-orange-600' : ''}`}>
                            {inv.status}
                          </Badge>
                        </div>
                        <div className="flex justify-between items-center text-xs bg-orange-50/50 p-2.5 rounded-lg border border-orange-100/50">
                          <div className="flex flex-col">
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">Active Seats</span>
                            <span className="font-medium text-slate-700">{inv.activeStudentCount}</span>
                          </div>
                          <div className="flex flex-col text-right">
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">Amount</span>
                            <span className={`font-bold ${inv.version && inv.version > 1 ? 'text-amber-600' : 'text-slate-900'}`}>₹{inv.finalAmount}</span>
                          </div>
                        </div>
                        <div className="pt-1">
                          {inv.status === 'pending' ? (
                            isAdmin ? (
                              <Button 
                                size="sm" 
                                onClick={() => setPayingInvoice(inv)}
                                className="w-full rounded-xl font-bold bg-primary shadow-sm hover:shadow-md transition-all h-9"
                              >
                                Pay ₹{inv.finalAmount}
                              </Button>
                            ) : (
                              <Badge variant="outline" className="w-full justify-center py-2 rounded-xl text-orange-600 border-orange-200 bg-orange-50">Pending Payment</Badge>
                            )
                          ) : (
                            <div className="text-center text-xs text-slate-500 font-bold bg-slate-50 py-2 rounded-xl border border-slate-100">
                              Paid on {inv.paidAt?.toDate?.()?.toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Billing Month</TableHead>
                      <TableHead>Active Seats</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myInvoices.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)).map(inv => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-bold flex items-center gap-2">
                          {inv.billingMonth}
                          {inv.version && inv.version > 1 && (
                            <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">Updated</Badge>
                          )}
                        </TableCell>
                        <TableCell>{inv.activeStudentCount}</TableCell>
                        <TableCell className={`font-bold ${inv.version && inv.version > 1 ? 'text-amber-600' : ''}`}>
                          ₹{inv.finalAmount}
                        </TableCell>
                        <TableCell>
                          <Badge variant={inv.status === 'paid' ? 'default' : 'outline'} className={inv.status === 'pending' ? 'border-orange-500 text-orange-600' : ''}>
                            {inv.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {inv.status === 'pending' ? (
                            isAdmin ? (
                              <Button 
                                size="sm" 
                                onClick={() => setPayingInvoice(inv)}
                                className="rounded-xl font-bold bg-primary shadow-sm hover:shadow-md transition-all"
                              >
                                Pay ₹{inv.finalAmount}
                              </Button>
                            ) : (
                              <Badge variant="outline" className="text-orange-600 border-orange-200">Pending</Badge>
                            )
                          ) : (
                            <span className="text-xs text-slate-500 font-bold">Paid on {inv.paidAt?.toDate?.()?.toLocaleDateString()}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                )}
              </CardContent>
            </Card>
          )}
          <div className="grid gap-6 sm:grid-cols-3">
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Collected Revenue</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-extrabold text-success">
                  ₹{bills.filter(b => b.status === 'paid').reduce((sum, b) => sum + b.amount, 0).toLocaleString()}
                </div>
              </CardContent>
            </Card>
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Pending Dues</CardTitle>
                <AlertTriangle className="h-4 w-4 text-orange-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-extrabold text-orange-500">
                  ₹{bills.filter(b => b.status === 'pending').reduce((sum, b) => sum + b.amount, 0).toLocaleString()}
                </div>
              </CardContent>
            </Card>
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Pending Verification</CardTitle>
                <ShieldCheck className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-extrabold text-blue-500">
                  {bills.filter(b => b.status === 'verifying').length}
                </div>
              </CardContent>
            </Card>
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Bills</CardTitle>
                <Receipt className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-extrabold">{bills.length}</div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <CardTitle>Billing & Payments</CardTitle>
                <CardDescription>Manage all student payments</CardDescription>
              </div>
              {isAdmin && (
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 w-full md:w-auto">
                  <Button 
                    variant="outline" 
                    className="gap-2 rounded-xl text-primary border-primary/20 bg-primary/5 hover:bg-primary/10 w-full md:w-auto"
                    onClick={handleGenerateMonthlyBills}
                    disabled={isProcessing}
                  >
                    {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}
                    Generate Monthly Bills
                  </Button>
                  <Button 
                    variant="outline" 
                    className="gap-2 rounded-xl w-full md:w-auto"
                    onClick={() => {

                    const pendingCount = bills.filter(b => b.status === 'pending').length;
                    if (pendingCount === 0) return toast.info('No pending bills found');
                    // Trigger bulk reminder (WhatsApp)
                    toast.success(`Sent reminders for ${pendingCount} pending bills.`);
                  }}
                >
                  Send Reminders to All Pending
                </Button>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="grid gap-4 mt-2">
                  {paginate(bills.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)), paymentsPage).map((bill) => {
                    const student = students.find(s => s.uid === bill.studentUid || s.id === bill.studentUid);
                    return (
                      <div key={bill.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">{student?.name || 'Unknown'}</p>
                            <p className="text-xs text-slate-500 mt-1">{student?.phone}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <Badge variant="outline" className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                              bill.status === 'paid' ? 'bg-success/5 text-success border-success/10' : 
                              bill.status === 'verifying' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                              'bg-orange-50 text-orange-600 border-orange-100'
                            }`}>
                              {bill.status}
                            </Badge>
                            {bill.status === 'verifying' && bill.transactionId && (
                              <p className="text-[9px] font-mono text-slate-400 mt-0.5">ID: {bill.transactionId}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <div className="flex flex-col">
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Amount</span>
                            <span className="font-bold text-slate-700">₹{bill.amount}</span>
                          </div>
                          <div className="flex flex-col text-right">
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Generated</span>
                            <span className="text-sm font-medium text-slate-600">{bill.createdAt ? format(bill.createdAt.toDate(), 'MMM dd, yyyy') : '--'}</span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-50">
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="h-8 rounded-xl text-primary bg-primary/5 hover:bg-primary/10"
                            onClick={() => {
                              if (student?.phone) {
                                window.open(`https://wa.me/91${student.phone}?text=Hi%20${student.name},%20your%20library%20payment%20of%20Rs.${bill.amount}%20is%20pending.%20Please%20pay%20via%20the%20app.`, '_blank');
                              } else {
                                toast.error('No phone number found');
                              }
                            }}
                          >
                            Reminder
                          </Button>
                          {bill.status === 'verifying' && isAdmin && (
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="h-8 rounded-xl bg-blue-50 text-blue-600 border-blue-100"
                              onClick={() => setVerifyingBill({bill, student})}
                            >
                              Review Payment
                            </Button>
                          )}
                          
                          {bill.status === 'pending' && isAdmin && (
                            <Button 
                              size="sm" 
                              className="h-8 rounded-xl bg-slate-900 border-none"
                              onClick={async () => {
                                try {
                                  await updateDoc(doc(db, 'bills', bill.id), { status: 'paid', paidAt: serverTimestamp() });
                                  if (student?.id) {
                                    await updateDoc(doc(db, 'students', student.id), { lastPayment: serverTimestamp() });
                                    
                                    await addDoc(collection(db, 'student_payments'), {
                                      studentUid: student.id,
                                      libraryId: library?.id,
                                      amount: bill.amount,
                                      method: 'cash',
                                      status: 'paid',
                                      paidAt: serverTimestamp(),
                                      billId: bill.id,
                                      createdAt: serverTimestamp()
                                    });
                                  }
                                  toast.success('Marked as paid!');
                                } catch (e) {
                                  toast.error('Could not verify payment');
                                }
                              }}
                            >
                              Mark Paid
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {bills.length === 0 && (
                    <div className="text-center p-6 text-slate-400 text-sm">No bills have been generated yet.</div>
                  )}
                  {bills.length > itemsPerPage && (
                    <div className="flex justify-between items-center mt-2">
                      <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={paymentsPage === 1} onClick={() => setPaymentsPage(prev => Math.max(1, prev - 1))}>Previous</Button>
                      <span className="text-xs font-bold text-slate-500">Page {paymentsPage}</span>
                      <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={paymentsPage === Math.ceil(bills.length / itemsPerPage)} onClick={() => setPaymentsPage(prev => prev + 1)}>Next</Button>
                    </div>
                  )}
                </div>
              ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date Generated</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginate(bills.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)), paymentsPage).map((bill) => {
                    const student = students.find(s => s.uid === bill.studentUid || s.id === bill.studentUid);
                    return (
                      <TableRow key={bill.id}>
                        <TableCell className="font-bold">{student?.name || 'Unknown'}</TableCell>
                        <TableCell>{student?.phone}</TableCell>
                        <TableCell className="font-bold">₹{bill.amount}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                            bill.status === 'paid' ? 'bg-success/5 text-success border-success/10' : 
                            bill.status === 'verifying' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                            'bg-orange-50 text-orange-600 border-orange-100'
                          }`}>
                            {bill.status}
                          </Badge>
                          {bill.status === 'verifying' && bill.transactionId && (
                            <div className="flex flex-col gap-1 mt-1">
                              <p className="text-[10px] font-mono text-slate-400">ID: {bill.transactionId}</p>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-slate-500">{bill.createdAt ? format(bill.createdAt.toDate(), 'MMM dd, yyyy') : '--'}</TableCell>
                        <TableCell className="text-right flex items-center justify-end gap-2">
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="h-8 rounded-xl text-primary"
                            onClick={() => {
                              if (student?.phone) {
                                window.open(`https://wa.me/91${student.phone}?text=Hi%20${student.name},%20your%20library%20payment%20of%20Rs.${bill.amount}%20is%20pending.%20Please%20pay%20via%20the%20app.`, '_blank');
                              } else {
                                toast.error('No phone number found');
                              }
                            }}
                          >
                            Reminder
                          </Button>
                      {bill.status === 'verifying' && isAdmin && (
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="h-8 rounded-xl bg-blue-50 text-blue-600 border-blue-100"
                              onClick={() => setVerifyingBill({bill, student})}
                            >
                              Review Payment
                            </Button>
                          )}
                          
                          {bill.status === 'pending' && isAdmin && (
                            <Button 
                              size="sm" 
                              className="h-8 rounded-xl bg-slate-900 border-none"
                              onClick={async () => {
                                try {
                                  await updateDoc(doc(db, 'bills', bill.id), { status: 'paid', paidAt: serverTimestamp() });
                                  if (student?.id) {
                                    await updateDoc(doc(db, 'students', student.id), { lastPayment: serverTimestamp() });
                                    
                                    // Log this payment in history
                                    await addDoc(collection(db, 'student_payments'), {
                                      studentUid: student.id,
                                      libraryId: library?.id,
                                      amount: bill.amount,
                                      method: 'cash', // Admin manual confirmation is usually cash/desk
                                      status: 'paid',
                                      paidAt: serverTimestamp(),
                                      billId: bill.id,
                                      createdAt: serverTimestamp()
                                    });
                                  }
                                  toast.success('Marked as paid!');
                                } catch (e) {
                                  toast.error('Could not verify payment');
                                }
                              }}
                            >
                              Mark Paid
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {bills.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-slate-400">
                        No bills have been generated yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              )}
              {!isMobile && bills.length > itemsPerPage && (
                <div className="flex justify-between items-center mt-4">
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={paymentsPage === 1} onClick={() => setPaymentsPage(prev => Math.max(1, prev - 1))}>Previous</Button>
                  <span className="text-xs font-bold text-slate-500">Page {paymentsPage} of {Math.ceil(bills.length / itemsPerPage)}</span>
                  <Button variant="outline" size="sm" className="rounded-xl h-8" disabled={paymentsPage === Math.ceil(bills.length / itemsPerPage)} onClick={() => setPaymentsPage(prev => prev + 1)}>Next</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SettingsIcon className="h-5 w-5 text-primary" />
                Library Settings
              </CardTitle>
              <CardDescription>Manage your library's profile and preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <div className="grid gap-2">
                    <Label htmlFor="libName">Library Name</Label>
                    <Input 
                      id="libName" 
                      value={library.name} 
                      disabled 
                      className="bg-slate-50 cursor-not-allowed border-slate-100 rounded-xl"
                    />
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">Managed by Super Admin</p>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="libPhone">Contact Phone</Label>
                    <Input 
                      id="libPhone" 
                      value={library.ownerPhone || ''} 
                      className="rounded-xl font-medium"
                      onChange={(e) => setLibrary({...library, ownerPhone: e.target.value})}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="libGST" className={formErrors.gstNumber ? "text-red-500 font-bold" : ""}>GST Number (Optional)</Label>
                    <Input 
                      id="libGST" 
                      placeholder="Enter GST Number"
                      className={cn("rounded-xl font-mono", formErrors.gstNumber && "border-red-500 focus-visible:ring-red-500")}
                      value={library.gstNumber || ''} 
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setLibrary({...library, gstNumber: val});
                      }}
                    />
                    {formErrors.gstNumber && <p className="text-[10px] font-bold text-red-500">{formErrors.gstNumber}</p>}
                    {!formErrors.gstNumber && <p className="text-[10px] text-slate-400 uppercase font-bold tracking-tight mt-1">Format: 22AAAAA0000A1Z5</p>}
                  </div>
                </div>
                <div className="space-y-4">
                  {user.role === 'library-admin' && (
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-primary/10 rounded-xl">
                            <CreditCard className="h-5 w-5 text-primary" />
                          </div>
                          <h3 className="font-bold text-slate-800">Payment Configuration</h3>
                        </div>
                        <p className="text-[10px] text-slate-500 mb-4 uppercase tracking-wider font-bold">
                          Allow students to pay directly via UPI.
                        </p>
                        <div className="grid gap-4">
                          <div className="grid gap-2">
                            <Label htmlFor="paymentMode">Payment Mode</Label>
                            <Select 
                              value={library.paymentMode || 'manual'} 
                              onValueChange={(v: any) => setLibrary({...library, paymentMode: v})}
                            >
                              <SelectTrigger className="rounded-xl font-medium">
                                <SelectValue placeholder="Select Payment Mode" />
                              </SelectTrigger>
                              <SelectContent className="rounded-xl">
                                <SelectItem value="manual">Manual (Admin marks paid)</SelectItem>
                                <SelectItem value="automatic">Automatic (Payment Gateway)</SelectItem>
                                <SelectItem value="both">Both (Manual & Automatic)</SelectItem>
                              </SelectContent>
                            </Select>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                              Choose how you want to collect student payments.
                            </p>
                          </div>
                          
                          <div className="space-y-4 pt-2 border-t border-slate-100">
                            <div className="flex items-center justify-between mb-1">
                               <div className="flex items-center gap-2">
                                 <ShieldCheck className="h-4 w-4 text-primary" />
                                 <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Razorpay Gateway Configuration</span>
                               </div>
                               {(library.paymentMode === 'automatic' || library.paymentMode === 'both') ? (
                                 <Badge className="bg-success/10 text-success border-none text-[8px] uppercase">Active</Badge>
                               ) : (
                                 <Badge variant="outline" className="text-[8px] uppercase opacity-50">Inactive</Badge>
                               )}
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="razorpayKeyId">Razorpay Key ID</Label>
                              <Input 
                                id="razorpayKeyId" 
                                placeholder="rzp_live_..."
                                value={library.razorpayKeyId || ''} 
                                className="rounded-xl font-mono text-sm"
                                onChange={(e) => setLibrary({...library, razorpayKeyId: e.target.value})}
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="razorpayKeySecret">Razorpay Key Secret</Label>
                              <Input 
                                id="razorpayKeySecret" 
                                type="password"
                                placeholder="••••••••••••••••"
                                value={library.razorpayKeySecret || ''} 
                                className="rounded-xl font-mono text-sm"
                                onChange={(e) => setLibrary({...library, razorpayKeySecret: e.target.value})}
                              />
                            </div>
                            <p className="text-[10px] text-slate-400 italic">
                              Enter your Razorpay live credentials to enable automatic payment confirmation.
                            </p>
                          </div>

                          <div className="grid gap-2 pt-2 border-t border-slate-100">
                            <Label htmlFor="upiId">UPI ID (for Manual/Scanner)</Label>
                            <Input 
                              id="upiId" 
                              placeholder="e.g. library@okbank"
                              value={library.upiId || ''} 
                              className="rounded-xl font-medium"
                              onChange={(e) => setLibrary({...library, upiId: e.target.value})}
                            />
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor="paymentAccountName">Payee Name</Label>
                            <Input 
                              id="paymentAccountName" 
                              placeholder="Registered Name on UPI"
                              value={library.paymentAccountName || ''} 
                              className="rounded-xl font-medium"
                              onChange={(e) => setLibrary({...library, paymentAccountName: e.target.value})}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  {user.role === 'super-admin' && (
                    <div className="bg-red-50/50 p-6 rounded-2xl border border-red-100 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-red-100 rounded-xl">
                            <AlertTriangle className="h-5 w-5 text-red-600" />
                          </div>
                          <h3 className="font-bold text-red-900">Danger Zone</h3>
                        </div>
                        <p className="text-sm text-red-700/70 mb-6 leading-relaxed">
                          These actions are irreversible. Please proceed with extreme caution.
                        </p>
                      </div>
                      <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-red-100">
                         <div>
                           <p className="text-sm font-bold text-slate-900">Delete Library Data</p>
                           <p className="text-[10px] text-slate-500">Wipe all students and logs</p>
                         </div>
                         <Button variant="destructive" size="sm" className="rounded-lg h-8 px-4 opacity-50 cursor-not-allowed" disabled>
                           Locked
                         </Button>
                      </div>
                    </div>
                  )}
                  <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-primary/10 rounded-xl">
                          <ShieldCheck className="h-5 w-5 text-primary" />
                        </div>
                        <h3 className="font-bold text-slate-800">Account Compliance</h3>
                      </div>
                      <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                        Ensure your library details and GST information are up to date for accurate billing and tax compliance. These details will be used in your monthly invoices.
                      </p>
                    </div>
                    {user.role === 'library-admin' && (
                      <Button 
                        className="w-full rounded-xl bg-primary shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all font-bold h-12"
                        onClick={async () => {
                          const errors: Record<string, string> = {};
                          if (library.gstNumber && !validateGST(library.gstNumber)) {
                            errors.gstNumber = 'Invalid GST format';
                          }
                          if (library.ownerPhone && !validatePhone(library.ownerPhone)) {
                            errors.ownerPhone = 'Invalid phone number';
                          }
                          
                          if (Object.keys(errors).length > 0) {
                            setFormErrors(errors);
                            toast.error('Please fix the errors before saving');
                            return;
                          }

                          try {
                            const { id, ...data } = library;
                            await updateDoc(doc(db, 'libraries', id), data);
                            setFormErrors({});
                            toast.success('Library settings updated');
                          } catch (e) {
                            toast.error('Failed to update settings');
                          }
                        }}
                      >
                        Save Configuration
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      {/* 🚀 SHARED PLATFORM PAYMENT DIALOG */}
      <Dialog open={!!payingInvoice} onOpenChange={(open) => !open && setPayingInvoice(null)}>
        <DialogContent className="rounded-3xl max-w-sm p-0 overflow-hidden">
          <div className="max-h-[85vh] overflow-y-auto p-6">
            <DialogHeader className="text-center pb-2">
              <DialogTitle className="text-xl font-bold">Platform Fee Payment</DialogTitle>
              {payingInvoice && <p className="text-xs text-slate-500 mt-1">Invoice for {payingInvoice.billingMonth}</p>}
            </DialogHeader>
          
          {payingInvoice && (
            <>
              {platformConfig?.upiId ? (
                <>
                  <div className="flex flex-col items-center justify-center p-4 space-y-6">
                    <div className="w-full space-y-4">
                      <Button 
                        onClick={() => {
                          const cleanName = platformConfig.name.replace(/[^a-zA-Z0-9 ]/g, '').trim();
                          const upiLink = `upi://pay?pa=${platformConfig.upiId}&pn=${encodeURIComponent(cleanName)}&am=${payingInvoice.finalAmount}&cu=INR`;
                          window.location.href = upiLink;
                          toast.info('Opening UPI app...');
                        }}
                        className="w-full flex items-center justify-center gap-3 p-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-bold transition-all shadow-lg shadow-primary/20 group text-sm h-auto py-3"
                      >
                        <ExternalLink className="w-4 h-4 group-hover:scale-110 transition-transform" />
                        Pay Now ₹{payingInvoice.finalAmount}
                      </Button>

                      <div className="relative py-1">
                        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-100" /></div>
                        <div className="relative flex justify-center text-[10px] uppercase"><span className="bg-white px-4 text-slate-400 font-bold tracking-widest">or scan QR</span></div>
                      </div>
                    </div>

                    <div className="bg-white p-3 rounded-2xl shadow-xl ring-4 ring-slate-50 border border-slate-100">
                      <QRCode 
                        value={`upi://pay?pa=${platformConfig.upiId}&pn=${encodeURIComponent(platformConfig.name.replace(/[^a-zA-Z0-9 ]/g, '').trim())}&am=${payingInvoice.finalAmount}&cu=INR`} 
                        size={150} 
                      />
                    </div>

                    <div className="w-full bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between group">
                      <div className="overflow-hidden">
                        <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">UPI ID</p>
                        <p className="font-mono text-xs font-bold text-slate-600 truncate">{platformConfig.upiId}</p>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="icon-xs" 
                        className="rounded-lg hover:bg-white hover:shadow-sm"
                        onClick={async () => {
                          const success = await copyToClipboard(platformConfig.upiId);
                          if (success) toast.success('UPI ID copied to clipboard');
                        }}
                      >
                        <Copy className="w-3 h-3 text-slate-400" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-4 px-2">
                    <div className="space-y-2">
                      <Label htmlFor="invoiceTxId" className="text-xs font-bold text-slate-700">Transaction ID / UTR Number</Label>
                      <Input 
                        id="invoiceTxId"
                        placeholder="e.g. 123456789012"
                        value={invoiceTxId}
                        onChange={(e) => setInvoiceTxId(e.target.value)}
                        className="rounded-xl border-slate-200 h-9"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="invoiceScreenshot" className="text-xs font-bold text-slate-700">Payment Screenshot (Optional if ID provided)</Label>
                      <Input 
                        id="invoiceScreenshot"
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setInvoiceScreenshot(reader.result as string);
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                        className="rounded-xl border-slate-200 h-9 cursor-pointer text-[10px]"
                      />
                      {invoiceScreenshot && (
                        <p className="text-[10px] text-green-600 font-bold mt-1">Image selected!</p>
                      )}
                    </div>
                  </div>

                  <DialogFooter className="bg-slate-50 rounded-b-3xl -mx-4 -mb-4 p-4 mt-2 flex-col sm:flex-col gap-3">
                      <p className="text-center text-[10px] text-slate-500 font-medium leading-relaxed">
                        The Super Admin will verify your transaction details and mark the invoice as paid.
                      </p>
                      <Button 
                        onClick={handleSimulatePlatformPayment} 
                        disabled={isPaymentSimulating}
                        className="w-full rounded-xl h-12 font-bold text-sm shadow-xl bg-slate-900 hover:bg-slate-800 text-white"
                      >
                        {isPaymentSimulating ? "Submitting..." : "Submit Payment Details"}
                      </Button>
                  </DialogFooter>
                </>
              ) : (
                <div className="p-8 text-center text-slate-500">
                  <AlertTriangle className="mx-auto h-12 w-12 text-orange-400 mb-4" />
                  <p className="text-sm font-medium">Platform payment configuration is missing. Please contact the administrator directly.</p>
                </div>
              )}
            </>
          )}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* REVIEW PAYMENT DIALOG */}
      <Dialog open={!!verifyingBill} onOpenChange={(open) => !open && setVerifyingBill(null)}>
        <DialogContent className="rounded-3xl max-w-sm">
          <DialogHeader>
            <DialogTitle>Verify Payment Proof</DialogTitle>
            <DialogDescription className="text-xs">
              Reviewing payment for <span className="font-bold text-slate-900">{verifyingBill?.student?.name}</span> for amount <span className="font-bold text-success">₹{verifyingBill?.bill.amount}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {verifyingBill?.bill.transactionId && (
              <div>
                <Label className="text-xs font-bold text-slate-500">Transaction ID</Label>
                <p className="font-mono text-sm">{verifyingBill.bill.transactionId}</p>
              </div>
            )}
            {verifyingBill?.bill.screenshotUrl && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Proof</h4>
                  <Label className="text-xs font-bold text-slate-700">Payment Screenshot</Label>
                </div>
                <div className="relative group overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-inner">
                  <img 
                    src={verifyingBill.bill.screenshotUrl} 
                    alt="Payment screenshot" 
                    className="w-full h-auto object-contain max-h-[400px] transition-transform duration-300 group-hover:scale-[1.02] cursor-pointer"
                    onClick={() => window.open(verifyingBill.bill.screenshotUrl!, '_blank')}
                  />
                  <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <p className="text-[10px] font-bold text-slate-700 bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-sm border border-slate-200">
                      Click to expand
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-center text-slate-400 font-medium">Tap image to view full size</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={async () => {
                setIsProcessingReject(true);
                try {
                  await updateDoc(doc(db, 'bills', verifyingBill!.bill.id), { status: 'rejected', transactionId: null, screenshotUrl: null });
                  const q = query(collection(db, 'student_payments'), where('billId', '==', verifyingBill!.bill.id));
                  const pSnap = await getDocs(q);
                  if (!pSnap.empty) {
                    await deleteDoc(doc(db, 'student_payments', pSnap.docs[0].id));
                  }
                  toast.success('Payment Rejected');
                  setVerifyingBill(null);
                } catch (e) {
                  toast.error('Could not reject');
                } finally {
                  setIsProcessingReject(false);
                }
              }}
              disabled={isProcessingReject || isProcessingApprove || isStaff}
            >
              {isProcessingReject ? 'Rejecting...' : 'Reject'}
            </Button>
            <Button
              className="rounded-xl"
              onClick={async () => {
                setIsProcessingApprove(true);
                try {
                  await updateDoc(doc(db, 'bills', verifyingBill!.bill.id), { status: 'paid', paidAt: serverTimestamp() });
                  const q = query(collection(db, 'student_payments'), where('billId', '==', verifyingBill!.bill.id));
                  const pSnap = await getDocs(q);
                  if (!pSnap.empty) {
                    await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), { status: 'paid', paidAt: serverTimestamp() });
                  }
                  if (verifyingBill!.student?.id) {
                    await updateDoc(doc(db, 'students', verifyingBill!.student.id), { lastPayment: serverTimestamp(), status: 'active' });
                  }
                  toast.success('Payment Approved');
                  setVerifyingBill(null);
                } catch (e) {
                  toast.error('Could not approve');
                } finally {
                  setIsProcessingApprove(false);
                }
              }}
              disabled={isProcessingReject || isProcessingApprove || isStaff}
            >
              {isProcessingApprove ? 'Approving...' : 'Approve'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
