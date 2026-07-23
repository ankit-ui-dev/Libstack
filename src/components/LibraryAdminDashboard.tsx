import { useState, useEffect, useRef, useContext } from 'react';
import { ThemeContext } from '../App';
import { themes } from '../constants';
import { useMediaQuery } from '../hooks/use-media-query';

import { db, secondaryAuth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, onSnapshot, query, where, doc, updateDoc, addDoc, serverTimestamp, getDocs, deleteDoc, setDoc, getDoc, deleteField } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Pagination } from './Pagination';
import { Library, Student, UserProfile, AttendanceLog, PaymentRecord, Inquiry, Bill, Invoice, DiscountRequest, Expense } from '../types';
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
  Mail,
  Calendar,
  Trash2, UserMinus, UserCheck,
  Copy,
  ExternalLink,
  Filter,
  MoreVertical,
  CheckCircle,
  Download,
  Eye as EyeIcon,
  Edit,
  Edit2,
  Ban,
  User,
  Settings as SettingsIcon,
  ShieldCheck,
  Receipt,
  FileText,
  AlertTriangle,
  LogOut,
  Loader2,
  IndianRupee,
  TrendingDown,
  Wallet,
  Calculator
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
  differenceInMinutes,
  differenceInDays,
  subDays
} from 'date-fns';
import { Html5QrcodeScanner } from 'html5-qrcode';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cn, validatePhone, validateGST, validateEmail, copyToClipboard, formatDuration } from '../lib/utils';

export function LibraryAdminDashboard({ 
  user, 
  activeTab: propActiveTab, 
  onTabChange,
  targetId
}: { 
  user: UserProfile; 
  activeTab?: string; 
  onTabChange?: (tab: string) => void; 
  targetId?: string;
}) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [myInvoices, setMyInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  
  const [activeTab, setActiveTab] = useState('overview');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const isAdmin = user.role === 'library-admin';
  const isStaff = user.role === 'library-staff';
  const canManagePayments = isAdmin || isStaff;

  useEffect(() => {
    if (propActiveTab) {
      const tabMap: Record<string, string> = {
        'dashboard': 'overview',
        'students': 'students_group',
        'seats': 'students_group',
        'attendance': 'students_group',
        'payments': 'payments',
        'staff': 'office_group',
        'followups': 'inquiry_group',
        'inquiries': 'inquiry_group',
        'settings': 'office_group'
      };
      
      const targetTab = tabMap[propActiveTab] || 'overview';
      setActiveTab(targetTab);
      
      // Update sub-tabs if explicitly navigated from parent
      if (propActiveTab === 'students') setStudentSubTab('people');
      if (propActiveTab === 'seats') setStudentSubTab('seats');
      if (propActiveTab === 'attendance') setStudentSubTab('attendance');
      if (propActiveTab === 'inquiries') setInquirySubTab('inquiries');
      if (propActiveTab === 'followups') setInquirySubTab('followups');
      if (propActiveTab === 'payments') setExpenseSubTab('platform_fees');
      if (propActiveTab === 'staff') setOfficeSubTab('staff');
      if (propActiveTab === 'settings') setOfficeSubTab('settings');
    }
  }, [propActiveTab]);

  useEffect(() => {
    if (targetId && inquiries.length > 0) {
      const targetInq = inquiries.find(i => i.id === targetId);
      if (targetInq) {
        setInquiryActionModal({
          open: true,
          type: 'view_history',
          inquiry: targetInq
        });
      }
    }
  }, [targetId, inquiries]);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setFormErrors({});
    if (onTabChange) {
      const viewMap: Record<string, string> = {
        'overview': 'dashboard',
        'students_group': studentSubTab === 'people' ? 'students' : studentSubTab,
        'inquiry_group': inquirySubTab,
        'payments': 'payments',
        'office_group': officeSubTab
      };
      onTabChange(viewMap[value] || 'dashboard');
    }
  };

  useEffect(() => {
    if (targetId && bills.length > 0) {
      const billToVerify = bills.find(b => b.id === targetId);
      if (billToVerify) {
        const student = students.find(s => s.uid === billToVerify.studentUid || s.id === billToVerify.studentUid);
        if (student) {
          setVerifyingBill({ bill: billToVerify, student });
        }
      }
    }
  }, [targetId, bills, students]);

  useEffect(() => {
    if (targetId && myInvoices.length > 0) {
      const matchedInvoice = myInvoices.find(inv => inv.id === targetId);
      if (matchedInvoice) {
        setPayingInvoice(matchedInvoice);
      }
    }
  }, [targetId, myInvoices]);

  useEffect(() => {
    if (students.length > 0 && library) {
      checkExpiryAndNotify();
    }
  }, [students, library]);

  const checkExpiryAndNotify = async () => {
    try {
      for (const student of students) {
          if (student.status !== 'active') continue;
          const expiry = toJSDate(student.expiryDate);
          if (!expiry) continue;
          
          const diff = differenceInDays(expiry, new Date());
          
          if (diff === 3) {
              const q = query(collection(db, 'notifications'), 
                  where('user_uid', '==', user.uid),
                  where('title', '==', `Expiry Reminder: ${student.name}`),
                  where('created_at', '>=', startOfToday())
              );
              const snap = await getDocs(q);
              if (snap.empty) {
                  await addDoc(collection(db, 'notifications'), {
                      user_uid: user.uid,
                      title: `Expiry Reminder: ${student.name}`,
                      message: `${student.name}'s membership is expiring in 3 days.`,
                      type: 'reminder',
                      read: false,
                      created_at: serverTimestamp()
                  });
              }
          }
      }
    } catch (err) {
      console.error("checkExpiryAndNotify error:", err);
    }
  };

  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [isAddingInquiry, setIsAddingInquiry] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingStudent, setEditingStudent] = useState<(Student & { amount?: number, paymentMethod?: 'cash' | 'online', paymentStatus?: 'pending' | 'paid', startDate?: string, planDuration?: '6h' | '12h' | '24h' }) | null>(null);
  const [newStaff, setNewStaff] = useState({ name: '', email: '', role: 'library-staff' as 'library-staff' });
  const [studentToDisable, setStudentToDisable] = useState<Student | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<UserProfile | null>(null);
  const [editingStaff, setEditingStaff] = useState<UserProfile | null>(null);
  const [staffEmailError, setStaffEmailError] = useState<string | null>(null);
  const [newStudent, setNewStudent] = useState({ 
    name: '', 
    email: '', 
    phone: '', 
    planType: 'custom_date' as 'monthly' | 'weekly' | 'quarterly' | 'daily' | 'custom_date', 
    seatNumber: 0,
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
    baseAmount: '' as string | number,
    discountType: 'flat' as 'flat' | 'percent',
    discountValue: '' as string | number,
    amount: '' as string | number,
    paymentMethod: '' as '' | 'cash' | 'online',
    paymentStatus: 'pending' as 'pending' | 'paid',
    planDuration: '6h' as '6h' | '12h' | '24h'
  });
  const [newInquiry, setNewInquiry] = useState<{name: string, phone: string, source: string, followUpDate?: Date}>({ name: '', phone: '', source: 'walk-in' });
  const [inquiryFilter, setInquiryFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'all' | 'pending' | 'converted' | 'rejected'>('pending');
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceStatusFilter, setAttendanceStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [attendanceDate, setAttendanceDate] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [platformConfig, setPlatformConfig] = useState<{ upiId: string, name: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'paid' | 'verifying'>('all');
  const [remindingStudentId, setRemindingStudentId] = useState<string | null>(null);
  const [renewingStudent, setRenewingStudent] = useState<Student | null>(null);
  const [renewalForm, setRenewalForm] = useState({ startDate: '', endDate: '', amount: 0, discount: 0, paymentStatus: 'pending', paymentMethod: 'cash' });
  const [updatingInquiryId, setUpdatingInquiryId] = useState<string | null>(null);
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const [isProcessingApprove, setIsProcessingApprove] = useState(false);
  const [isProcessingReject, setIsProcessingReject] = useState(false);
  const [verifyingBill, setVerifyingBill] = useState<{bill: Bill, student: Student} | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDisabling, setIsDisabling] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [invoiceTxId, setInvoiceTxId] = useState('');
  const [invoiceScreenshot, setInvoiceScreenshot] = useState<string | null>(null);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isPaymentSimulating, setIsPaymentSimulating] = useState(false);
  const [convertingInquiryId, setConvertingInquiryId] = useState<string | null>(null);
  const [lastProcessedTime, setLastProcessedTime] = useState<Record<string, number>>({});
  const isProcessingRef = useRef(false);

  const [overtimePage, setOvertimePage] = useState(1);
  const overtimePageLimit = 5;

  const isMobile = useMediaQuery("(max-width: 1023px)");
  const activeStudentsList = students.filter(s => s.status !== 'disabled');
  const disabledStudents = students.filter(s => s.status === 'disabled');

  // Pagination states
  const [peoplePage, setPeoplePage] = useState(1);
  const [peoplePageSize, setPeoplePageSize] = useState(10);

  const [attendancePage, setAttendancePage] = useState(1);
  const [attendancePageSize, setAttendancePageSize] = useState(10);

  const [inquiriesPage, setInquiriesPage] = useState(1);
  const [inquiriesPageSize, setInquiriesPageSize] = useState(10);

  const [followupsPage, setFollowupsPage] = useState(1);
  const [followupsPageSize, setFollowupsPageSize] = useState(10);

  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(10);

  const [staffPage, setStaffPage] = useState(1);
  const [staffPageSize, setStaffPageSize] = useState(10);

  const [invoicesPage, setInvoicesPage] = useState(1);
  const [invoicesPageSize, setInvoicesPageSize] = useState(10);

  const [expensesPage, setExpensesPage] = useState(1);
  const [expensesPageSize, setExpensesPageSize] = useState(10);
  const [expenseSubTab, setExpenseSubTab] = useState('platform_revenue');
  const [reportDate, setReportDate] = useState(format(new Date(), 'yyyy-MM'));
  const [studentSubTab, setStudentSubTab] = useState('people');
  const [inquirySubTab, setInquirySubTab] = useState('inquiries');
  const [officeSubTab, setOfficeSubTab] = useState('staff');
  const [expiryDaysFilter, setExpiryDaysFilter] = useState(3);

  const [inquiryActionModal, setInquiryActionModal] = useState<{
    open: boolean;
    type: 'follow_up' | 'convert' | 'reject' | 'view_history';
    inquiry: Inquiry | null;
  }>({ 
    open: false, 
    type: 'follow_up', 
    inquiry: null 
  });
  const [followUpChoice, setFollowUpChoice] = useState<'joined' | 'reschedule' | 'not_interested' | null>(null);
  const [actionComment, setActionComment] = useState('');
  const [actionFollowUpDate, setActionFollowUpDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  const roundVal = (v: number | undefined | null) => Math.round(Number(v || 0));

  const toJSDate = (date: any): Date | null => {
    if (!date) return null;
    if (date.toDate && typeof date.toDate === 'function') return date.toDate();
    if (date instanceof Date) return date;
    if (typeof date === 'string' || typeof date === 'number') return new Date(date);
    return null;
  };

  const formatForInput = (dateValue: any): string => {
    if (!dateValue) return '';
    const d = toJSDate(dateValue);
    return d ? d.toISOString().split('T')[0] : '';
  };

  const paginate = (array: any[], page: number, pageSize = 10) => {
    return array.slice((page - 1) * pageSize, page * pageSize);
  };


  const downloadInvoicePDF = (invoice: Invoice, library: Library) => {
    if (user.role !== 'library-admin' && user.role !== 'library-staff' && user.role !== 'super-admin') {
      toast.error('Unauthorized');
      return;
    }
    try {
      const doc = new jsPDF();
      
      // Top section: Two columns
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('INVOICE', 20, 20);

      // Left Column (Invoice)
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Invoice ID: ${invoice.id}`, 20, 30);
      doc.text(`Invoice Date: ${format(toJSDate(new Date())!, 'dd MMM yyyy')}`, 20, 35);
      doc.text(`Due Date: ${format(addMonths(toJSDate(new Date())!, 1), 'dd MMM yyyy')}`, 20, 40);

      // Right Column (Receiver)
      doc.setFontSize(10);
      doc.text('Bill To:', 120, 20);
      doc.setFont('helvetica', 'bold');
      doc.text(`${library.ownerName || 'N/A'}`, 120, 25);
      doc.setFont('helvetica', 'normal');
      doc.text(`${library.name}`, 120, 30);
      doc.text(`${library.address}`, 120, 35);
      
      // Table
      autoTable(doc, {
        startY: 60,
        head: [['Description', 'Quantity', 'Rate', 'Amount']],
        body: [
          ['Platform Fee (Active Students)', Number(invoice.activeStudentCount || 0).toFixed(2).replace(/\.00$/, ''), `₹${Number(invoice.costPerStudent || 0)}`, `₹${Number(invoice.totalAmount || 0).toFixed(2)}`],
          ['Discount', '-', library.discountType === 'percent' ? `${Number(library.discountValue || 0)}%` : `₹${Number(library.discountValue || 0)}`, `- ₹${Number(invoice.discountAmount || 0).toFixed(2)}`],
          ['Subtotal', '', '', `₹${(Number(invoice.totalAmount || 0) - Number(invoice.discountAmount || 0)).toFixed(2)}`],
          [`GST (${Number(invoice.gstPercentage || 0)}%)`, '', '', `₹${Number(invoice.gstAmount || 0).toFixed(2)}`],
          ['Grand Total', '', '', `₹${Number(invoice.finalAmount || 0).toFixed(2)}`], // Grand Total inside
        ],
        columnStyles: {
            3: { halign: 'right' } // Amount column right aligned
        },
        headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold' },
        didParseCell: function(data: any) {
            if (data.row.index === 4) { // Grand Total row
                data.cell.styles.fontStyle = 'bold';
            }
        }
      });

      const finalY = (doc as any).lastAutoTable.finalY + 10;
      doc.setFontSize(10);
      doc.text('Kindly pay within 10 days to avoid account suspension.', 20, finalY);

      doc.save(`Invoice_${library.name.replace(/\s+/g, '_')}_${invoice.billingMonth.replace(/\s+/g, '_')}.pdf`);
      toast.success('Invoice downloaded!');
    } catch (e: any) {
      console.error("PDF Download error:", e);
      toast.error('Failed to generate PDF: ' + e.message);
    }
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
    let unsub: (() => void) | undefined;

    const initLibrary = async () => {
      try {
        if (!user.libraryId && user.role === 'library-admin') {
          // Find library owned by this user
          const q = query(collection(db, 'libraries'), where('ownerUid', '==', user.uid));
          const snap = await getDocs(q);
          if (!snap.empty) {
            setLibrary({ id: snap.docs[0].id, ...snap.docs[0].data() } as Library);
          }
        } else if (user.libraryId) {
          unsub = onSnapshot(doc(db, 'libraries', user.libraryId), (docSnap) => {
            if (docSnap.exists()) {
              setLibrary({ id: docSnap.id, ...docSnap.data() } as Library);
            }
          }, (err) => {
            console.error("Library listener error:", err);
            handleFirestoreError(err, OperationType.GET, `libraries/${user.libraryId}`, false);
          });
        }
      } catch (err) {
        console.error("initLibrary error:", err);
      }
    };

    initLibrary().catch(err => console.error("initLibrary error in useEffect:", err));

    return () => {
      if (unsub) unsub();
    };
  }, [user.uid, user.libraryId]);

  useEffect(() => {
    if (!library) return;

    const qStudents = query(collection(db, 'students'), where('libraryId', '==', library.id));
    const unsubStudents = onSnapshot(qStudents, (snap) => {
      setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() } as Student)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'students', false);
    });

    const qStaff = query(collection(db, 'users'), where('libraryId', '==', library.id), where('role', '==', 'library-staff'));
    const unsubStaff = onSnapshot(qStaff, (snap) => {
      setStaff(snap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'users-staff', false);
    });

    const qAttendance = query(collection(db, 'attendance_logs'), where('libraryId', '==', library.id));
    const unsubAttendance = onSnapshot(qAttendance, (snap) => {
      setAttendance(snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceLog)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'attendance_logs', false);
    });

    const qInquiries = query(collection(db, 'inquiries'), where('libraryId', '==', library.id));
    const unsubInquiries = onSnapshot(qInquiries, (snap) => {
      setInquiries(snap.docs.map(d => ({ id: d.id, ...d.data() } as Inquiry)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'inquiries', false);
    });

    const qBills = query(collection(db, 'bills'), where('libraryId', '==', library.id));
    const unsubBills = onSnapshot(qBills, (snap) => {
      setBills(snap.docs.map(d => ({ id: d.id, ...d.data() } as Bill)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'bills', false);
    });

    const qInvoices = query(collection(db, 'invoices'), where('libraryId', '==', library.id));
    const unsubInvoices = onSnapshot(qInvoices, (snap) => {
      setMyInvoices(snap.docs.map(d => ({ id: d.id, ...d.data() } as Invoice)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'invoices', false);
    });

    const qExpenses = query(collection(db, 'expenses'), where('libraryId', '==', library.id));
    const unsubExpenses = onSnapshot(qExpenses, (snap) => {
      setExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() } as Expense)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'expenses', false);
    });

    const unsubConfig = onSnapshot(doc(db, 'platform_config', 'main'), (docSnap) => {
      if (docSnap.exists()) {
        setPlatformConfig(docSnap.data() as { upiId: string, name: string });
      }
    }, (err) => {
      console.error("Platform config listener error:", err);
    });

    return () => {
      unsubConfig();
      unsubStudents();
      unsubStaff();
      unsubAttendance();
      unsubInquiries();
      unsubBills();
      unsubInvoices();
      unsubExpenses();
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
      const billRef = await addDoc(collection(db, 'bills'), {
        studentUid: newStudentUid,
        libraryId: library.id,
        amount: Number(newStudent.amount),
        status: newStudent.paymentStatus,
        billingMonth: currentMonthLabel,
        createdAt: serverTimestamp(),
        paidAt: newStudent.paymentStatus === 'paid' ? serverTimestamp() : null,
      });

      await addDoc(collection(db, 'student_payments'), {
        studentUid: newStudentUid,
        libraryId: library.id,
        amount: Number(newStudent.amount),
        method: newStudent.paymentMethod,
        status: newStudent.paymentStatus,
        billId: billRef.id,
        paidAt: newStudent.paymentStatus === 'paid' ? serverTimestamp() : null,
        createdAt: serverTimestamp()
      });

      await logAction('ADD_STUDENT', { studentId: newStudentUid, name: newStudent.name });
      
      if (convertingInquiryId) {
        await updateDoc(doc(db, 'inquiries', convertingInquiryId), {
          status: 'converted'
        });
        setConvertingInquiryId(null);
      }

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
        planType: 'custom_date', 
        seatNumber: 0, 
        startDate: format(new Date(), 'yyyy-MM-dd'),
        endDate: format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
        baseAmount: '',
        discountType: 'flat',
        discountValue: '',
        amount: '',
        paymentMethod: '',
        paymentStatus: 'pending',
        planDuration: '6h'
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

  useEffect(() => {
    if (newStaff.email && newStaff.email.includes('@') && newStaff.email.includes('.')) {
      const checkEmail = async () => {
        const q = query(collection(db, 'users'), where('email', '==', newStaff.email.trim()));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const u = snap.docs[0].data() as UserProfile;
          if (u.libraryId && u.libraryId !== library?.id && u.role === 'library-staff') {
            setStaffEmailError("This staff account is already assigned to another library. A staff member can only belong to one active library at a time. Please ask the current library administrator to remove the staff before assigning them to another library.");
          } else {
            setStaffEmailError(null);
          }
        } else {
          setStaffEmailError(null);
        }
      };
      checkEmail().catch(err => console.error("checkEmail error:", err));
    } else {
      setStaffEmailError(null);
    }
  }, [newStaff.email, library?.id]);

  const handleAddStaff = async () => {
    if (!library) return;
    if (!newStaff.name.trim() || !newStaff.email.trim()) {
      toast.error('Please fill all required fields');
      return;
    }
    
    setIsSubmitting(true);
    try {
      // Check if user already exists in Firestore
      const userQ = query(collection(db, 'users'), where('email', '==', newStaff.email.trim()));
      const userSnap = await getDocs(userQ);
      
      if (!userSnap.empty) {
        const existingUser = userSnap.docs[0].data() as UserProfile;
        const existingUserId = userSnap.docs[0].id;

        if (existingUser.libraryId === library.id) {
          toast.error('This staff is already registered with your library');
          setIsSubmitting(false);
          return;
        }

        // Case B: Email exists and is assigned to another library
        if (existingUser.libraryId && existingUser.role === 'library-staff') {
           toast.error('This staff account is already assigned to another library. A staff member can only belong to one active library at a time. Please ask the current library administrator to remove the staff before assigning them to another library.');
           setIsSubmitting(false);
           return;
        }

        // Case C: Email exists but is NOT assigned to any library (released)
        await updateDoc(doc(db, 'users', existingUserId), {
          libraryId: library.id,
          role: newStaff.role,
          accountStatus: 'active',
          approvalStatus: 'approved',
          updatedAt: serverTimestamp()
        });
        
        await logAction('ADD_STAFF_REASSIGN', { staffUid: existingUserId, name: existingUser.name });
        
        toast.success('Existing staff account reassigned to your library!');
        setIsAddingStaff(false);
        setNewStaff({ name: '', email: '', role: 'library-staff' });
        setIsSubmitting(false);
        return;
      }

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
        accountStatus: 'active',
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

  const handleUpdateStaff = async () => {
    if (!editingStaff) return;
    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'users', editingStaff.uid), {
        name: editingStaff.name,
        role: editingStaff.role
      });
      toast.success('Staff updated successfully');
      setEditingStaff(null);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, 'users-staff');
      toast.error('Failed to update staff');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStaffStatus = async (staffMember: UserProfile) => {
    const newStatus = staffMember.approvalStatus === 'disabled' ? 'approved' : 'disabled';
    try {
      await updateDoc(doc(db, 'users', staffMember.uid), {
        approvalStatus: newStatus
      });
      toast.success(`Staff ${newStatus === 'approved' ? 'enabled' : 'disabled'} successfully`);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, 'users-staff-status');
      toast.error('Failed to update staff status');
    }
  };

  const handleSendReminderAll = async () => {
    const expiringStudents = activeStudentsList.filter(s => {
      const daysLeft = toJSDate(s.expiryDate) ? differenceInDays(toJSDate(s.expiryDate)!, new Date()) : -1;
      return daysLeft >= 0 && daysLeft <= expiryDaysFilter;
    });

    if (expiringStudents.length === 0) {
      toast.error('No students found to remind in this period');
      return;
    }

    if (!confirm(`Are you sure you want to send reminders to ${expiringStudents.length} students?`)) return;

    try {
      setIsProcessing(true);
      for (const student of expiringStudents) {
        await addDoc(collection(db, 'notifications'), {
          user_uid: student.id || student.uid,
          title: 'Membership Expiry Reminder',
          message: `Your membership at ${library?.name} is expiring soon (within ${expiryDaysFilter} days). Please renew it to continue using our services.`,
          type: 'reminder',
          created_at: serverTimestamp(),
          read: false
        });
      }
      toast.success(`Reminders sent to ${expiringStudents.length} students`);
    } catch (e) {
      toast.error('Failed to send reminders');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSendReminder = async (student: Student) => {
    const studentId = student.id || student.uid || '';
    if (!studentId) return;
    setRemindingStudentId(studentId);
    try {
      await addDoc(collection(db, 'notifications'), {
        user_uid: studentId,
        title: 'Membership Expiry Reminder',
        message: `Your membership at ${library?.name} is expiring soon. Please renew it to continue using the services.`,
        type: 'reminder',
        created_at: serverTimestamp(),
        read: false
      });
      toast.success(`Reminder sent to ${student.name}`);
    } catch (e) {
      toast.error('Failed to send reminder');
    } finally {
      setRemindingStudentId(null);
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

        // Check if bill already exists (any status) for this month OR is pending/rejected
        const hasBill = bills.some(b => 
          (b.studentUid === student.id || b.studentUid === student.uid) && 
          (b.billingMonth === currentMonthLabel || 
           (b.createdAt && toJSDate(b.createdAt) && isSameMonth(toJSDate(b.createdAt)!, new Date())) ||
           b.status === 'pending' || b.status === 'rejected')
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

          // Notify student
          await addDoc(collection(db, 'notifications'), {
            user_uid: student.id || student.uid,
            title: 'Monthly Bill Generated',
            message: `Please pay your bill.`,
            type: 'bill',
            created_at: serverTimestamp(),
            read: false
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

  const handleBatchRenewAllDue = async () => {
    if (!library || !confirm('Are you sure you want to generate renewal bills for all students whose membership has expired?')) return;
    setIsProcessing(true);
    let createdCount = 0;
    try {
        for (const student of students) {
            const expiry = toJSDate(student.expiryDate);
            if (expiry && expiry <= new Date()) {
                // Check if pending bill already exists
                const existingBill = bills.find(b => 
                  (b.studentUid === student.id || b.studentUid === student.uid) && 
                  (b.status === 'pending' || b.status === 'rejected')
                );
                
                if (existingBill) {
                  // Update existing instead of creating duplicate
                  await updateDoc(doc(db, 'bills', existingBill.id), {
                    amount: student.amount || 0,
                    status: 'pending',
                    transactionId: null,
                    screenshotUrl: null,
                    createdAt: serverTimestamp(),
                    isRenewal: true
                  });
                } else {
                  await addDoc(collection(db, 'bills'), {
                      studentUid: student.id || student.uid,
                      libraryId: library.id,
                      amount: student.amount || 0,
                      status: 'pending',
                      billingMonth: format(new Date(), 'MMMM yyyy'),
                      createdAt: serverTimestamp(),
                      isRenewal: true
                  });
                }

                // Notify student
                await addDoc(collection(db, 'notifications'), {
                    user_uid: student.id || student.uid,
                    title: 'Membership Expired',
                    message: 'Please pay your renewal bill.',
                    type: 'bill',
                    created_at: serverTimestamp(),
                    read: false
                });
                createdCount++;
            }
        }
        toast.success(`Generated/updated bills for ${createdCount} expired students.`);
    } catch (e) {
        toast.error('Failed to batch generate renewal bills');
    } finally {
        setIsProcessing(false);
    }
  };

  const openRenewalForm = (student: Student) => {
    if (!library) return;
    
    const isExpired = student.status === 'expired' || (student.expiryDate && toJSDate(student.expiryDate) < new Date());
    if (!isExpired) {
        if (!confirm('Student is still active. Do you want to renew/create an advance invoice?')) {
            return;
        }
    }
    
    // Default dates
    const startDate = student.expiryDate ? toJSDate(student.expiryDate) : new Date();
    // if expired long ago, maybe start date should be today? The admin can change it anyway.
    
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + 1);
    
    setRenewalForm({
      startDate: format(startDate, 'yyyy-MM-dd'),
      endDate: format(endDate, 'yyyy-MM-dd'),
      amount: student.amount || 0,
      discount: 0,
      paymentStatus: 'pending',
      paymentMethod: 'cash'
    });
    setRenewingStudent(student);
  };

  const submitRenewalForm = async () => {
    if (!library || !renewingStudent) return;
    setIsProcessing(true);
    
    try {
      const payableAmount = Math.max(0, renewalForm.amount - renewalForm.discount);
      const startDate = new Date(renewalForm.startDate);
      const endDate = new Date(renewalForm.endDate);
      
      const existingBill = bills.find(b => 
        (b.studentUid === renewingStudent.id || b.studentUid === renewingStudent.uid) && 
        (b.status === 'pending' || b.status === 'rejected')
      );

      const billData = {
        studentUid: renewingStudent.id || renewingStudent.uid,
        libraryId: library.id,
        amount: payableAmount,
        status: renewalForm.paymentStatus,
        billingMonth: format(startDate, 'MMMM yyyy'),
        paidAt: renewalForm.paymentStatus === 'paid' ? serverTimestamp() : null,
        isRenewal: true,
      };

      let currentBillId = '';

      if (existingBill) {
        await updateDoc(doc(db, 'bills', existingBill.id), {
          ...billData,
          transactionId: null,
          screenshotUrl: null,
          updatedAt: serverTimestamp()
        });
        currentBillId = existingBill.id;
        toast.success(`Existing pending bill updated for ${renewingStudent.name}`);
      } else {
        const billRef = await addDoc(collection(db, 'bills'), {
          ...billData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        currentBillId = billRef.id;
        toast.success(`Renewal bill generated for ${renewingStudent.name}`);
      }
      
      // Update student expiry date and status immediately if paid
      const studentUpdateData: any = {
        expiryDate: endDate,
        joiningDate: startDate // Sometimes they update joining date on renewal to align? Actually better just update expiryDate
      };
      
      if (renewalForm.paymentStatus === 'paid') {
        studentUpdateData.paymentStatus = 'paid';
        studentUpdateData.status = 'active';
        studentUpdateData.lastPayment = serverTimestamp();
        
        // Check for existing payment
        const qP = query(collection(db, 'student_payments'), where('billId', '==', currentBillId));
        const pSnap = await getDocs(qP);
        if (!pSnap.empty) {
          await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {
            amount: payableAmount,
            method: renewalForm.paymentMethod,
            status: 'paid',
            paidAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        } else {
          await addDoc(collection(db, 'student_payments'), {
            studentUid: renewingStudent.id || renewingStudent.uid,
            libraryId: library.id,
            amount: payableAmount,
            method: renewalForm.paymentMethod,
            status: 'paid',
            paidAt: serverTimestamp(),
            billId: currentBillId,
            createdAt: serverTimestamp()
          });
        }
      }
      
      await updateDoc(doc(db, 'students', renewingStudent.id), studentUpdateData);

      // Notify student
      await addDoc(collection(db, 'notifications'), {
        user_uid: renewingStudent.id || renewingStudent.uid,
        title: 'New Bill Generated',
        message: renewalForm.paymentStatus === 'paid' ? 'Your membership has been renewed.' : 'Please pay your renewal bill.',
        type: 'bill',
        created_at: serverTimestamp(),
        read: false
      });
      
      setRenewingStudent(null);
    } catch (e) {
      console.error(e);
      toast.error('Failed to process renewal');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDisableStudent = async () => {
    if (!studentToDisable) return;
    setIsDisabling(true);
    try {
      const studentId = studentToDisable.id;
      const studentName = studentToDisable.name;
      await updateDoc(doc(db, 'students', studentId), { status: 'disabled' });
      await logAction('DISABLE_STUDENT', { studentId, name: studentName });
      setStudentToDisable(null);
      toast.success('Student disabled');
    } catch (error) {
      toast.error('Failed to disable student');
    } finally {
      setIsDisabling(false);
    }
  };

  const handleEnableStudent = async (student: Student) => {
    try {
      await updateDoc(doc(db, 'students', student.id), { status: 'active' });
      await logAction('ENABLE_STUDENT', { studentId: student.id, name: student.name });
      toast.success('Student enabled');
    } catch (error) {
      toast.error('Failed to enable student');
    }
  };

  const handleDeleteStaff = async () => {
    if (!staffToDelete) return;
    setIsDeleting(true);
    try {
      const staffUid = staffToDelete.uid;
      const staffName = staffToDelete.name;
      // Library admin can only release library staff
      if (!isAdmin) {
        toast.error('Access Denied: Only Library Admins can remove staff');
        setIsDeleting(false);
        return;
      }
      
      // Update staff doc instead of deleting
      await updateDoc(doc(db, 'users', staffUid), {
        libraryId: deleteField(),
        accountStatus: 'released',
        approvalStatus: 'disabled',
        updatedAt: serverTimestamp()
      });

      await logAction('RELEASE_STAFF', { staffUid, name: staffName });
      setStaffToDelete(null);
      toast.success('Staff removed successfully');
    } catch (error) {
      toast.error('Failed to remove staff');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUpdateStudent = async () => {
    if (!editingStudent) return;
    if (!validateStudentForm(editingStudent as any)) return;
    setIsSubmitting(true);
    try {
      const { id, amount, paymentMethod, paymentStatus, startDate, uid, studentCustomId, joiningDate, expiryDate, ...restData } = editingStudent;
      
      const updateData: any = { ...restData };
      
      if (joiningDate) {
        updateData.joiningDate = toJSDate(joiningDate);
      }
      if (expiryDate) {
        updateData.expiryDate = toJSDate(expiryDate);
      }
      
      if (paymentStatus) {
        updateData.paymentStatus = paymentStatus;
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
           (b.createdAt && toJSDate(b.createdAt) && isSameMonth(toJSDate(b.createdAt)!, new Date())))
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
            const qP = query(collection(db, 'student_payments'), where('billId', '==', existingBill.id));
            const pSnap = await getDocs(qP);
            if (!pSnap.empty) {
              await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {
                amount: amount,
                method: paymentMethod || 'cash',
                status: 'paid',
                paidAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            } else {
              await addDoc(collection(db, 'student_payments'), {
                studentUid: id,
                libraryId: library?.id,
                amount: amount,
                method: paymentMethod || 'cash',
                status: 'paid',
                paidAt: serverTimestamp(),
                billId: existingBill.id,
                createdAt: serverTimestamp()
              });
            }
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
            const qP = query(collection(db, 'student_payments'), where('billId', '==', billRef.id));
            const pSnap = await getDocs(qP);
            if (!pSnap.empty) {
              await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {
                amount: amount,
                method: paymentMethod || 'cash',
                status: 'paid',
                paidAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            } else {
              await addDoc(collection(db, 'student_payments'), {
                studentUid: id,
                libraryId: library?.id,
                amount: amount,
                method: paymentMethod || 'cash',
                status: 'paid',
                paidAt: serverTimestamp(),
                billId: billRef.id,
                createdAt: serverTimestamp()
              });
            }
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
    } finally {
      setIsSubmitting(false);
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

    setIsSubmitting(true);
    try {
      const inquiryRef = await addDoc(collection(db, 'inquiries'), {
        ...newInquiry,
        libraryId: library.id,
        createdAt: serverTimestamp(),
        status: 'pending',
        followUpDate: newInquiry.followUpDate ? newInquiry.followUpDate : null,
        history: [{
          date: new Date(),
          comment: 'Inquiry created',
          type: 'create'
        }]
      });

      // Send notification to assigned admin/staff
      await addDoc(collection(db, 'notifications'), {
        user_uid: user.uid,
        title: '📞 New Inquiry Received',
        message: `${newInquiry.name} was added as a new inquiry.`,
        type: 'inquiry',
        targetId: inquiryRef.id,
        read: false,
        created_at: serverTimestamp()
      });

      setIsAddingInquiry(false);
      setNewInquiry({ name: '', phone: '', source: 'walk-in' });
      setFormErrors({});
      toast.success('Inquiry added successfully');
    } catch (error) {
      toast.error('Failed to add inquiry');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateInquiry = async (id: string, updates: Partial<Inquiry>) => {
    setUpdatingInquiryId(id);
    try {
      await updateDoc(doc(db, 'inquiries', id), updates);
      toast.success('Inquiry updated');
    } catch (error) {
      toast.error('Failed to update inquiry');
    } finally {
      setUpdatingInquiryId(null);
    }
  };

  const handleProcessInquiryAction = async () => {
    if (!inquiryActionModal.inquiry) return;
    
    // Validate based on type/choice
    if (inquiryActionModal.type === 'follow_up') {
      if (!followUpChoice) {
        toast.error('Please select an outcome');
        return;
      }
      if (!actionComment.trim()) {
        toast.error('Notes/Comment is mandatory');
        return;
      }
      if (followUpChoice === 'reschedule' && !actionFollowUpDate) {
        toast.error('Next follow-up date is required');
        return;
      }
    } else if (inquiryActionModal.type !== 'view_history' && !actionComment.trim()) {
      toast.error('Comment is mandatory');
      return;
    }

    const inq = inquiryActionModal.inquiry;
    const isHistoryView = inquiryActionModal.type === 'view_history';
    
    setIsSubmitting(true);
    try {
      if (!isHistoryView) {
        const historyItem = {
          date: new Date(),
          comment: actionComment,
          type: inquiryActionModal.type as any
        };

        if (inquiryActionModal.type === 'follow_up') {
          if (followUpChoice === 'joined') {
            // Option A: Student Joined -> Redirect to onboarding
            await updateDoc(doc(db, 'inquiries', inq.id), {
              history: [...(inq.history || []), { ...historyItem, type: 'convert' }]
            });
            
            handleTabChange('students_group');
            setStudentSubTab('people');
            setIsAddingStudent(true);
            setConvertingInquiryId(inq.id);
            setNewStudent({
              ...newStudent,
              name: inq.name,
              phone: inq.phone,
              email: inq.email || ''
            });
            toast.info('Complete the student registration to finish conversion');
          } else if (followUpChoice === 'reschedule') {
            // Option B: Schedule Next Follow-up
            await updateDoc(doc(db, 'inquiries', inq.id), {
              history: [...(inq.history || []), { ...historyItem, type: 'follow_up' }],
              followUpDate: new Date(actionFollowUpDate),
              status: 'pending' // Remains pending
            });
            toast.success('Next follow-up scheduled');
          } else if (followUpChoice === 'not_interested') {
            // Option C: Not Interested
            await updateDoc(doc(db, 'inquiries', inq.id), {
              history: [...(inq.history || []), { ...historyItem, type: 'reject' }],
              status: 'closed',
              closingReason: actionComment
            });
            toast.success('Inquiry closed');
          }
        } else if (inquiryActionModal.type === 'reject') {
          await updateDoc(doc(db, 'inquiries', inq.id), {
            history: [...(inq.history || []), historyItem],
            status: 'rejected'
          });
          toast.success('Inquiry rejected');
        } else if (inquiryActionModal.type === 'convert') {
          // Direct convert from list (old logic, keeping for compat if triggered)
          await updateDoc(doc(db, 'inquiries', inq.id), {
            history: [...(inq.history || []), historyItem]
          });
          
          handleTabChange('students_group');
          setStudentSubTab('people');
          setIsAddingStudent(true);
          setConvertingInquiryId(inq.id);
          setNewStudent({
            ...newStudent,
            name: inq.name,
            phone: inq.phone,
            email: inq.email || ''
          });
          toast.info('Complete the student registration to finish conversion');
        }
      }
      
      setInquiryActionModal({ ...inquiryActionModal, open: false });
      setActionComment('');
      setFollowUpChoice(null);
    } catch (err) {
      toast.error('Failed to process action');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConvertInquiry = (inquiry: Inquiry) => {
    setInquiryActionModal({
      open: true,
      type: 'convert',
      inquiry: inquiry
    });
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
          const bTime = toJSDate(b.loginTime)?.getTime() || 0;
          const aTime = toJSDate(a.loginTime)?.getTime() || 0;
          return bTime - aTime;
        })[0];
        
        const logoutTime = new Date();
        const loginTime = toJSDate(activeRecord.loginTime);
        if (!loginTime) {
          toast.error("Failed to calculate session time.");
          return;
        }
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
          videoConstraints: {
            facingMode: "environment"
          },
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

  const closePaymentDialog = () => {
    setPayingInvoice(null);
    setInvoiceTxId('');
    setInvoiceScreenshot(null);
    setScreenshotName('');
    setScreenshotError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSimulatePlatformPayment = async () => {
    if (!payingInvoice) return;
    if (screenshotError) {
      toast.error('Please fix file validation errors before submitting.');
      return;
    }
    if (!invoiceTxId.trim() && !invoiceScreenshot) {
      toast.error('Please upload a payment screenshot OR enter a Transaction ID / UTR Number.');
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

        // Notify all Super Admins
        try {
          const superAdminsQ = query(collection(db, 'users'), where('role', '==', 'super-admin'));
          const superAdminsSnap = await getDocs(superAdminsQ);
          const notifPromises = superAdminsSnap.docs.map(adminDoc => 
            addDoc(collection(db, 'notifications'), {
              user_uid: adminDoc.id,
              title: 'Platform Fee Payment Received',
              message: `Payment for the generated platform fee has been submitted by "${library.name}". Please review and verify the payment.`,
              type: 'platform_billing',
              targetId: payingInvoice.id,
              read: false,
              created_at: serverTimestamp(),
              createdAt: serverTimestamp()
            })
          );
          await Promise.all(notifPromises);
        } catch (notifErr) {
          console.warn("Could not notify super admins:", notifErr);
        }

        toast.success(`Payment details submitted for verification!`);
        closePaymentDialog();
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
        <Card className="w-full max-w-2xl border-none shadow-2xl bg-card border border-border relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-primary" />
          <CardHeader className="text-center pb-4 pt-8">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-muted text-primary shadow-inner">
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
                      <p className="text-xs text-slate-500 mt-1">Platform fee for {Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')} active seats</p>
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
              <Button onClick={async () => {
                try {
                  await signOut(auth);
                } catch (err) {
                  console.error("Logout error:", err);
                }
              }} variant="ghost" className="text-slate-600 hover:bg-red-100/50 font-bold rounded-xl h-10">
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

  if (!library) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const overtimeStudents = activeStudentsList.filter(student => {
    const planLimitHours = student.planDuration ? parseInt(student.planDuration) : 0;
    if (planLimitHours <= 0) return false;
    
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const logsToday = attendance.filter(a => a.studentId === student.id && a.dateString === todayStr);
    
    const totalMinsToday = logsToday.reduce((sum, log) => {
      if (log.logoutTime) {
        return sum + (log.durationMinutes || 0);
      } else {
        const loginTime = toJSDate(log.loginTime);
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
        const loginTime = toJSDate(log.loginTime);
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
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 mb-0.5">{library.name}</h1>
          <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">{library.address}</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {scanning ? (
            <Button variant="default" className="h-11 flex-1 sm:flex-initial gap-2 rounded-xl bg-slate-900 px-5 font-bold shadow-sm" onClick={stopScanner}>
              <QrCode size={18} /> Stop
            </Button>
          ) : (
            <Button variant="outline" className="h-11 flex-1 sm:flex-initial gap-2 rounded-xl border-slate-200 px-5 font-bold shadow-sm" onClick={startScanner}>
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
            <DialogTrigger render={
              <Button className="h-11 gap-2 rounded-xl bg-primary px-6 font-bold shadow-xl">
                <UserPlus size={18} /> New Student
              </Button>
            } />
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
                    <Select value={newStudent.seatNumber === 0 ? "" : newStudent.seatNumber.toString()} onValueChange={(v) => setNewStudent({...newStudent, seatNumber: parseInt(v)})}>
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
                  <div className="grid gap-1.5 col-span-2">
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

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="sstart" className="font-semibold text-xs">Joining Date</Label>
                    <Input 
                      id="sstart" 
                      type="date" 
                      min={new Date().toISOString().split('T')[0]}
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

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="samount" className="text-xs">Base Amount (₹)</Label>
                    <Input 
                      id="sbase-amount" 
                      type="number" 
                      className="rounded-lg h-9" 
                      value={newStudent.baseAmount || ''} 
                      onFocus={e => e.target.select()}
                      onChange={e => {
                        const base = e.target.value === '' ? 0 : Number(e.target.value);
                        const disc = newStudent.discountType === 'percent' ? (base * Number(newStudent.discountValue)) / 100 : Number(newStudent.discountValue);
                        setNewStudent({...newStudent, baseAmount: base, amount: Math.max(0, base - disc)});
                      }} 
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Discount</Label>
                    <div className="flex gap-1">
                      <Select 
                        value={newStudent.discountType} 
                        onValueChange={(v: any) => {
                          const disc = v === 'percent' ? (Number(newStudent.baseAmount) * Number(newStudent.discountValue)) / 100 : Number(newStudent.discountValue);
                          setNewStudent({...newStudent, discountType: v, amount: Math.max(0, Number(newStudent.baseAmount) - disc)});
                        }}
                      >
                        <SelectTrigger className="rounded-lg h-9 w-[70px] text-[10px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="percent">%</SelectItem>
                          <SelectItem value="flat">₹</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input 
                        type="number" 
                        className="rounded-lg h-9 flex-1" 
                        value={newStudent.discountValue || ''}
                        onFocus={e => e.target.select()}
                        onChange={e => {
                          const val = e.target.value;
                          const valNum = val === '' ? 0 : Number(val);
                          const baseNum = newStudent.baseAmount === '' ? 0 : Number(newStudent.baseAmount);
                          const disc = newStudent.discountType === 'percent' ? (baseNum * valNum) / 100 : valNum;
                          setNewStudent({...newStudent, discountValue: val, amount: Math.max(0, baseNum - disc)});
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="samount" className="text-xs font-bold text-slate-900 underline decoration-primary/30">Total to Pay (₹)</Label>
                    <Input 
                      id="samount" 
                      type="number" 
                      className="rounded-lg h-9 bg-primary/5 border-primary/20 font-bold text-primary" 
                      value={newStudent.amount.toString()} 
                      readOnly
                    />
                  </div>
                  <div className="grid gap-1.5 text-[10px] text-slate-400 font-bold flex flex-col justify-center pt-5">
                     <span>Savings: ₹{Math.max(0, Number(newStudent.baseAmount) - Number(newStudent.amount))}</span>
                  </div>
                </div>

                <div className="grid gap-1.5">
                    <Label className={cn("text-xs", formErrors.paymentMethod ? "text-red-500" : "")}>Payment Method</Label>
                    <Select value={newStudent.paymentMethod || ""} onValueChange={(v: any) => {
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
            <div id="reader" className="w-full h-[500px] overflow-hidden rounded-xl border-2 border-dashed border-slate-200 bg-black [&>video]:w-full [&>video]:h-full [&>video]:object-cover relative"></div>
            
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
        <TabsList className="hidden bg-slate-100/50 p-1 rounded-xl">
          <TabsTrigger value="overview" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Overview</TabsTrigger>
          <TabsTrigger value="students_group" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Students</TabsTrigger>
          <TabsTrigger value="inquiry_group" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2">
            Inquiry
            {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length > 0 && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-white">
                {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="payments" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm">Payments</TabsTrigger>
          <TabsTrigger value="office_group" className="rounded-lg px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2">
            Office
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="flex flex-col gap-6 w-full">
            {/* Today's Follow-ups Card */}
            {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length > 0 && (
              <Card className="border-none shadow-xl bg-primary text-white w-full">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-white/20 rounded-lg">
                      <Calendar className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-bold">Today's Follow-ups</p>
                      <p className="text-xs text-white/80">You have {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length} inquiries to follow up today.</p>
                    </div>
                  </div>
                  <Button 
                    variant="secondary" 
                    size="sm" 
                    onClick={() => {
                      setActiveTab('inquiry_group');
                      setInquirySubTab('followups');
                    }} 
                    className="rounded-xl font-bold"
                  >
                    View List
                  </Button>
                </CardContent>
              </Card>
            )}

            <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap gap-6 w-full">
              <Card className="border-none shadow-xl flex-1 w-full sm:w-[calc(50%-12px)] lg:w-auto">
                <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Students</CardTitle>
                  <Users className="h-4 w-4 text-primary" />
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  <div className="text-3xl font-extrabold">{activeStudentsList.length}</div>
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
                <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Seat Occupancy</CardTitle>
                  <Armchair className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent className="px-6 pb-6">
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
                <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Attendance Today</CardTitle>
                  <CalendarCheck className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent className="px-6 pb-6">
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
                <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Upcoming Bill (Est.)</CardTitle>
                  <Receipt className="h-4 w-4 text-primary" />
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  <div className="text-3xl font-extrabold">₹{upcomingBillEstimate}</div>
                  <div className="mt-2 flex gap-2">
                    <Badge variant="outline" className="rounded-full border-primary/20 bg-primary/5 text-[10px] font-bold text-primary">
                      ₹10 / Active child
                    </Badge>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-none shadow-xl flex-1 w-full sm:w-[calc(50%-12px)] lg:w-auto bg-slate-900 text-white">
                <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-400">Net Profit (Est.)</CardTitle>
                  <IndianRupee className="h-4 w-4 text-primary" />
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  {(() => {
                    const rev = bills.filter(b => b.status === 'paid').reduce((sum, b) => sum + b.amount, 0);
                    const fees = myInvoices.reduce((sum, i) => sum + i.finalAmount, 0);
                    const exps = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
                    const profit = rev - fees - exps;
                    return (
                      <div className="text-3xl font-extrabold">₹{roundVal(profit).toLocaleString()}</div>
                    );
                  })()}
                  <p className="text-[10px] text-slate-400 mt-2 font-bold uppercase tracking-widest">Total Collected - Total Dues</p>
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
                  {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length} Pending
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {inquiries
                    .filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || ''))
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
                            className="h-8 rounded-lg text-xs font-bold flex items-center gap-1 text-primary hover:bg-primary/5 hover:text-primary"
                            onClick={() => {
                              setInquiryActionModal({ open: true, inquiry: inq, type: 'follow_up' });
                              setActionFollowUpDate(new Date().toISOString().split('T')[0]);
                            }}
                          >
                            Follow Up
                          </Button>
                        </div>
                      </div>
                    ))}
                  {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length === 0 && (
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
                          <p className="text-xs text-slate-500">Seat #{student?.seatNumber} • {log.timestamp && toJSDate(log.timestamp) ? format(toJSDate(log.timestamp)!, 'hh:mm a') : '...'}</p>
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
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex flex-col gap-1">
                  <CardTitle className="text-lg font-bold">Expiring Soon</CardTitle>
                  <CardDescription>Memberships ending in next {expiryDaysFilter} days</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Select value={expiryDaysFilter.toString()} onValueChange={(v) => setExpiryDaysFilter(Number(v))}>
                    <SelectTrigger className="w-24 h-8 rounded-lg font-bold text-xs">
                       <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Today</SelectItem>
                      <SelectItem value="3">3 Days</SelectItem>
                      <SelectItem value="5">5 Days</SelectItem>
                      <SelectItem value="7">7 Days</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button 
                    size="sm" 
                    variant="secondary" 
                    className="rounded-lg h-8 font-bold text-xs flex items-center gap-1.5" 
                    onClick={handleSendReminderAll} 
                    disabled={isProcessing}
                  >
                    {isProcessing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {isProcessing ? 'Sending...' : 'Remind All'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {activeStudentsList.filter(s => {
                    const daysLeft = toJSDate(s.expiryDate) ? differenceInDays(toJSDate(s.expiryDate)!, new Date()) : -1;
                    return daysLeft >= 0 && daysLeft <= expiryDaysFilter;
                  }).map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-2xl border border-orange-100 bg-orange-50/30 p-4">
                      <div>
                        <p className="font-bold text-slate-900">{s.name}</p>
                        <p className="text-xs font-semibold text-orange-600">
                          {toJSDate(s.expiryDate) && differenceInDays(toJSDate(s.expiryDate)!, new Date()) === 0 ? 'Expires today' : `Expires in ${toJSDate(s.expiryDate) ? differenceInDays(toJSDate(s.expiryDate)!, new Date()) : '--'} days`}
                        </p>
                      </div>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="rounded-xl bg-white font-bold text-xs shadow-sm flex items-center gap-1" 
                        onClick={() => handleSendReminder(s)}
                        disabled={remindingStudentId === s.id}
                      >
                        {remindingStudentId === s.id ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin text-slate-500" />
                            Sending...
                          </>
                        ) : (
                          'Remind'
                        )}
                      </Button>
                    </div>
                  ))}
                  {activeStudentsList.filter(s => {
                    const daysLeft = toJSDate(s.expiryDate) ? differenceInDays(toJSDate(s.expiryDate)!, new Date()) : -1;
                    return daysLeft >= 0 && daysLeft <= expiryDaysFilter;
                  }).length === 0 && <p className="text-center text-sm text-slate-400 py-8">No memberships expiring soon</p>}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="students_group">
          <Tabs value={studentSubTab} onValueChange={setStudentSubTab} className="w-full">
            <TabsList className="bg-slate-100 p-1 rounded-xl mb-6 flex flex-wrap h-auto gap-1">
              <TabsTrigger value="people" className="rounded-lg font-bold py-2 flex-1 min-w-[120px]">Active Students</TabsTrigger>
              <TabsTrigger value="seats" className="rounded-lg font-bold py-2 flex-1 min-w-[120px]">Seats</TabsTrigger>
              <TabsTrigger value="attendance" className="rounded-lg font-bold py-2 flex-1 min-w-[120px]">Attendance</TabsTrigger>
              <TabsTrigger value="disabled_students" className="rounded-lg font-bold py-2 flex-1 min-w-[120px]">Disabled Students</TabsTrigger>
            </TabsList>
            <TabsContent value="people">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-bold">Active Student List</CardTitle>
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
                  {paginate(activeStudentsList, peoplePage, peoplePageSize).map((s) => (
                    <div key={s.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">{s.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{s.studentCustomId || s.id.substring(0, 8)}</p>
                            <p className="text-xs text-slate-500">{s.phone}</p>
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 items-end">
                          <Badge 
                            variant={s.paymentStatus === 'paid' ? 'outline' : 'destructive'} 
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                              s.paymentStatus === 'paid' ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50" : 
                              s.paymentStatus === 'verifying' ? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50" :
                              s.paymentStatus === 'rejected' ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-50" :
                              "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50"
                            )}
                          >
                            {s.paymentStatus === 'paid' ? 'Paid' : 
                             s.paymentStatus === 'verifying' ? 'Verifying' : 
                             s.paymentStatus === 'rejected' ? 'Rejected' : 'Pending'}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex justify-between items-center text-xs font-medium text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Seat</span>
                          <span>#{s.seatNumber}</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200" />
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Plan</span>
                          <span className="capitalize">{s.planDuration || '12h'}</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200" />
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Expiry</span>
                          <span>{s.expiryDate && toJSDate(s.expiryDate) ? format(toJSDate(s.expiryDate)!, 'MMM dd') : '--'}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-50">
                          <Dialog open={!!editingStudent} onOpenChange={(open) => !open && setEditingStudent(null)}>
                            <DialogTrigger render={
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="rounded-lg font-bold text-xs h-8 bg-primary/5 text-primary hover:bg-primary/10" 
                                onClick={() => setEditingStudent(s)}
                              >
                                Edit
                              </Button>
                            } />
                          {editingStudent && (
                            <DialogContent className="rounded-3xl max-w-sm max-h-[90vh] overflow-y-auto">
                              <DialogHeader>
                                <DialogTitle>Edit Student: {editingStudent.name}</DialogTitle>
                              </DialogHeader>
                              <div className="text-sm p-4 text-center">Please switch to desktop or view in landscape to edit student details fully.</div>
                            </DialogContent>
                          )}
                        </Dialog>
                        {(isAdmin || isStaff) && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="rounded-lg font-bold text-xs h-8 text-amber-600 hover:bg-amber-50 hover:text-amber-700 border-none"
                            onClick={() => setStudentToDisable(s)}
                            title="Disable Student"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {activeStudentsList.length === 0 && <div className="text-center p-4 text-slate-500 text-sm">No members found</div>}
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
                  {paginate(activeStudentsList, peoplePage, peoplePageSize).map((s) => (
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
                      <TableCell className="capitalize font-medium">{s.planDuration || '12h'}</TableCell>
                      <TableCell className="font-medium">
                        {s.expiryDate && toJSDate(s.expiryDate) ? format(toJSDate(s.expiryDate)!, 'MMM dd, yyyy') : '--'}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge 
                            variant={s.paymentStatus === 'paid' ? 'outline' : 'destructive'} 
                            className={cn(
                              "rounded-full px-3 py-0.5 text-[10px] font-bold uppercase w-fit",
                              s.paymentStatus === 'paid' ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50" : 
                              s.paymentStatus === 'verifying' ? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50" :
                              s.paymentStatus === 'rejected' ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-50" :
                              "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50"
                            )}
                          >
                            {s.paymentStatus === 'paid' ? 'Paid' : 
                             s.paymentStatus === 'verifying' ? 'Verifying' : 
                             s.paymentStatus === 'rejected' ? 'Rejected' : 'Pending'}
                          </Badge>
                        </div>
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
                                        <Label>Joining Date</Label>
                                        <Input 
                                          type="date" 
                                          className="rounded-xl"
                                          value={formatForInput(editingStudent.joiningDate)} 
                                          onChange={e => setEditingStudent({...editingStudent, joiningDate: new Date(e.target.value)})} 
                                        />
                                      </div>
                                      <div className="grid gap-2">
                                        <Label>Expiry Date</Label>
                                        <Input 
                                          type="date" 
                                          className="rounded-xl"
                                          value={formatForInput(editingStudent.expiryDate)} 
                                          onChange={e => setEditingStudent({...editingStudent, expiryDate: new Date(e.target.value)})} 
                                        />
                                      </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="grid gap-2">
                                        <Label>Renewal Amount (₹)</Label>
                                        <Input 
                                          type="number" 
                                          className="rounded-xl" 
                                          value={editingStudent.amount === 0 ? '' : editingStudent.amount || ''} 
                                          onFocus={e => e.target.select()}
                                          disabled={editingStudent.status === 'active'}
                                          onChange={e => setEditingStudent({...editingStudent, amount: e.target.value === '' ? 0 : parseInt(e.target.value) || 0})} 
                                          placeholder="Renewal Amount (₹)"
                                        />
                                      </div>
                                      <div className="grid gap-2">
                                        <Label>Payment Method</Label>
                                        <Select disabled={editingStudent.status === 'active'} value={editingStudent.paymentMethod || 'cash'} onValueChange={(v: any) => setEditingStudent({...editingStudent, paymentMethod: v})}>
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
                                          <SelectItem value="verifying">Verifying</SelectItem>
                                          <SelectItem value="rejected">Rejected</SelectItem>
                                          <SelectItem value="paid">Paid</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                  </div>
                                </div>
                                <DialogFooter>
                                  <Button onClick={handleUpdateStudent} className="rounded-xl flex items-center justify-center gap-1.5" disabled={isSubmitting}>
                                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                                    {isSubmitting ? 'Saving Changes...' : 'Save Changes'}
                                  </Button>
                                </DialogFooter>
                              </DialogContent>
                            )}
                          </Dialog>

                          {user.role === 'library-admin' && (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              className="rounded-lg font-bold text-xs h-8 text-slate-600 hover:bg-slate-100 border-none flex items-center gap-1"
                              onClick={() => openRenewalForm(s)}
                              disabled={false}
                              title="Renew Membership"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              Renew
                            </Button>
                          )}
                          {(isAdmin || isStaff) && (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="rounded-lg font-bold text-xs h-8 text-amber-600 hover:bg-amber-50 hover:text-amber-700 border-none"
                              onClick={() => setStudentToDisable(s)}
                              title="Disable Student"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {activeStudentsList.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-slate-500 font-medium">
                        No members found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              )}
              {activeStudentsList.length > 0 && (
                <Pagination
                  currentPage={peoplePage}
                  totalRecords={activeStudentsList.length}
                  pageSize={peoplePageSize}
                  onPageChange={setPeoplePage}
                  onPageSizeChange={(sz) => {
                    setPeoplePageSize(sz);
                    setPeoplePage(1);
                  }}
                />
              )}
            </CardContent>
          </Card>

          <Dialog open={!!studentToDisable} onOpenChange={(open) => !open && setStudentToDisable(null)}>
            <DialogContent className="rounded-3xl">
              <DialogHeader>
                <DialogTitle className="text-amber-600 flex items-center gap-2">
                  <UserMinus className="h-5 w-5" /> Confirm Disable
                </DialogTitle>
                <CardDescription className="text-slate-900 font-semibold pt-2 text-base">
                  Are you sure you want to disable <span className="text-primary">{studentToDisable?.name}</span>?
                </CardDescription>
              </DialogHeader>
              <div className="py-2">
                <p className="text-sm text-slate-500 leading-relaxed">
                  This will move the student to the Disabled Students list. Their records, payment history, and attendance will remain intact.
                </p>
              </div>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button variant="outline" className="rounded-xl font-bold" onClick={() => setStudentToDisable(null)} disabled={isDisabling}>Cancel</Button>
                <Button 
                  variant="default" 
                  className="rounded-xl font-bold bg-amber-600 hover:bg-amber-700 text-white" 
                  onClick={handleDisableStudent}
                  disabled={isDisabling}
                >
                  {isDisabling ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Disabling...
                    </>
                  ) : (
                    'Disable Student'
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

          <Dialog open={!!renewingStudent} onOpenChange={(open) => !open && setRenewingStudent(null)}>
            <DialogContent className="rounded-3xl sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-primary" /> Renew Student
                </DialogTitle>
                <DialogDescription>
                  Generate a renewal bill for {renewingStudent?.name}.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Start Date</Label>
                    <Input 
                      type="date"
                      value={renewalForm.startDate}
                      onChange={e => setRenewalForm({...renewalForm, startDate: e.target.value})}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>End Date</Label>
                    <Input 
                      type="date"
                      value={renewalForm.endDate}
                      onChange={e => setRenewalForm({...renewalForm, endDate: e.target.value})}
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Amount</Label>
                    <Input 
                      type="number"
                      value={renewalForm.amount === 0 ? '' : renewalForm.amount}
                      onChange={e => setRenewalForm({...renewalForm, amount: parseInt(e.target.value) || 0})}
                      placeholder="e.g. 500"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Discount</Label>
                    <Input 
                      type="number"
                      value={renewalForm.discount === 0 ? '' : renewalForm.discount}
                      onChange={e => setRenewalForm({...renewalForm, discount: parseInt(e.target.value) || 0})}
                      placeholder="e.g. 50"
                    />
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-center">
                  <span className="text-sm font-semibold text-slate-600">Final Payable Amount:</span>
                  <span className="text-lg font-bold text-slate-900">₹{Math.max(0, renewalForm.amount - renewalForm.discount)}</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Payment Status</Label>
                    <Select value={renewalForm.paymentStatus} onValueChange={(v) => setRenewalForm({...renewalForm, paymentStatus: v})}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>Payment Method</Label>
                    <Select disabled={renewalForm.paymentStatus === 'pending'} value={renewalForm.paymentMethod} onValueChange={(v) => setRenewalForm({...renewalForm, paymentMethod: v})}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="card">Card</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" className="rounded-xl font-bold" onClick={() => setRenewingStudent(null)} disabled={isProcessing}>Cancel</Button>
                <Button className="rounded-xl font-bold bg-primary flex items-center justify-center gap-1.5" onClick={submitRenewalForm} disabled={isProcessing}>
                  {isProcessing && <Loader2 className="h-4 w-4 animate-spin" />}
                  Generate Bill
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

            <TabsContent value="disabled_students">
              <Card className="border-none shadow-xl">
                <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg font-bold">Disabled Students</CardTitle>
                    <CardDescription>Manage inactive students</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  {isMobile ? (
                    <div className="grid gap-4 mt-2">
                      {disabledStudents.map((s) => (
                        <div key={s.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 shadow-sm flex flex-col gap-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-bold text-slate-500 border-b border-slate-200 pb-1 mb-1">{s.name}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <p className="text-[10px] font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-600">{s.studentCustomId || s.id.substring(0, 8)}</p>
                                <p className="text-xs text-slate-500">{s.phone}</p>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1 items-end">
                              <Badge className="bg-slate-200 text-slate-600 border-none font-bold">Disabled</Badge>
                            </div>
                          </div>
                          
                          <div className="flex justify-end pt-2 border-t border-slate-200 gap-2">
                            {(isAdmin || isStaff) && (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="rounded-lg font-bold text-xs h-8 text-success hover:bg-success hover:text-white border-success/20"
                                onClick={() => handleEnableStudent(s)}
                                title="Enable Student"
                              >
                                <UserCheck className="h-3.5 w-3.5 mr-1" /> Restore
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                      {disabledStudents.length === 0 && <div className="text-center p-4 text-slate-400 text-sm">No disabled students found</div>}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Name</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Contact</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400 text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {disabledStudents.map((s) => (
                          <TableRow key={s.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                            <TableCell>
                              <div>
                                <p className="font-bold text-slate-500">{s.name}</p>
                                <p className="text-[10px] text-slate-400 font-mono mt-0.5">ID: {s.studentCustomId || s.id.substring(0, 8)}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <p className="text-xs text-slate-500">{s.phone}</p>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end items-center gap-1">
                                {(isAdmin || isStaff) && (
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="rounded-lg font-bold text-xs h-8 text-success hover:bg-success hover:text-white border-success/20"
                                    onClick={() => handleEnableStudent(s)}
                                    title="Enable Student"
                                  >
                                    <UserCheck className="h-3.5 w-3.5 mr-1" /> Restore
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                        {disabledStudents.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8 text-slate-400 font-medium">
                              No disabled students found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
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

          <div className="flex items-center gap-4 mb-4">
            <Input 
              placeholder="Search by student name..." 
              value={attendanceSearch}
              onChange={(e) => setAttendanceSearch(e.target.value)}
              className="max-w-xs rounded-xl"
            />
            <Input 
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="max-w-[150px] rounded-xl"
            />
            <Select value={attendanceStatusFilter} onValueChange={(v: any) => setAttendanceStatusFilter(v)}>
              <SelectTrigger className="w-[150px] rounded-xl">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" className="rounded-xl" onClick={() => {
              const doc = new jsPDF();
              autoTable(doc, {
                startY: 20,
                head: [['Student Name', 'Date', 'Status', 'Duration']],
                body: attendance.filter(log => {
                  const student = students.find(s => s.id === log.studentId);
                  const matchesSearch = student?.name.toLowerCase().includes(attendanceSearch.toLowerCase());
                  const matchesStatus = attendanceStatusFilter === 'all' || log.status === attendanceStatusFilter;
                  const matchesDate = attendanceDate === '' || log.dateString === attendanceDate;
                  return matchesSearch && matchesStatus && matchesDate;
                }).map(log => {
                  const student = students.find(s => s.id === log.studentId);
                  return [
                    student?.name || 'Unknown',
                    log.dateString,
                    log.status,
                    log.durationMinutes ? formatDuration(log.durationMinutes) : 'N/A'
                  ];
                })
              });
              doc.save('Attendance_Report.pdf');
              toast.success('Attendance PDF downloaded!');
            }}>
              <FileText className="h-4 w-4 mr-2" /> Export PDF
            </Button>
          </div>

          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Attendance Logs</CardTitle>
              <CardDescription>Daily check-in/out records</CardDescription>
            </CardHeader>
            <CardContent>
              {(() => {
                const filteredAttendanceLogs = attendance.filter(log => {
                  const student = students.find(s => s.id === log.studentId);
                  const matchesSearch = student?.name.toLowerCase().includes(attendanceSearch.toLowerCase()) ?? false;
                  const matchesStatus = attendanceStatusFilter === 'all' || log.status === attendanceStatusFilter;
                  const matchesDate = attendanceDate === '' || log.dateString === attendanceDate;
                  return matchesSearch && matchesStatus && matchesDate;
                }).sort((a, b) => {
                  const timeA = a.loginTime?.toMillis() || 0;
                  const timeB = b.loginTime?.toMillis() || 0;
                  return timeB - timeA;
                });

                return (
                  <>
                    {isMobile ? (
                  <div className="grid gap-3">
                    {paginate(filteredAttendanceLogs, attendancePage, attendancePageSize).map((log) => {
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
                                    const loginTime = log.loginTime ? toJSDate(log.loginTime) : null;
                                    if (!loginTime) {
                                      toast.error('Login time not found');
                                      return;
                                    }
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
                                formatDuration(log.durationMinutes || 0)
                              ) : loginDate ? (
                                `${formatDuration(differenceInMinutes(new Date(), loginDate))} (Live)`
                              ) : '--'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {filteredAttendanceLogs.length === 0 && <div className="text-center p-4 text-slate-500 text-sm">No attendance records found</div>}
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
                    {paginate(filteredAttendanceLogs, attendancePage, attendancePageSize).map((log) => {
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
                              formatDuration(log.durationMinutes || 0)
                            ) : loginDate ? (
                              <span className="flex items-center gap-1.5 text-primary font-bold">
                                <span className="flex h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                                {formatDuration(differenceInMinutes(new Date(), loginDate))}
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
                                      const loginTime = log.loginTime ? toJSDate(log.loginTime) : null;
                                      if (!loginTime) {
                                        toast.error('Login time not found');
                                        return;
                                      }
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
                    {filteredAttendanceLogs.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-slate-500 font-medium">
                          No attendance records found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
              {filteredAttendanceLogs.length > 0 && (
                <Pagination
                  currentPage={attendancePage}
                  totalRecords={filteredAttendanceLogs.length}
                  pageSize={attendancePageSize}
                  onPageChange={setAttendancePage}
                  onPageSizeChange={(sz) => {
                    setAttendancePageSize(sz);
                    setAttendancePage(1);
                  }}
                />
              )}
              </>
              );
              })()}
            </CardContent>
          </Card>
        </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="inquiry_group">
          <Tabs value={inquirySubTab} onValueChange={setInquirySubTab} className="w-full">
            <TabsList className="bg-slate-100 p-1 rounded-xl mb-6 flex flex-wrap h-auto gap-1">
              <TabsTrigger value="followups" className="rounded-lg font-bold py-2 flex-1 min-w-[120px] flex items-center justify-center gap-2">
                Follow-ups
                {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length > 0 && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-white">
                    {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="inquiries" className="rounded-lg font-bold py-2 flex-1 min-w-[120px]">Inquiries</TabsTrigger>
            </TabsList>
            <TabsContent value="followups">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold">Today's Follow-up Tasks</CardTitle>
                <CardDescription>Contact these people scheduled for today</CardDescription>
              </div>
              <Badge className="bg-primary/10 text-primary border-none font-bold">
                {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length} Pending
              </Badge>
            </CardHeader>
            <CardContent>
              {(() => {
                const filteredInq = inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || ''));
                return (
                  <>
                    {isMobile ? (
                      <div className="grid gap-3">
                        {paginate(filteredInq, followupsPage, followupsPageSize).map((inq) => (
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
                            <div className="pt-2 border-t border-slate-50 flex gap-2">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="flex-1 rounded-xl font-bold text-xs h-9 bg-success/5 text-success border-success/10 hover:bg-success hover:text-white"
                                onClick={() => setInquiryActionModal({ open: true, type: 'convert', inquiry: inq })}
                              >
                                Convert
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="flex-1 rounded-xl font-bold text-xs h-9 bg-primary/5 text-primary border-primary/10 hover:bg-primary hover:text-white"
                                onClick={() => {
                                  setInquiryActionModal({ open: true, type: 'follow_up', inquiry: inq });
                                  setActionFollowUpDate(format(new Date(), 'yyyy-MM-dd'));
                                }}
                              >
                                New Follow-up
                              </Button>
                            </div>
                          </div>
                        ))}
                        {filteredInq.length === 0 && (
                          <div className="text-center p-6 text-slate-400 text-sm">No follow-ups scheduled for today.</div>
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
                          {paginate(filteredInq, followupsPage, followupsPageSize).map((inq) => (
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
                                    variant="ghost" 
                                    className="rounded-lg h-8 w-8 p-0 text-slate-400 hover:text-primary"
                                    onClick={() => setInquiryActionModal({ open: true, type: 'view_history', inquiry: inq })}
                                  >
                                    <Clock className="h-4 w-4" />
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline" 
                                    className="rounded-xl font-bold text-xs h-8 bg-success/5 text-success border-success/10 hover:bg-success hover:text-white"
                                    onClick={() => setInquiryActionModal({ open: true, type: 'convert', inquiry: inq })}
                                  >
                                    Convert
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline" 
                                    className="rounded-xl font-bold text-xs h-8 bg-primary/5 text-primary border-primary/10 hover:bg-primary hover:text-white"
                                    onClick={() => {
                                      setInquiryActionModal({ open: true, type: 'follow_up', inquiry: inq });
                                      setActionFollowUpDate(format(new Date(), 'yyyy-MM-dd'));
                                    }}
                                  >
                                    Follow-up
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                          {filteredInq.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center py-12 text-slate-400">
                                No follow-ups scheduled for today.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    )}
                    {filteredInq.length > 0 && (
                      <Pagination
                        currentPage={followupsPage}
                        totalRecords={filteredInq.length}
                        pageSize={followupsPageSize}
                        onPageChange={setFollowupsPage}
                        onPageSizeChange={(sz) => {
                          setFollowupsPageSize(sz);
                          setFollowupsPage(1);
                        }}
                      />
                    )}
                  </>
                );
              })()}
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
                    const link = `${window.location.origin}/inquiry/${library.id}`;
                    navigator.clipboard.writeText(link);
                    toast.success('Public inquiry link copied to clipboard');
                  }}
                >
                  <Copy className="mr-2 h-4 w-4" /> Copy Form Link
                </Button>
                <Dialog open={isAddingInquiry} onOpenChange={setIsAddingInquiry}>
                  <DialogTrigger render={
                    <Button className="rounded-xl font-bold shadow-lg shadow-primary/20">
                      <Plus className="mr-2 h-4 w-4" /> New Inquiry
                    </Button>
                  } />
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
                        <Label htmlFor="inq-followup" className="font-bold flex items-center justify-between">
                          Follow-up Date 
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Optional</span>
                        </Label>
                        <div className="relative group">
                          <Input 
                            id="inq-followup" 
                            type="date" 
                            className="rounded-xl h-11 bg-slate-50 border-slate-200 focus:bg-white transition-all appearance-none"
                            style={{ WebkitAppearance: 'none' }}
                            onChange={e => setNewInquiry({...newInquiry, followUpDate: e.target.value ? new Date(e.target.value) : undefined})} 
                          />
                        </div>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddingInquiry(false)} disabled={isSubmitting}>Cancel</Button>
                      <Button onClick={handleAddInquiry} disabled={isSubmitting} className="flex items-center justify-center gap-1.5">
                        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isSubmitting ? 'Saving...' : 'Save Inquiry'}
                      </Button>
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
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(() => {
                const filteredInqList = inquiries
                  .filter(inq => {
                    if (inquiryStatusFilter !== 'all' && inq.status !== inquiryStatusFilter) return false;
                    
                    const date = inq.createdAt ? toJSDate(inq.createdAt) : null;
                    if (!date) return true;
                    if (inquiryFilter === 'today') return isSameDay(date, startOfToday());
                    if (inquiryFilter === 'week') return isWithinInterval(date, { start: startOfWeek(new Date()), end: endOfWeek(new Date()) });
                    if (inquiryFilter === 'month') return isWithinInterval(date, { start: startOfMonth(new Date()), end: endOfMonth(new Date()) });
                    return true;
                  })
                  .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));

                return (
                  <>
                    <Table>
                      <TableHeader className={isMobile ? "hidden" : ""}>
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Name</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Contact Info</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Follow-up</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Date</TableHead>
                          <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isMobile ? (
                          <TableRow>
                            <TableCell colSpan={6} className="p-0">
                              <div className="grid gap-4 w-full">
                                {paginate(filteredInqList, inquiriesPage, inquiriesPageSize).map((inq) => (
                                  <div key={inq.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <p className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">{inq.name}</p>
                                        {inq.email && <p className="text-[10px] text-primary font-medium lowercase mb-0.5">{inq.email}</p>}
                                        <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                                      </div>
                                      <div className="flex flex-col items-end gap-1">
                                        <Badge variant="outline" className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                                          inq.status === 'converted' ? 'bg-success/5 text-success border-success/10' :
                                          inq.status === 'rejected' ? 'bg-danger/5 text-danger border-danger/10' :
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
                                        <span>{inq.createdAt ? format(toJSDate(inq.createdAt)!, 'MMM dd') : '...'}</span>
                                      </div>
                                      <div className="w-px h-8 bg-slate-200" />
                                      <div className="flex flex-col gap-0.5 px-2">
                                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Follow-up</span>
                                        {inq.followUpDate ? (
                                          <span className={inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) ? 'text-primary' : ''}>
                                            {inq.followUpDate && toJSDate(inq.followUpDate) ? format(toJSDate(inq.followUpDate)!, 'MMM dd') : '--'}
                                          </span>
                                        ) : (
                                          <span className="text-slate-400">None</span>
                                        )}
                                      </div>
                                    </div>
                                    <div className="flex items-center justify-end gap-1 pt-2 border-t border-slate-50">
                                      <Button 
                                        size="sm" 
                                        variant="ghost" 
                                        className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-primary"
                                        onClick={() => setInquiryActionModal({ open: true, type: 'view_history', inquiry: inq })}
                                      >
                                        <Clock className="h-4 w-4" />
                                      </Button>

                                      {!['converted', 'rejected', 'closed'].includes(inq.status || '') && (
                                        <>
                                          <Button 
                                            size="sm" 
                                            variant="ghost" 
                                            className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-success"
                                            onClick={() => setInquiryActionModal({ open: true, type: 'convert', inquiry: inq })}
                                          >
                                            <CheckCircle2 className="h-4 w-4" />
                                          </Button>

                                          <Button 
                                            size="sm" 
                                            variant="ghost" 
                                            className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-amber-600"
                                            onClick={() => {
                                              setInquiryActionModal({ open: true, type: 'follow_up', inquiry: inq });
                                              setActionFollowUpDate(inq.followUpDate ? format(toJSDate(inq.followUpDate)!, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
                                            }}
                                          >
                                            <Calendar className="h-4 w-4" />
                                          </Button>

                                          <Button 
                                            size="sm" 
                                            variant="ghost" 
                                            className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-danger"
                                            onClick={() => setInquiryActionModal({ open: true, type: 'reject', inquiry: inq })}
                                          >
                                            <XCircle className="h-4 w-4" />
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                ))}
                                {filteredInqList.length === 0 && (
                                  <div className="text-center p-6 text-slate-400 text-sm">
                                    No inquiries found matching your filters.
                                  </div>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ) : (
                          <>
                            {paginate(filteredInqList, inquiriesPage, inquiriesPageSize).map((inq) => (
                              <TableRow key={inq.id} className="border-slate-100 hover:bg-slate-50/50">
                                <TableCell>
                                  <div>
                                    <p className="font-bold text-slate-900">{inq.name}</p>
                                    <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-2">
                                      <span className="font-medium">{inq.phone}</span>
                                      <a href={`tel:${inq.phone}`} className="p-1 bg-primary/10 rounded-lg text-primary hover:bg-primary/20 transition-colors">
                                        <Phone className="h-3 w-3" />
                                      </a>
                                    </div>
                                    {inq.email && (
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-slate-500 lowercase">{inq.email}</span>
                                        <a href={`mailto:${inq.email}`} className="p-1 bg-slate-100 rounded-lg text-slate-600 hover:bg-slate-200 transition-colors">
                                          <Mail className="h-3 w-3" />
                                        </a>
                                      </div>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                    inq.status === 'converted' ? 'bg-success/5 text-success border-success/10' :
                                    inq.status === 'rejected' ? 'bg-danger/5 text-danger border-danger/10' :
                                    'bg-orange-50 text-orange-600 border-orange-100'
                                  }`}>
                                    {inq.status || 'pending'}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {inq.followUpDate ? (
                                    <div className={`flex items-center gap-1.5 text-xs font-bold ${toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) ? 'text-primary' : 'text-slate-500'}`}>
                                      <Clock className="h-3.5 w-3.5" />
                                      {format(toJSDate(inq.followUpDate)!, 'MMM dd')}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-300">No follow-up</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-slate-500 text-xs">{inq.createdAt && toJSDate(inq.createdAt) ? format(toJSDate(inq.createdAt)!, 'MMM dd, yyyy') : '...'}</TableCell>
                                <TableCell className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    {!['converted', 'rejected', 'closed'].includes(inq.status || '') ? (
                                      <>
                                        <Button 
                                          size="sm" 
                                          variant="ghost" 
                                          className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-primary"
                                          onClick={() => setInquiryActionModal({ open: true, type: 'view_history', inquiry: inq })}
                                        >
                                          <Clock className="h-4 w-4" />
                                        </Button>

                                        <Button 
                                          size="sm" 
                                          variant="ghost" 
                                          className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-success"
                                          onClick={() => setInquiryActionModal({ open: true, type: 'convert', inquiry: inq })}
                                        >
                                          <CheckCircle2 className="h-4 w-4" />
                                        </Button>

                                        <Button 
                                          size="sm" 
                                          variant="ghost" 
                                          className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-amber-600"
                                          onClick={() => {
                                            setInquiryActionModal({ open: true, type: 'follow_up', inquiry: inq });
                                            setActionFollowUpDate(inq.followUpDate ? format(toJSDate(inq.followUpDate)!, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
                                          }}
                                        >
                                          <Calendar className="h-4 w-4" />
                                        </Button>

                                        <Button 
                                          size="sm" 
                                          variant="ghost" 
                                          className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-danger"
                                          onClick={() => setInquiryActionModal({ open: true, type: 'reject', inquiry: inq })}
                                        >
                                          <XCircle className="h-4 w-4" />
                                        </Button>
                                      </>
                                    ) : (
                                      <Button 
                                        size="sm" 
                                        variant="ghost" 
                                        className="h-8 w-8 p-0 rounded-lg text-slate-400"
                                        onClick={() => setInquiryActionModal({ open: true, type: 'view_history', inquiry: inq })}
                                      >
                                        <Clock className="h-4 w-4" />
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
                          </>
                        )}
                      </TableBody>
                    </Table>

                    {filteredInqList.length > 0 && (
                      <Pagination
                        currentPage={inquiriesPage}
                        totalRecords={filteredInqList.length}
                        pageSize={inquiriesPageSize}
                        onPageChange={setInquiriesPage}
                        onPageSizeChange={(sz) => {
                          setInquiriesPageSize(sz);
                          setInquiriesPage(1);
                        }}
                      />
                    )}
                  </>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="payments" className="space-y-6">
          <Tabs value={expenseSubTab} onValueChange={setExpenseSubTab} className="w-full">
            <TabsList className="bg-slate-100 p-3.5 rounded-2xl mb-8 flex flex-wrap h-auto gap-2.5 shadow-inner">
              <TabsTrigger value="platform_fees" className="rounded-xl font-bold py-2.5 flex-1 min-w-[140px] lg:min-w-0 data-[state=active]:bg-white data-[state=active]:shadow-sm">Platform Fees</TabsTrigger>
              <TabsTrigger value="platform_revenue" className="rounded-xl font-bold py-2.5 flex-1 min-w-[140px] lg:min-w-0 data-[state=active]:bg-white data-[state=active]:shadow-sm">Library Revenue</TabsTrigger>
              <TabsTrigger value="expenses_profit" className="rounded-xl font-bold py-2.5 w-full lg:w-auto lg:flex-1 data-[state=active]:bg-white data-[state=active]:shadow-sm">Expenses & Profit</TabsTrigger>
            </TabsList>

            <TabsContent value="platform_fees" className="space-y-6">
              {myInvoices.length > 0 && (
                <Card className="border-none shadow-xl bg-orange-50/50">
                  <CardHeader>
                    <CardTitle className="text-lg font-bold">Platform Invoices</CardTitle>
                    <CardDescription>Your billing history for LibStack SaaS platform</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isMobile ? (
                      <div className="space-y-4">
                        {myInvoices.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)).map(inv => (
                          <div key={inv.id} className="p-4 rounded-xl border border-slate-100 bg-white/50 shadow-sm space-y-3">
                            <div className="flex justify-between items-center">
                              <div className="font-bold flex items-center gap-2">
                                {inv.billingMonth}
                                {inv.version && inv.version > 1 && (
                                  <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">Updated</Badge>
                                )}
                              </div>
                              <Badge variant={inv.status === 'paid' ? 'default' : 'outline'} className={inv.status === 'pending' ? 'border-orange-500 text-orange-600' : ''}>
                                {inv.status}
                              </Badge>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                              <div className="flex flex-col">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">Active Seats</span>
                                <span className="font-medium text-slate-700">{Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')}</span>
                              </div>
                              <div className="flex flex-col items-end">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">Amount</span>
                                <span className={`font-bold text-lg ${inv.version && inv.version > 1 ? 'text-amber-600' : 'text-slate-900'}`}>₹{roundVal(inv.finalAmount)}</span>
                              </div>
                            </div>
                            {inv.status === 'paid' && inv.paidAt && (
                              <p className="text-[10px] text-slate-500 font-bold italic">
                                Paid on {format(toJSDate(inv.paidAt)!, 'dd MMM yyyy')}
                              </p>
                            )}
                            <div className="flex gap-2 pt-2 border-t border-slate-100">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => downloadInvoicePDF(inv, library)}
                                className="flex-1 h-9 gap-2 rounded-lg text-slate-600 border-slate-200 font-bold"
                              >
                                <EyeIcon className="h-4 w-4" />
                                View
                              </Button>
                              {inv.status === 'pending' && isAdmin && (
                                <Button 
                                  size="sm" 
                                  onClick={() => setPayingInvoice(inv)}
                                  className="flex-1 rounded-lg font-bold bg-primary h-9"
                                >
                                  Pay Now
                                </Button>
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
                            <TableHead className="text-center">Active Seats</TableHead>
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
                              <TableCell className="text-center">{Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')}</TableCell>
                              <TableCell className={`font-bold ${inv.version && inv.version > 1 ? 'text-amber-600' : ''}`}>
                                ₹{roundVal(inv.finalAmount)}
                              </TableCell>
                              <TableCell>
                                <Badge variant={inv.status === 'paid' ? 'default' : 'outline'} className={inv.status === 'pending' ? 'border-orange-500 text-orange-600' : ''}>
                                  {inv.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right flex items-center justify-end gap-2">
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  onClick={() => downloadInvoicePDF(inv, library)}
                                  className="h-8 px-2 flex items-center gap-2 text-slate-500 hover:text-primary"
                                >
                                  <EyeIcon className="h-4 w-4" />
                                  <span className="hidden sm:inline">View</span>
                                </Button>
                                {inv.status === 'pending' ? (
                                  isAdmin ? (
                                    <Button 
                                      size="sm" 
                                      onClick={() => setPayingInvoice(inv)}
                                      className="rounded-xl font-bold bg-primary shadow-sm hover:shadow-md transition-all h-8 px-4"
                                    >
                                      Pay ₹{roundVal(inv.finalAmount)}
                                    </Button>
                                  ) : (
                                    <Badge variant="outline" className="text-orange-600 border-orange-200">Pending</Badge>
                                  )
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 font-bold whitespace-nowrap">Paid on {inv.paidAt && toJSDate(inv.paidAt) ? format(toJSDate(inv.paidAt)!, 'dd/MM/yy') : '--'}</span>
                                  </div>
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
            </TabsContent>

            <TabsContent value="platform_revenue" className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-none shadow-xl">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Collected Revenue</CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-success" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-extrabold text-success">
                      ₹{roundVal(bills.filter(b => b.status === 'paid').reduce((sum, b) => sum + b.amount, 0)).toLocaleString()}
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
                      ₹{roundVal(bills.filter(b => b.status === 'pending').reduce((sum, b) => sum + b.amount, 0)).toLocaleString()}
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-xl">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Verifying</CardTitle>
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
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={filterStatus} onValueChange={(v: any) => setFilterStatus(v)}>
                      <SelectTrigger className="w-[140px] rounded-xl"><SelectValue placeholder="Status" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                        <SelectItem value="verifying">Verifying</SelectItem>
                      </SelectContent>
                    </Select>
                    {filterStatus !== 'all' && (
                      <Button variant="ghost" onClick={() => setFilterStatus('all')} className="h-10 rounded-xl px-2">Clear</Button>
                    )}
                  </div>
                  {isAdmin && (
                    <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 w-full md:w-auto">
                      <Button 
                        className="gap-2 rounded-xl bg-slate-900 text-white h-11 px-6 font-bold shadow-lg shadow-slate-900/10 w-full md:w-auto"
                        onClick={handleGenerateMonthlyBills}
                        disabled={isProcessing}
                      >
                        {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}
                        Generate Monthly Bills
                      </Button>
                      <Button 
                        className="gap-2 rounded-xl bg-slate-900 text-white h-11 px-6 font-bold shadow-lg shadow-slate-900/10 w-full md:w-auto"
                        onClick={handleBatchRenewAllDue}
                        disabled={isProcessing}
                      >
                        {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}
                        Batch Renew All Due
                      </Button>
                      <Button 
                        variant="outline" 
                        className="gap-2 rounded-xl h-11 px-6 font-bold w-full md:w-auto border-slate-200"
                        onClick={() => {
                          const pendingCount = bills.filter(b => b.status === 'pending').length;
                          if (pendingCount === 0) return toast.info('No pending bills found');
                          toast.success(`Sent reminders for ${pendingCount} pending bills.`);
                        }}
                      >
                        Send Reminders to All Pending
                      </Button>
                    </div>
                  )}
                </CardHeader>
                <CardContent>
                  {(() => {
                    const filteredBills = bills.filter(bill => {
                      return filterStatus === 'all' || bill.status === filterStatus;
                    }).sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));

                    return (
                      <>
                        {isMobile ? (
                          <div className="space-y-4">
                            {paginate(filteredBills, paymentsPage, paymentsPageSize).map((bill) => {
                              const student = students.find(s => s.uid === bill.studentUid || s.id === bill.studentUid);
                              return (
                                <div key={bill.id} className="p-4 rounded-xl border border-slate-100 bg-white/50 shadow-sm space-y-3">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <h3 className="font-bold text-slate-900">{student?.name || 'Unknown'}</h3>
                                      <p className="text-xs text-slate-500">{student?.phone || 'No phone'}</p>
                                    </div>
                                    <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                      bill.status === 'paid' ? 'bg-success/5 text-success border-success/10' :
                                      bill.status === 'verifying' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                      'bg-orange-50 text-orange-600 border-orange-100'
                                    }`}>
                                      {bill.status}
                                    </Badge>
                                  </div>
                                  <div className="flex justify-between items-center py-2 border-y border-slate-50">
                                    <div className="flex flex-col">
                                      <span className="text-[10px] text-slate-400 font-bold uppercase">Amount</span>
                                      <span className="font-bold text-slate-900">₹{roundVal(bill.amount)}</span>
                                    </div>
                                    <div className="flex flex-col items-end">
                                      <span className="text-[10px] text-slate-400 font-bold uppercase">Date</span>
                                      <span className="text-xs text-slate-600">{bill.createdAt && toJSDate(bill.createdAt) ? format(toJSDate(bill.createdAt)!, 'MMM dd, yyyy') : '--'}</span>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap gap-2 pt-1">
                                    {bill.status === 'pending' && (
                                      <Button size="sm" variant="outline" className="flex-1 h-9 rounded-lg text-primary border-primary/20 font-bold"
                                        onClick={() => {
                                          if (student?.phone) window.open(`https://wa.me/91${student.phone}?text=Hi%20${student.name},%20your%20library%20payment%20of%20Rs.${roundVal(bill.amount)}%20is%20pending.%20Please%20pay%20via%20the%20app.`, '_blank');
                                          else toast.error('No phone number found');
                                        }}
                                      >Reminder</Button>
                                    )}
                                    {bill.status === 'verifying' && canManagePayments && (
                                      <Button size="sm" variant="outline" className="flex-1 h-9 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold"
                                        onClick={() => setVerifyingBill({bill, student})}
                                      >Review</Button>
                                    )}
                                    {bill.status === 'pending' && canManagePayments && (
                                      <div className="flex flex-col gap-2">
                                        <Button size="sm" className="flex-1 h-9 rounded-lg bg-slate-900 border-none font-bold text-white shadow-sm"
                                          onClick={() => setVerifyingBill({bill, student: student!})}
                                        >Verify Payment</Button>
                                        <Button size="sm" variant="destructive" className="flex-1 h-9 rounded-lg font-bold text-white shadow-sm"
                                            onClick={async () => {
                                              if (confirm('Are you sure you want to delete this bill?')) {
                                                try {
                                                  await deleteDoc(doc(db, 'bills', bill.id));
                                                  toast.success('Bill deleted successfully!');
                                                } catch (e) { toast.error('Failed to delete bill'); }
                                              }
                                          }}
                                        >Delete</Button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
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
                              {paginate(filteredBills, paymentsPage, paymentsPageSize).map((bill) => {
                                const student = students.find(s => s.uid === bill.studentUid || s.id === bill.studentUid);
                                return (
                                  <TableRow key={bill.id}>
                                    <TableCell className="font-bold">{student?.name || 'Unknown'}</TableCell>
                                    <TableCell>{student?.phone}</TableCell>
                                    <TableCell className="font-bold">₹{roundVal(bill.amount)}</TableCell>
                                    <TableCell>
                                      <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                        bill.status === 'paid' ? 'bg-success/5 text-success border-success/10' :
                                        bill.status === 'verifying' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                        'bg-orange-50 text-orange-600 border-orange-100'
                                      }`}>
                                        {bill.status}
                                      </Badge>
                                    </TableCell>
                                    <TableCell className="text-slate-500">{bill.createdAt && toJSDate(bill.createdAt) ? format(toJSDate(bill.createdAt)!, 'MMM dd, yyyy') : '--'}</TableCell>
                                    <TableCell className="text-right flex items-center justify-end gap-2">
                                      {bill.status === 'pending' && (
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-8 rounded-xl text-primary"
                                          onClick={() => {
                                            if (student?.phone) {
                                              window.open(`https://wa.me/91${student.phone}?text=Hi%20${student.name},%20your%20library%20payment%20of%20Rs.${roundVal(bill.amount)}%20is%20pending.%20Please%20pay%20via%20the%20app.`, '_blank');
                                            } else {
                                              toast.error('No phone number found');
                                            }
                                          }}
                                        >
                                          Reminder
                                        </Button>
                                      )}
                                      {bill.status === 'verifying' && canManagePayments && (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-8 rounded-xl bg-blue-50 text-blue-600 border-blue-100"
                                          onClick={() => setVerifyingBill({bill, student})}
                                        >
                                          Verify Payment
                                        </Button>
                                      )}
                                      {bill.status === 'pending' && canManagePayments && (
                                        <Button
                                          size="sm"
                                          className="h-8 rounded-xl bg-slate-900 border-none px-4 text-white"
                                          onClick={() => setVerifyingBill({bill, student: student!})}
                                        >
                                          Verify Payment
                                        </Button>
                                      )}
                                      {bill.status === 'pending' && canManagePayments && (
                                        <Button
                                          size="sm"
                                          variant="destructive"
                                          className="h-8 rounded-xl px-4"
                                          onClick={async () => {
                                            if (confirm('Are you sure you want to delete this bill?')) {
                                              try {
                                                await deleteDoc(doc(db, 'bills', bill.id));
                                                toast.success('Bill deleted successfully!');
                                              } catch (e) {
                                                toast.error('Failed to delete bill');
                                              }
                                            }
                                          }}
                                        >
                                          Delete
                                        </Button>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        )}
                        {filteredBills.length > 0 && (
                          <Pagination
                            currentPage={paymentsPage}
                            totalRecords={filteredBills.length}
                            pageSize={paymentsPageSize}
                            onPageChange={setPaymentsPage}
                            onPageSizeChange={(sz) => {
                              setPaymentsPageSize(sz);
                              setPaymentsPage(1);
                            }}
                          />
                        )}
                      </>
                    );
                  })()}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="expenses_profit" className="space-y-6">
              {(() => {
                const reportMonth = new Date(reportDate);
                const filteredBills = bills.filter(b => b.status === 'paid' && b.paidAt && isSameMonth(toJSDate(b.paidAt)!, reportMonth));
                const filteredInvoices = myInvoices.filter(i => i.billingMonth === format(reportMonth, 'MMMM yyyy'));
                const filteredExpenses = expenses.filter(e => isSameMonth(toJSDate(e.date)!, reportMonth));

                const totalRevenue = roundVal(filteredBills.reduce((sum, b) => sum + b.amount, 0));
                const totalFees = roundVal(filteredInvoices.reduce((sum, i) => sum + i.finalAmount, 0));
                const totalExpenses = roundVal(filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0));
                const finalProfit = totalRevenue - totalFees - totalExpenses;

                return (
                  <>
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                      <Card className="border-none shadow-xl bg-green-50">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xs font-bold uppercase tracking-wider text-green-600">Student Revenue (+)</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-3xl font-extrabold text-green-700">₹{totalRevenue.toLocaleString()}</div>
                        </CardContent>
                      </Card>
                      <Card className="border-none shadow-xl bg-card">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xs font-bold uppercase tracking-wider text-red-600">Platform Fees (-)</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-3xl font-extrabold text-red-700">₹{totalFees.toLocaleString()}</div>
                        </CardContent>
                      </Card>
                      <Card className="border-none shadow-xl bg-orange-50">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xs font-bold uppercase tracking-wider text-orange-600">Expenses (-)</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-3xl font-extrabold text-orange-700">₹{totalExpenses.toLocaleString()}</div>
                        </CardContent>
                      </Card>
                      <Card className={cn("border-none shadow-2xl", finalProfit >= 0 ? "bg-primary text-white" : "bg-red-900 text-white")}>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xs font-bold uppercase tracking-wider opacity-80">Net Profit / Loss</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-3xl font-extrabold">₹{roundVal(finalProfit).toLocaleString()}</div>
                        </CardContent>
                      </Card>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-3">
                      <Card className="border-none shadow-xl lg:col-span-1">
                        <CardHeader>
                          <CardTitle className="text-lg font-bold">Add Expense</CardTitle>
                          <CardDescription>Record a new operational cost</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="space-y-2">
                             <Label>Select Month</Label>
                             <Input 
                               type="month" 
                               value={reportDate} 
                               onChange={e => setReportDate(e.target.value)}
                               className="rounded-xl"
                             />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="expLabel">Expense Label</Label>
                            <Input 
                              id="expLabel" 
                              placeholder="e.g. Electricity Bill, Rent" 
                              className="rounded-xl"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const amountInput = document.getElementById('expAmount') as HTMLInputElement;
                                  amountInput?.focus();
                                }
                              }}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="expAmount">Amount (₹)</Label>
                            <Input 
                              id="expAmount" 
                              type="number" 
                              placeholder="0" 
                              className="rounded-xl"
                            />
                          </div>
                          <Button 
                            className="w-full rounded-xl font-bold h-11 bg-slate-900 flex items-center justify-center gap-1.5"
                            disabled={isSubmitting}
                            onClick={async () => {
                              const labelInput = document.getElementById('expLabel') as HTMLInputElement;
                              const amountInput = document.getElementById('expAmount') as HTMLInputElement;
                              const label = labelInput.value.trim();
                              const amount = Number(amountInput.value);

                              if (!label || isNaN(amount) || amount <= 0) {
                                return toast.error('Please enter a valid label and amount');
                              }

                              setIsSubmitting(true);
                              try {
                                await addDoc(collection(db, 'expenses'), {
                                  libraryId: library?.id,
                                  label,
                                  amount: roundVal(amount),
                                  date: new Date(),
                                  createdAt: serverTimestamp()
                                });
                                labelInput.value = '';
                                amountInput.value = '';
                                toast.success('Expense added successfully');
                              } catch (e) {
                                toast.error('Failed to add expense');
                              } finally {
                                setIsSubmitting(false);
                              }
                            }}
                          >
                            {isSubmitting ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin text-white" />
                                Adding...
                              </>
                            ) : (
                              <>
                                <Plus className="w-4 h-4 mr-2" /> Add Expense
                              </>
                            )}
                          </Button>
                        </CardContent>
                      </Card>

                      <Card className="border-none shadow-xl lg:col-span-2">
                        <CardHeader>
                          <CardTitle className="text-lg font-bold">Expense History</CardTitle>
                          <CardDescription>Recent library expenses</CardDescription>
                        </CardHeader>
                        <CardContent>
                          {isMobile ? (
                            <div className="space-y-4">
                              {paginate(expenses.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)), expensesPage, expensesPageSize).map(exp => (
                                <div key={exp.id} className="p-4 rounded-xl border border-slate-100 bg-white/50 shadow-sm space-y-3">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <h3 className="font-bold text-slate-900">{exp.label}</h3>
                                      <p className="text-xs text-slate-500">
                                        {exp.date && toJSDate(exp.date) ? format(toJSDate(exp.date)!, 'MMM dd, yyyy') : '--'}
                                      </p>
                                    </div>
                                    <div className="text-right">
                                      <p className="font-black text-slate-900 mb-1">₹{roundVal(exp.amount)}</p>
                                      {isAdmin && (
                                        <Button 
                                          variant="ghost" 
                                          size="sm" 
                                          className="h-8 w-8 text-slate-300 hover:text-red-500 p-0 flex items-center justify-center"
                                          disabled={deletingExpenseId === exp.id}
                                          onClick={async () => {
                                            if (confirm('Are you sure you want to delete this expense? This action cannot be undone.')) {
                                              setDeletingExpenseId(exp.id);
                                              try {
                                                await deleteDoc(doc(db, 'expenses', exp.id));
                                                toast.success('Expense deleted');
                                              } catch (e) {
                                                toast.error('Failed to delete expense');
                                              } finally {
                                                setDeletingExpenseId(null);
                                              }
                                            }
                                          }}
                                        >
                                          {deletingExpenseId === exp.id ? (
                                            <Loader2 className="h-4 w-4 animate-spin text-red-500" />
                                          ) : (
                                            <Trash2 className="h-4 w-4" />
                                          )}
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                              {expenses.length === 0 && (
                                <div className="text-center py-10 text-slate-400 italic bg-white/50 rounded-xl">No expenses recorded yet.</div>
                              )}
                            </div>
                          ) : (
                            <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Label</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                                <TableHead className="text-right"></TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {paginate(expenses.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)), expensesPage, expensesPageSize).map(exp => (
                                <TableRow key={exp.id}>
                                  <TableCell className="font-bold text-slate-700">{exp.label}</TableCell>
                                  <TableCell className="text-xs text-slate-500">
                                    {exp.date && toJSDate(exp.date) ? format(toJSDate(exp.date)!, 'MMM dd, yyyy') : '--'}
                                  </TableCell>
                                  <TableCell className="text-right font-black text-slate-900">₹{roundVal(exp.amount)}</TableCell>
                                  <TableCell className="text-right">
                                    {isAdmin && (
                                      <Button 
                                        variant="ghost" 
                                        size="icon-xs" 
                                        className="h-8 w-8 text-slate-300 hover:text-red-500 flex items-center justify-center"
                                        disabled={deletingExpenseId === exp.id}
                                        onClick={async () => {
                                          if (confirm('Are you sure you want to delete this expense? This action cannot be undone.')) {
                                            setDeletingExpenseId(exp.id);
                                            try {
                                              await deleteDoc(doc(db, 'expenses', exp.id));
                                              toast.success('Expense deleted');
                                            } catch (e) {
                                              toast.error('Failed to delete expense');
                                            } finally {
                                              setDeletingExpenseId(null);
                                            }
                                          }
                                        }}
                                      >
                                        {deletingExpenseId === exp.id ? (
                                          <Loader2 className="h-4 w-4 animate-spin text-red-500" />
                                        ) : (
                                          <Trash2 className="h-4 w-4" />
                                        )}
                                      </Button>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                              {expenses.length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={4} className="text-center py-10 text-slate-400 italic">No expenses recorded yet.</TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                          )}
                          {expenses.length > 0 && (
                            <Pagination
                              currentPage={expensesPage}
                              totalRecords={expenses.length}
                              pageSize={expensesPageSize}
                              onPageChange={setExpensesPage}
                              onPageSizeChange={(sz) => {
                                setExpensesPageSize(sz);
                                setExpensesPage(1);
                              }}
                            />
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  </>
                );
              })()}
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="office_group">
          <Tabs value={officeSubTab} onValueChange={setOfficeSubTab} className="w-full">
            <TabsList className="bg-slate-100 p-1 rounded-xl mb-6 flex flex-wrap h-auto gap-1">
              {isAdmin && <TabsTrigger value="staff" className="rounded-lg font-bold py-2 flex-1 min-w-[120px]">Staff</TabsTrigger>}
              <TabsTrigger value="settings" className="rounded-lg font-bold py-2 flex-1 min-w-[120px]">Settings</TabsTrigger>
            </TabsList>
            {isAdmin && (
              <TabsContent value="staff" className="space-y-6">
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold">Staff Management</CardTitle>
                  <CardDescription>Manage your library staff</CardDescription>
                </div>
              <Dialog open={isAddingStaff} onOpenChange={setIsAddingStaff}>
                <DialogTrigger render={
                  <Button className="rounded-xl"><Plus className="mr-2 h-4 w-4" /> Add Staff</Button>
                } />
                <DialogContent className="rounded-3xl">
                  <DialogHeader>
                    <DialogTitle>Add New Staff</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <Input placeholder="Name" value={newStaff.name} onChange={e => setNewStaff({...newStaff, name: e.target.value})} />
                    <div className="space-y-1">
                      <Input placeholder="Email" value={newStaff.email} onChange={e => setNewStaff({...newStaff, email: e.target.value})} className={staffEmailError ? "border-red-500" : ""} />
                      {staffEmailError && (
                        <p className="text-[10px] text-red-600 font-bold uppercase leading-tight">{staffEmailError}</p>
                      )}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleAddStaff} disabled={isSubmitting || !!staffEmailError} className="rounded-xl flex items-center justify-center gap-1.5">
                      {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      {isSubmitting ? 'Submitting...' : 'Submit'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="grid gap-3">
                  {paginate(staff, staffPage, staffPageSize).map(s => (
                    <div key={s.uid} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-2">
                      <div className="flex justify-between items-start">
                        <div className={cn(s.approvalStatus === 'disabled' && "opacity-50")}>
                          <div className="font-bold text-sm flex items-center gap-2">
                            {s.name}
                            {s.approvalStatus === 'disabled' && <Badge variant="outline" className="text-[8px] bg-red-50 text-red-600 border-red-100 uppercase">Disabled</Badge>}
                          </div>
                          <div className="text-xs text-slate-500">{s.email}</div>
                        </div>
                        {user.role === 'library-admin' && (
                          <div className="flex items-center gap-1">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/5 rounded-lg border-none"
                              onClick={() => setEditingStaff(s)}
                              title="Edit Staff"
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className={cn("h-8 w-8 rounded-lg border-none", s.approvalStatus === 'disabled' ? "text-success hover:bg-success/5" : "text-amber-500 hover:bg-amber-50")}
                              onClick={() => handleToggleStaffStatus(s)}
                              title={s.approvalStatus === 'disabled' ? "Enable Staff" : "Disable Staff"}
                            >
                              {s.approvalStatus === 'disabled' ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border-none"
                              onClick={() => setStaffToDelete(s)}
                              title="Delete Staff"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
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
                       <TableHead>Status</TableHead>
                       <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginate(staff, staffPage, staffPageSize).map(s => (
                      <TableRow key={s.uid} className={s.approvalStatus === 'disabled' ? "opacity-60 bg-slate-50/50" : ""}>
                        <TableCell className="font-medium">{s.name}</TableCell>
                        <TableCell className="text-slate-500">{s.email}</TableCell>
                        <TableCell className="capitalize">{s.role.replace('library-', '')}</TableCell>
                        <TableCell>
                          {s.approvalStatus === 'disabled' ? (
                            <Badge variant="outline" className="bg-red-50 text-red-600 border-red-100 text-[10px] uppercase">Disabled</Badge>
                          ) : (
                            <Badge variant="outline" className="bg-success/5 text-success border-success/10 text-[10px] uppercase">Active</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {user.role === 'library-admin' && (
                            <div className="flex items-center justify-end gap-1">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/5 rounded-lg border-none"
                                onClick={() => setEditingStaff(s)}
                                title="Edit Staff"
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className={cn("h-8 w-8 rounded-lg border-none", s.approvalStatus === 'disabled' ? "text-success hover:bg-success/5" : "text-amber-500 hover:bg-amber-50")}
                                onClick={() => handleToggleStaffStatus(s)}
                                title={s.approvalStatus === 'disabled' ? "Enable Staff" : "Disable Staff"}
                              >
                                {s.approvalStatus === 'disabled' ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border-none"
                                onClick={() => setStaffToDelete(s)}
                                title="Delete Staff"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {staff.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-8 text-slate-400">No staff found</TableCell></TableRow>}
                  </TableBody>
                </Table>
              )}
              {staff.length > 0 && (
                <Pagination
                  currentPage={staffPage}
                  totalRecords={staff.length}
                  pageSize={staffPageSize}
                  onPageChange={setStaffPage}
                  onPageSizeChange={(sz) => {
                    setStaffPageSize(sz);
                    setStaffPage(1);
                  }}
                />
              )}
            </CardContent>
          </Card>

          <Dialog open={!!staffToDelete} onOpenChange={(open) => !open && setStaffToDelete(null)}>
            <DialogContent className="rounded-3xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                  Remove Staff
                </DialogTitle>
                <CardDescription className="pt-2">
                  This will immediately revoke this staff member's access to your library. The account will remain available and can later be assigned to another library using the same email.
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
                      Removing...
                    </>
                  ) : (
                    'Remove Staff'
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={!!editingStaff} onOpenChange={(open) => !open && setEditingStaff(null)}>
            <DialogContent className="rounded-3xl">
              <DialogHeader>
                <DialogTitle>Edit Staff Member</DialogTitle>
                <DialogDescription>Update name or role for this staff member.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-staff-name">Full Name</Label>
                  <Input 
                    id="edit-staff-name"
                    value={editingStaff?.name || ''} 
                    onChange={e => setEditingStaff(prev => prev ? {...prev, name: e.target.value} : null)} 
                    className="rounded-xl h-11"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-staff-role">Role</Label>
                  <Select 
                    value={editingStaff?.role || 'library-staff'} 
                    onValueChange={(v: any) => setEditingStaff(prev => prev ? {...prev, role: v} : null)}
                  >
                    <SelectTrigger className="rounded-xl h-11">
                      <SelectValue placeholder="Select Role" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="library-admin">Library Admin</SelectItem>
                      <SelectItem value="library-staff">Library Staff</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Email</Label>
                  <Input 
                    value={editingStaff?.email || ''} 
                    disabled 
                    className="rounded-xl h-11 bg-slate-50 cursor-not-allowed border-slate-100"
                  />
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Email cannot be changed</p>
                </div>
              </div>
              <DialogFooter>
                <Button 
                  variant="outline" 
                  onClick={() => setEditingStaff(null)} 
                  className="rounded-xl h-11"
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button 
                  onClick={handleUpdateStaff} 
                  disabled={isSubmitting} 
                  className="rounded-xl h-11 px-8 shadow-lg shadow-primary/20"
                >
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Changes
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>
        )}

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
                  
                  <div className="grid gap-2">
                    <Label htmlFor="defaultTheme">Default Library Theme</Label>
                    <Select 
                      value={library.defaultTheme || 'light'} 
                      onValueChange={(v: any) => setLibrary({...library, defaultTheme: v})}
                    >
                      <SelectTrigger className="rounded-xl font-medium">
                        <SelectValue placeholder="Select Default Theme" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        {Object.keys(themes).map(key => (
                            <SelectItem key={key} value={key}>{themes[key as keyof typeof themes].name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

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
                    <div className="bg-card p-6 rounded-2xl border border-border flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-muted rounded-xl">
                            <AlertTriangle className="h-5 w-5 text-primary" />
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
                  </div>
                </div>
              
              <div className="flex justify-end border-t border-slate-100 pt-6 mt-6">
                {(user.role === 'library-admin' || user.role === 'library-staff') && (
                  <Button 
                    className="w-full md:w-auto rounded-xl bg-primary shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all font-bold h-12 px-8"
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
                    Save Library Settings
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>

      {/* 🚀 SHARED PLATFORM PAYMENT DIALOG */}
      <Dialog open={!!payingInvoice} onOpenChange={(open) => {
        if (!open) {
          closePaymentDialog();
        }
      }}>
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
                        ref={fileInputRef}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          setScreenshotError(null);
                          if (file) {
                            const maxSizeBytes = 5 * 1024 * 1024;
                            if (file.size > maxSizeBytes) {
                              setScreenshotError("File size must be less than or equal to 5 MB.");
                              setScreenshotName('');
                              setInvoiceScreenshot(null);
                              if (e.target) {
                                e.target.value = '';
                              }
                              return;
                            }
                            setScreenshotName(file.name);
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setInvoiceScreenshot(reader.result as string);
                            };
                            reader.readAsDataURL(file);
                          } else {
                            setScreenshotName('');
                            setInvoiceScreenshot(null);
                          }
                        }}
                        className="rounded-xl border-slate-200 h-9 cursor-pointer text-[10px]"
                      />
                      {screenshotName && !screenshotError && (
                        <p className="text-[10px] text-green-600 font-bold mt-1">Selected: {screenshotName}</p>
                      )}
                      {screenshotError && (
                        <p className="text-[10px] text-red-600 font-bold mt-1">{screenshotError}</p>
                      )}
                    </div>
                  </div>

                  <DialogFooter className="bg-slate-50 rounded-b-3xl -mx-4 -mb-4 p-4 mt-2 flex-col sm:flex-col gap-3">
                      <p className="text-center text-[10px] text-slate-500 font-medium leading-relaxed">
                        The Super Admin will verify your transaction details and mark the invoice as paid.
                      </p>
                      <Button 
                        onClick={handleSimulatePlatformPayment} 
                        disabled={isPaymentSimulating || !!screenshotError}
                        className="w-full rounded-xl h-12 font-bold text-sm shadow-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-1.5"
                      >
                        {isPaymentSimulating && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isPaymentSimulating ? "Submitting..." : "Submit Payment Details"}
                      </Button>
                      <Button 
                        variant="ghost"
                        onClick={closePaymentDialog}
                        disabled={isPaymentSimulating}
                        className="w-full rounded-xl h-10 font-medium text-xs text-slate-500 hover:text-slate-800"
                      >
                        Cancel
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
      <Dialog open={!!verifyingBill} onOpenChange={(open) => {
        if (!open) {
          setVerifyingBill(null);
          setRejectionReason('');
        }
      }}>
        <DialogContent className="rounded-3xl max-w-md overflow-hidden p-0">
          {verifyingBill && (
            <>
              <DialogHeader className="bg-slate-50 p-6 border-b border-slate-100">
                <DialogTitle className="text-xl font-bold">Payment Verification</DialogTitle>
                <DialogDescription className="text-xs">
                  Reviewing payment for <span className="font-bold text-slate-900">{verifyingBill.student?.name || 'Student'}</span> for amount <span className="font-bold text-success">₹{verifyingBill.bill.amount}</span>
                </DialogDescription>
              </DialogHeader>
              
              <ScrollArea className="max-h-[60vh]">
                <div className="p-6 space-y-6">
                  <div className="grid gap-4">
                    {verifyingBill.bill.transactionId && (
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                        <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Transaction ID / UTR</Label>
                        <div className="flex items-center justify-between">
                          <p className="font-mono text-sm font-bold text-slate-800 tracking-tight">{verifyingBill.bill.transactionId}</p>
                          <Button 
                            variant="ghost" 
                            size="icon-xs" 
                            onClick={() => {
                              copyToClipboard(verifyingBill.bill.transactionId!);
                              toast.success('ID copied');
                            }}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                    
                    {verifyingBill.bill.screenshotUrl ? (
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Payment Receipt</Label>
                        <div className="relative group overflow-hidden rounded-2xl border border-slate-200 bg-black/5 flex items-center justify-center min-h-[200px]">
                          <img 
                            src={verifyingBill.bill.screenshotUrl} 
                            alt="Payment screenshot" 
                            className="max-w-full h-auto object-contain max-h-[500px] transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button 
                              variant="secondary" 
                              size="sm" 
                              className="rounded-full font-bold shadow-xl"
                              onClick={() => {
                                const a = document.createElement('a');
                                a.href = verifyingBill.bill.screenshotUrl!;
                                a.download = `receipt_${verifyingBill.student?.name || 'student'}.jpg`;
                                a.click();
                              }}
                            >
                              <ExternalLink className="w-4 h-4 mr-2" />
                              Download Receipt
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center gap-3">
                        <div className="p-2 bg-orange-100 rounded-lg text-orange-600">
                           <Clock className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">No Payment Receipt Provided</p>
                          <p className="text-[10px] text-slate-500 font-medium">Verify via bank statement or cash collection.</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {verifyingBill.bill.rejectionHistory && verifyingBill.bill.rejectionHistory.length > 0 && (
                    <div className="bg-red-50/50 p-4 rounded-2xl border border-red-100 space-y-3">
                       <p className="text-[10px] font-black text-red-400 uppercase tracking-widest">Rejection History</p>
                       <div className="space-y-2">
                         {verifyingBill.bill.rejectionHistory.map((h, i) => (
                           <div key={i} className="text-xs text-red-700 bg-white p-2 rounded-lg border border-red-50 flex justify-between gap-4">
                             <span>{h.reason}</span>
                             <span className="text-[10px] text-red-300 font-bold whitespace-nowrap">{h.date ? format(new Date(h.date), 'MMM dd') : '--'}</span>
                           </div>
                         ))}
                       </div>
                    </div>
                  )}

                  <div className="pt-6 border-t border-dashed border-slate-200 space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="rejection-reason" className="text-sm font-bold text-slate-700">Rejection Reason</Label>
                        <span className="text-[10px] font-bold text-red-500 uppercase bg-red-50 px-2 py-0.5 rounded-full">Required for rejection</span>
                      </div>
                      <Select onValueChange={(val) => setRejectionReason(val)} value={rejectionReason}>
                        <SelectTrigger className="rounded-xl border-slate-200 h-11">
                          <SelectValue placeholder="Select or type a reason..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Invalid Transaction ID">Invalid Transaction ID</SelectItem>
                          <SelectItem value="Payment Failed / Not Received">Payment Failed / Not Received</SelectItem>
                          <SelectItem value="Incorrect Amount">Incorrect Amount</SelectItem>
                          <SelectItem value="Blurry / Unclear Receipt">Blurry / Unclear Receipt</SelectItem>
                          <SelectItem value="Payment Timeout">Payment Timeout</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input 
                        placeholder="Enter custom reason if needed..."
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="rounded-xl border-slate-200 mt-2"
                      />
                    </div>
                  </div>
                </div>
              </ScrollArea>

              <DialogFooter className="p-6 bg-slate-50 border-t border-slate-100 flex-row sm:justify-between gap-3">
                <Button
                  variant="outline"
                  className="flex-1 rounded-2xl h-12 font-bold border-2 border-red-100 text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 shadow-sm"
                  isLoading={isProcessingReject}
                  disabled={isProcessingApprove}
                  onClick={async () => {
                    if (!rejectionReason.trim()) {
                      toast.error('Rejection reason is compulsory');
                      return;
                    }
                    setIsProcessingReject(true);
                    try {
                      const billRef = doc(db, 'bills', verifyingBill.bill.id);
                      const existingHistory = verifyingBill.bill.rejectionHistory || [];
                      
                      await updateDoc(billRef, { 
                        status: 'rejected', 
                        rejectionReason: rejectionReason,
                        rejectionHistory: [
                          ...existingHistory,
                          { reason: rejectionReason, date: new Date().toISOString() }
                        ]
                      });

                      const q = query(
                        collection(db, 'student_payments'), 
                        where('billId', '==', verifyingBill.bill.id),
                        where('libraryId', '==', library.id)
                      );
                      const pSnap = await getDocs(q);
                      if (!pSnap.empty) {
                        await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {
                          status: 'rejected',
                          rejectionReason: rejectionReason
                        });
                      }

                      const studentObj = verifyingBill.student || students.find(s => s.id === verifyingBill.bill.studentUid || s.uid === verifyingBill.bill.studentUid);
                      const studentId = studentObj?.id || verifyingBill.bill.studentUid;

                      if (studentId) {
                        await updateDoc(doc(db, 'students', studentId), { 
                          paymentStatus: 'rejected',
                          status: 'pending'
                        });
                      }

                      toast.success('Status updated successfully.');
                      
                      if (studentId) {
                        await addDoc(collection(db, 'notifications'), {
                          user_uid: studentId,
                          title: 'Payment Rejected',
                          message: `Payment rejected due to: ${rejectionReason}`,
                          type: 'bill',
                          created_at: serverTimestamp(),
                          read: false
                        }).catch(err => console.error("Notification failed:", err));
                      }

                      setVerifyingBill(null);
                      setRejectionReason('');
                    } catch (e) {
                      handleFirestoreError(e, OperationType.UPDATE, 'bills/rejection');
                      toast.error('Something went wrong. Please try again.');
                    } finally {
                      setIsProcessingReject(false);
                    }
                  }}
                >
                  Reject
                </Button>
                <Button
                  className="flex-1 rounded-2xl h-12 font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-xl"
                  isLoading={isProcessingApprove}
                  disabled={isProcessingReject}
                  onClick={async () => {
                    setIsProcessingApprove(true);
                    try {
                      await updateDoc(doc(db, 'bills', verifyingBill.bill.id), { 
                        status: 'paid', 
                        paidAt: serverTimestamp(),
                        rejectionReason: null 
                      });

                      const studentObj = verifyingBill.student || students.find(s => s.id === verifyingBill.bill.studentUid || s.uid === verifyingBill.bill.studentUid);
                      const studentId = studentObj?.id || verifyingBill.bill.studentUid;
                      const studentName = studentObj?.name || 'Unknown';

                      const q = query(
                        collection(db, 'student_payments'), 
                        where('billId', '==', verifyingBill.bill.id),
                        where('libraryId', '==', library.id)
                      );
                      const pSnap = await getDocs(q);
                      if (!pSnap.empty) {
                        await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), { 
                          status: 'paid', 
                          paidAt: serverTimestamp() 
                        });
                      } else {
                        // Create payment record if it doesn't exist (e.g. cash walk-in)
                        await addDoc(collection(db, 'student_payments'), {
                          studentUid: studentId,
                          studentName: studentName,
                          libraryId: library?.id,
                          amount: verifyingBill.bill.amount,
                          method: 'cash',
                          status: 'paid',
                          paidAt: serverTimestamp(),
                          billId: verifyingBill.bill.id,
                          createdAt: serverTimestamp()
                        });
                      }

                      if (studentId) {
                        let newExpiry = new Date();
                        if (studentObj) {
                          const currentExpiry = (studentObj.expiryDate?.toDate ? studentObj.expiryDate.toDate() : (studentObj.expiryDate instanceof Date ? studentObj.expiryDate : new Date())) || new Date();
                          const isInitialOrExpired = studentObj.status === 'pending' || currentExpiry < new Date();
                          newExpiry = isInitialOrExpired ? currentExpiry : addMonths(currentExpiry, 1);
                        } else {
                          newExpiry = addMonths(new Date(), 1);
                        }

                        await updateDoc(doc(db, 'students', studentId), { 
                          lastPayment: serverTimestamp(), 
                          status: 'active',
                          paymentStatus: 'paid',
                          expiryDate: newExpiry 
                        });

                        // Send notification within same scope where newExpiry is available
                        await addDoc(collection(db, 'notifications'), {
                          user_uid: studentId,
                          title: 'Payment Verified',
                          message: `Payment verified successfully.`,
                          type: 'bill',
                          created_at: serverTimestamp(),
                          read: false
                        }).catch(err => console.error("Notification failed:", err));
                      }

                      toast.success('Status updated successfully.');

                      setVerifyingBill(null);
                      setRejectionReason('');
                    } catch (e) {
                      handleFirestoreError(e, OperationType.UPDATE, 'bills/approval');
                      toast.error('Something went wrong. Please try again.');
                    } finally {
                      setIsProcessingApprove(false);
                    }
                  }}
                >
                  Mark as Done
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={inquiryActionModal.open} onOpenChange={(open) => setInquiryActionModal({ ...inquiryActionModal, open })}>
        <DialogContent className="rounded-3xl w-[95%] max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-bold text-xl">
              {inquiryActionModal.type === 'convert' && <><CheckCircle2 className="text-success h-6 w-6" /> Convert Inquiry</>}
              {inquiryActionModal.type === 'reject' && <><XCircle className="text-danger h-6 w-6" /> Reject Inquiry</>}
              {inquiryActionModal.type === 'follow_up' && <><Calendar className="text-amber-600 h-6 w-6" /> Complete Follow-up</>}
              {inquiryActionModal.type === 'view_history' && <><Clock className="text-primary h-6 w-6" /> Inquiry History</>}
            </DialogTitle>
            <DialogDescription className="font-medium text-slate-500">
              {inquiryActionModal.inquiry?.name} • {inquiryActionModal.inquiry?.phone}
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            {inquiryActionModal.type === 'view_history' ? (
              <ScrollArea className="h-[350px] pr-4 -mr-2">
                <div className="space-y-6 pl-2">
                  {inquiryActionModal.inquiry?.history?.length ? (
                    inquiryActionModal.inquiry.history.slice().sort((a,b) => (toJSDate(b.date)?.getTime() || 0) - (toJSDate(a.date)?.getTime() || 0)).map((h, i) => (
                      <div key={i} className="flex gap-4 relative">
                        {i !== (inquiryActionModal.inquiry?.history?.length || 0) - 1 && (
                          <div className="absolute left-[15px] top-8 bottom-[-24px] w-0.5 bg-slate-100" />
                        )}
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border-2 z-10 ${
                          h.type === 'convert' ? 'bg-success/10 border-success text-success' :
                          h.type === 'reject' ? 'bg-danger/10 border-danger text-danger' :
                          h.type === 'create' ? 'bg-primary/10 border-primary text-primary' :
                          'bg-amber-100 border-amber-500 text-amber-600'
                        }`}>
                          {h.type === 'convert' && <CheckCircle2 className="h-4 w-4" />}
                          {h.type === 'reject' && <XCircle className="h-4 w-4" />}
                          {h.type === 'create' && <Plus className="h-4 w-4" />}
                          {h.type === 'follow_up' && <Calendar className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 pb-2">
                          <div className="flex justify-between items-center mb-1.5">
                            <span className="text-[10px] font-extrabold text-slate-800 uppercase tracking-widest px-2 py-0.5 rounded-full bg-slate-100">
                              {h.type.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold">
                              {h.date && toJSDate(h.date) ? format(toJSDate(h.date)!, 'MMM dd, hh:mm a') : '...'}
                            </span>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 shadow-sm">
                            <p className="text-sm text-slate-600 leading-relaxed">
                              {h.comment}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
                      <MessageSquare className="h-8 w-8 opacity-20" />
                      <p className="text-sm font-medium">No history found for this inquiry.</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            ) : inquiryActionModal.type === 'follow_up' ? (
              <div className="space-y-6">
                {!followUpChoice ? (
                  <div className="grid grid-cols-1 gap-3">
                    <p className="text-sm font-bold text-slate-600 mb-1">What was the outcome of this follow-up?</p>
                    <Button 
                      variant="outline" 
                      className="h-14 rounded-2xl justify-start gap-4 px-6 border-slate-200 hover:border-success hover:bg-success/5 group transition-all"
                      onClick={() => setFollowUpChoice('joined')}
                    >
                      <div className="w-8 h-8 rounded-full bg-success/10 flex items-center justify-center group-hover:bg-success group-hover:text-white transition-all text-success">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-slate-900">Student Joined</p>
                        <p className="text-[10px] text-slate-500">Ready for onboarding</p>
                      </div>
                    </Button>
                    <Button 
                      variant="outline" 
                      className="h-14 rounded-2xl justify-start gap-4 px-6 border-slate-200 hover:border-amber-500 hover:bg-amber-50 group transition-all"
                      onClick={() => setFollowUpChoice('reschedule')}
                    >
                      <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center group-hover:bg-amber-500 group-hover:text-white transition-all text-amber-600">
                        <Calendar className="h-4 w-4" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-slate-900">Schedule Next Follow-up</p>
                        <p className="text-[10px] text-slate-500">Call back later</p>
                      </div>
                    </Button>
                    <Button 
                      variant="outline" 
                      className="h-14 rounded-2xl justify-start gap-4 px-6 border-slate-200 hover:border-red-500 hover:bg-red-50 group transition-all"
                      onClick={() => setFollowUpChoice('not_interested')}
                    >
                      <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center group-hover:bg-red-500 group-hover:text-white transition-all text-red-600">
                        <XCircle className="h-4 w-4" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-slate-900">Not Interested</p>
                        <p className="text-[10px] text-slate-500">Lost or closed</p>
                      </div>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 -ml-2 text-slate-500 hover:text-slate-900"
                      onClick={() => setFollowUpChoice(null)}
                    >
                      ← Back to options
                    </Button>
                    
                    <div className="grid gap-2">
                      <Label htmlFor="action-comment" className="font-bold flex items-center justify-between text-slate-700">
                        {followUpChoice === 'not_interested' ? 'Reason for Closing' : 'Conversation Summary'} 
                        <span className="text-[10px] text-red-500 uppercase font-extrabold tracking-wider bg-red-50 px-2 py-0.5 rounded-full">Mandatory</span>
                      </Label>
                      <textarea 
                        id="action-comment"
                        className="w-full min-h-[100px] rounded-2xl border border-slate-200 p-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner bg-slate-50 transition-all focus:bg-white resize-none"
                        placeholder={followUpChoice === 'not_interested' ? "Explain why the student is not interested..." : "Briefly summarize your call/chat..."}
                        value={actionComment}
                        onChange={(e) => setActionComment(e.target.value)}
                      />
                    </div>

                    {followUpChoice === 'reschedule' && (
                      <div className="grid gap-2">
                        <Label htmlFor="action-date" className="font-bold text-slate-700">Next Follow-up Date</Label>
                        <Input 
                          id="action-date"
                          type="date" 
                          className="rounded-xl h-12 shadow-inner border-slate-200 bg-slate-50 focus:bg-white transition-all font-medium"
                          value={actionFollowUpDate}
                          onChange={(e) => setActionFollowUpDate(e.target.value)}
                          min={format(new Date(), 'yyyy-MM-dd')}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="action-comment" className="font-bold flex items-center justify-between text-slate-700">
                    Comment <span className="text-[10px] text-red-500 uppercase font-extrabold tracking-wider bg-red-50 px-2 py-0.5 rounded-full">Mandatory</span>
                  </Label>
                  <textarea 
                    id="action-comment"
                    className="w-full min-h-[120px] rounded-2xl border border-slate-200 p-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner bg-slate-50 transition-all focus:bg-white resize-none"
                    placeholder="Share what happened during the conversation..."
                    value={actionComment}
                    onChange={(e) => setActionComment(e.target.value)}
                  />
                </div>
                
                {(inquiryActionModal.type as any) === 'follow_up' && (
                  <div className="grid gap-2">
                    <Label htmlFor="action-date" className="font-bold text-slate-700">Next Follow-up Date</Label>
                    <Input 
                      id="action-date"
                      type="date" 
                      className="rounded-xl h-12 shadow-inner border-slate-200 bg-slate-50 focus:bg-white transition-all font-medium"
                      value={actionFollowUpDate}
                      onChange={(e) => setActionFollowUpDate(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" className="rounded-xl font-bold h-11" onClick={() => setInquiryActionModal({ ...inquiryActionModal, open: false })} disabled={isSubmitting}>
              {inquiryActionModal.type === 'view_history' ? 'Close' : 'Cancel'}
            </Button>
            {inquiryActionModal.type !== 'view_history' && (
              <Button 
                className={`rounded-xl px-8 font-bold shadow-lg h-11 flex items-center justify-center gap-1.5 ${
                  inquiryActionModal.type === 'reject' ? 'bg-red-500 hover:bg-red-600 shadow-red-500/20' : 
                  inquiryActionModal.type === 'convert' ? 'bg-success hover:bg-success/90 shadow-success/20' :
                  'bg-primary shadow-primary/20'
                }`}
                onClick={handleProcessInquiryAction}
                disabled={isSubmitting}
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? 'Processing...' : (followUpChoice === 'joined' || inquiryActionModal.type === 'convert' ? 'Proceed to Onboarding' : 'Save Update')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
