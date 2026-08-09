import { useState, useEffect } from 'react';
import { auth, db } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { 
  collection, 
  onSnapshot, 
  query, 
  where, 
  doc, 
  getDoc, 
  updateDoc, 
  serverTimestamp, 
  addDoc, 
  getDocs, 
  writeBatch,
  deleteField,
  orderBy,
  limit
} from 'firebase/firestore';
import { Student, UserProfile, AttendanceLog, Library, Bill, PaymentRecord, Inquiry } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { format } from 'date-fns';
import QRCode from 'react-qr-code';
import { 
  QrCode as QrIcon, 
  Armchair, 
  CalendarCheck, 
  Building2, 
  CreditCard, 
  IndianRupee, 
  AlertCircle, 
  CheckCircle2, 
  Copy, 
  ExternalLink, 
  ShieldCheck, 
  Clock, 
  History,
  User,
  MessageSquare,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Phone,
  Share2,
  Share,
  AlertTriangle,
  Info,
  ArrowRight,
  RefreshCw,
  Search
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from './ui/dialog';
import { toast } from './ui/sonner';
import { copyToClipboard } from '../lib/utils';
import { SkeletonDashboard } from './ui/skeletons';

const toJSDate = (val: any): Date | null => {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val?.toDate === 'function') return val.toDate();
  if (val?.seconds) return new Date(val.seconds * 1000);
  const parsed = new Date(val);
  return isNaN(parsed.getTime()) ? null : parsed;
};

interface StudentDashboardProps {
  user: UserProfile;
  activeView?: string;
  onViewChange?: (view: string) => void;
}

export function StudentDashboard({ user, activeView = 'dashboard', onViewChange }: StudentDashboardProps) {
  const [student, setStudent] = useState<Student | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [library, setLibrary] = useState<Library | null>(null);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);

  // Payment states
  const [payingBill, setPayingBill] = useState<Bill | null>(null);
  const [transactionId, setTransactionId] = useState('');
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'manual' | 'automatic' | null>(null);
  const [isPaymentSimulating, setIsPaymentSimulating] = useState(false);

  // Pagination for payment history
  const [paymentPage, setPaymentPage] = useState(1);
  const PAGE_SIZE = 5;

  // Leave Library modal state
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isLeavingLibrary, setIsLeavingLibrary] = useState(false);

  // Quick QR modal state
  const [showQrModal, setShowQrModal] = useState(false);

  // Unlinked student joining state
  const [joinLibraryCode, setJoinLibraryCode] = useState('');
  const [isSearchingLibrary, setIsSearchingLibrary] = useState(false);

  // Inquiry states
  const [inquirySubject, setInquirySubject] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiryCategory, setInquiryCategory] = useState('General');
  const [isSubmittingInquiry, setIsSubmittingInquiry] = useState(false);
  const [isInquiryModalOpen, setIsInquiryModalOpen] = useState(false);

  // Main listener for student profile and library
  useEffect(() => {
    let unsubs: (() => void)[] = [];

    const fetchStudent = async () => {
      setIsLoading(true);
      try {
        const studentDoc = await getDoc(doc(db, 'students', user.uid));
        if (studentDoc.exists()) {
          const sData = { id: studentDoc.id, ...studentDoc.data() } as Student;
          setStudent(sData);

          // Listen to library if linked
          if (sData.libraryId) {
            const unsubLib = onSnapshot(doc(db, 'libraries', sData.libraryId), (lSnap) => {
              if (lSnap.exists()) {
                setLibrary({ id: lSnap.id, ...lSnap.data() } as Library);
              }
            }, (err) => console.error("Library listener error:", err));
            unsubs.push(unsubLib);
          }

          // Modular data fetching based on activeView or Home view
          // 1. Attendance logs
          const qA = query(collection(db, 'attendance_logs'), where('studentId', '==', sData.id));
          const unsubA = onSnapshot(qA, (aSnap) => {
            setAttendance(aSnap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceLog)));
          }, (err) => console.error("Attendance listener error:", err));
          unsubs.push(unsubA);

          // 2. Bills
          const qB = query(collection(db, 'bills'), where('studentUid', '==', sData.id));
          const unsubB = onSnapshot(qB, (bSnap) => {
            setBills(bSnap.docs.map(d => ({ id: d.id, ...d.data() } as Bill)));
          }, (err) => console.error("Bills listener error:", err));
          unsubs.push(unsubB);

          // 3. Payments
          const qP = query(collection(db, 'student_payments'), where('studentUid', '==', sData.id));
          const unsubP = onSnapshot(qP, (pSnap) => {
            setPayments(pSnap.docs.map(d => ({ id: d.id, ...d.data() } as PaymentRecord)));
          }, (err) => console.error("Payments listener error:", err));
          unsubs.push(unsubP);

          // 4. Inquiries
          if (sData.libraryId) {
            const qI = query(collection(db, 'inquiries'), where('libraryId', '==', sData.libraryId));
            const unsubI = onSnapshot(qI, (iSnap) => {
              const allInq = iSnap.docs.map(d => ({ id: d.id, ...d.data() } as Inquiry));
              // Filter inquiries matching student
              setInquiries(allInq.filter(i => (i as any).studentUid === sData.id || i.phone === sData.phone || (sData.email && i.email === sData.email)));
            }, (err) => console.error("Inquiries listener error:", err));
            unsubs.push(unsubI);
          }
        }
      } catch (error) {
        console.error("Error fetching student profile", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStudent().catch(err => {
      console.error("fetchStudent error in useEffect:", err);
      setIsLoading(false);
    });

    return () => {
      unsubs.forEach(unsub => unsub());
    };
  }, [user.uid]);

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  // Handle case where student has left library or profile is not found
  if (!student || !student.libraryId || student.status === 'inactive' || (student as any).status === 'left_library') {
    return (
      <div className="max-w-4xl mx-auto space-y-6 py-8 px-4 animate-in fade-in duration-500">
        <Card className="border-none shadow-2xl bg-white overflow-hidden text-center p-8">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-amber-50 text-amber-600 mb-4 shadow-inner">
            <Building2 className="h-10 w-10 text-amber-500" />
          </div>
          <Badge className="bg-amber-100 text-amber-700 border-none mb-3 px-3 py-1 rounded-lg font-bold text-[10px] uppercase tracking-widest">
            {student?.status === 'inactive' || (student as any)?.status === 'left_library' ? 'Unlinked / Left Library' : 'No Active Enrollment'}
          </Badge>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">You are not currently enrolled in any library</h2>
          <p className="max-w-md mx-auto text-slate-500 text-sm mt-2 font-medium">
            {student?.status === 'inactive' || (student as any)?.status === 'left_library'
              ? 'You have left your previous library. All your historical payment and attendance records have been safely archived.'
              : 'No active student record is linked to your account. To enroll in a library, ask your library administrator for a registration link or enter your library code below.'}
          </p>

          <div className="mt-8 max-w-sm mx-auto p-6 bg-slate-50 rounded-2xl border border-slate-200/80 text-left space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">Join a New Library</h3>
            <div className="space-y-2">
              <Label htmlFor="libraryCode" className="text-xs font-bold text-slate-700">Enter Library Code or Slug</Label>
              <div className="flex gap-2">
                <Input 
                  id="libraryCode"
                  placeholder="e.g. LIB001"
                  value={joinLibraryCode}
                  onChange={(e) => setJoinLibraryCode(e.target.value)}
                  className="rounded-xl border-slate-200 font-mono text-sm"
                />
                <Button 
                  onClick={async () => {
                    if (!joinLibraryCode.trim()) {
                      toast.error('Please enter a library code');
                      return;
                    }
                    setIsSearchingLibrary(true);
                    try {
                      const resp = await fetch(`/api/libraries/resolve/${joinLibraryCode.trim().toLowerCase()}`);
                      if (resp.ok) {
                        const data = await resp.json();
                        if (data && (data.slug || data.code)) {
                          window.location.href = `/s/${data.slug || data.code}`;
                          return;
                        }
                      }
                      toast.error('Library not found with that code.');
                    } catch (err) {
                      toast.error('Could not find library. Check the code and try again.');
                    } finally {
                      setIsSearchingLibrary(false);
                    }
                  }}
                  disabled={isSearchingLibrary}
                  className="rounded-xl font-bold bg-primary text-white"
                >
                  {isSearchingLibrary ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // Active student status calculation using true active helper
  const isStudentTrulyActive = (s: Student) => {
    if (s.status !== 'active') return false;
    if (!s.expiryDate) return true;
    const expDate = typeof s.expiryDate.toDate === 'function' ? s.expiryDate.toDate() : new Date(s.expiryDate);
    return expDate.getTime() > Date.now();
  };

  const getExpiryDate = () => {
    if (!student.expiryDate) return null;
    if (typeof student.expiryDate.toDate === 'function') return student.expiryDate.toDate();
    return new Date(student.expiryDate);
  };

  const expiryDate = getExpiryDate();
  const daysRemaining = expiryDate ? Math.ceil((expiryDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24)) : 0;
  const daysExpired = expiryDate ? Math.floor((Date.now() - expiryDate.getTime()) / (1000 * 3600 * 24)) : 0;
  const isSubscriptionExpired = daysRemaining <= 0;
  
  const pendingBills = bills.filter(b => b.status === 'pending' || b.status === 'rejected');
  const verifyingBills = bills.filter(b => b.status === 'verifying');
  const isTrulyActive = isStudentTrulyActive(student);

  // Leave library eligibility check (Wait 2 days after subscription expiry AND no pending dues)
  const isLeaveLibraryEligible = isSubscriptionExpired && daysExpired >= 2 && pendingBills.length === 0;

  // Handle leaving library permanently
  const handleLeaveLibrary = async () => {
    if (!student || !student.id) return;
    setIsLeavingLibrary(true);

    try {
      const batch = writeBatch(db);
      const studentRef = doc(db, 'students', student.id);
      const userRef = doc(db, 'users', user.uid);

      // Save previous seat number before unlinking
      const previousSeat = student.seatNumber || student.lastSeatNumber || null;

      batch.update(studentRef, {
        status: 'left',
        seatNumber: deleteField(),
        lastSeatNumber: previousSeat,
        leftLibraryAt: serverTimestamp(),
        unlinkedReason: 'Student requested Leave Library permanently'
      });

      batch.update(userRef, {
        libraryId: deleteField(),
        seatNumber: deleteField(),
        status: 'unlinked',
        updatedAt: serverTimestamp()
      });

      await batch.commit();

      // Clear local storage & session storage so session ends immediately
      localStorage.removeItem('libstack_user_profile');
      localStorage.removeItem('libstack_active_view');
      sessionStorage.clear();

      toast.success('You have successfully left the library. Your historical data remains safely archived.');
      setIsLeaveModalOpen(false);
      setStudent(prev => prev ? { ...prev, status: 'left' } as any : null);
      await signOut(auth);
    } catch (err: any) {
      console.error("Error leaving library:", err);
      toast.error('Failed to leave library: ' + err.message);
    } finally {
      setIsLeavingLibrary(false);
    }
  };

  // Payment submission handlers
  const handleSubmitManualPayment = async () => {
    if (!payingBill) return;
    if (!transactionId.trim() && !screenshot) {
      toast.error('Please provide at least one proof: Transaction ID or Screenshot');
      return;
    }
    
    setIsPaymentSimulating(true);
    
    try {
      const qP = query(
        collection(db, 'student_payments'), 
        where('billId', '==', payingBill.id),
        where('studentUid', '==', student.id)
      );
      const pSnap = await getDocs(qP);
      
      let paymentDocId = null;
      let finalPaymentRef;
      if (!pSnap.empty) {
        paymentDocId = pSnap.docs[0].id;
        finalPaymentRef = doc(db, 'student_payments', paymentDocId);
      } else {
        finalPaymentRef = doc(collection(db, 'student_payments'));
      }

      const batch = writeBatch(db);

      const billRef = doc(db, 'bills', payingBill.id);
      batch.update(billRef, {
        status: 'verifying',
        transactionId: transactionId.trim() || null,
        screenshotUrl: screenshot || null,
        updatedAt: serverTimestamp()
      });

      const studentDocRef = doc(db, 'students', student.id);
      batch.update(studentDocRef, {
        paymentStatus: 'verifying'
      });

      if (paymentDocId) {
        batch.update(finalPaymentRef, {
          status: 'verifying',
          transactionId: transactionId.trim() || null,
          screenshotUrl: screenshot || null,
          updatedAt: serverTimestamp()
        });
      } else {
        batch.set(finalPaymentRef, {
          studentUid: student.id,
          studentName: student.name,
          libraryId: library?.id,
          amount: payingBill.amount,
          method: 'manual',
          status: 'verifying',
          billId: payingBill.id,
          transactionId: transactionId.trim() || null,
          screenshotUrl: screenshot || null,
          createdAt: serverTimestamp()
        });
      }

      await batch.commit();
      
      // Notify library owner and admins
      if (library?.ownerUid) {
        addDoc(collection(db, 'notifications'), {
          user_uid: library.ownerUid,
          title: 'New Payment Verification',
          message: `${student.name} submitted ₹${payingBill.amount} for verification.`,
          type: 'bill',
          created_at: serverTimestamp(),
          read: false,
          billId: payingBill.id,
          targetId: payingBill.id
        }).catch(err => console.warn("Failed to notify owner:", err));
      }

      toast.success('Payment submitted successfully! Review pending with admin.');
      setPayingBill(null);
      setPaymentMethod(null);
      setTransactionId('');
      setScreenshot(null);
    } catch (error: any) {
      console.error("Submission error:", error);
      toast.error('Submission failed. Try again.');
    } finally {
      setIsPaymentSimulating(false);
    }
  };

  const handleRazorpayPayment = async () => {
    if (!payingBill || !library) return;
    const razorpayKey = library.razorpayKeyId;
    
    if (!razorpayKey) {
      toast.error('Razorpay is not configured for this library.');
      return;
    }

    const options = {
      key: razorpayKey,
      amount: payingBill.amount * 100,
      currency: "INR",
      name: library.name,
      description: `Library Fee - ${format(new Date(), 'MMM yyyy')}`,
      handler: async function (response: any) {
        setIsPaymentSimulating(true);
        try {
          await updateDoc(doc(db, 'bills', payingBill.id), {
            status: 'paid',
            paidAt: serverTimestamp(),
            paymentId: response.razorpay_payment_id,
            paymentMethod: 'automatic'
          });

          const qP = query(
            collection(db, 'student_payments'), 
            where('billId', '==', payingBill.id),
            where('studentUid', '==', student.id)
          );
          const pSnap = await getDocs(qP);
          if (!pSnap.empty) {
            await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {
              status: 'paid',
              paidAt: serverTimestamp(),
              razorpayPaymentId: response.razorpay_payment_id || null,
              method: 'automatic',
              updatedAt: serverTimestamp()
            });
          } else {
            await addDoc(collection(db, 'student_payments'), {
              studentUid: student.id,
              libraryId: library.id,
              amount: payingBill.amount,
              method: 'automatic',
              status: 'paid',
              paidAt: serverTimestamp(),
              razorpayPaymentId: response.razorpay_payment_id,
              billId: payingBill.id,
              createdAt: serverTimestamp()
            });
          }
          
          // Re-allot seat if needed on payment success
          const updateObj: any = {
            lastPayment: serverTimestamp(),
            paymentStatus: 'paid',
            status: 'active'
          };

          // Re-allot previous seat if currently unassigned
          if (!student.seatNumber && student.lastSeatNumber) {
            updateObj.seatNumber = student.lastSeatNumber;
          }

          await updateDoc(doc(db, 'students', student.id), updateObj);

          toast.success('Automatic Payment Successful!');
          setPayingBill(null);
          setPaymentMethod(null);
        } catch (error) {
          toast.error('Error updating payment status.');
        } finally {
          setIsPaymentSimulating(false);
        }
      },
      prefill: {
        name: student.name,
        email: student.email || '',
        contact: student.phone
      },
      theme: { color: "#0f172a" }
    };

    const rzp = new (window as any).Razorpay(options);
    rzp.open();
  };

  // Submit Inquiry handler
  const handleSubmitInquiry = async () => {
    if (!inquirySubject.trim() || !inquiryMessage.trim()) {
      toast.error('Please enter both subject and message for your inquiry.');
      return;
    }
    if (!student.libraryId) return;

    setIsSubmittingInquiry(true);
    try {
      const inqRef = await addDoc(collection(db, 'inquiries'), {
        libraryId: student.libraryId,
        studentUid: student.id,
        name: student.name,
        phone: student.phone,
        email: student.email || user.email || '',
        notes: `[Category: ${inquiryCategory}] ${inquirySubject}\n\n${inquiryMessage}`,
        source: 'Student Portal',
        status: 'pending',
        createdAt: serverTimestamp()
      });

      if (library?.ownerUid) {
        addDoc(collection(db, 'notifications'), {
          user_uid: library.ownerUid,
          title: 'New Student Inquiry',
          message: `${student.name} submitted an inquiry: ${inquirySubject}`,
          type: 'inquiry',
          targetId: inqRef.id,
          read: false,
          created_at: serverTimestamp()
        }).catch(err => console.warn("Notif error:", err));
      }

      toast.success('Inquiry submitted to library admin successfully!');
      setIsInquiryModalOpen(false);
      setInquirySubject('');
      setInquiryMessage('');
    } catch (err: any) {
      toast.error('Failed to submit inquiry: ' + err.message);
    } finally {
      setIsSubmittingInquiry(false);
    }
  };

  // Pagination calculations for payments
  const sortedPayments = [...payments].sort((a, b) => {
    const getTime = (val: any) => {
      if (!val) return 0;
      if (typeof val.toMillis === 'function') return val.toMillis();
      if (typeof val.toDate === 'function') return val.toDate().getTime();
      return new Date(val).getTime() || 0;
    };
    return getTime(b.createdAt) - getTime(a.createdAt);
  });
  const totalPaymentPages = Math.max(1, Math.ceil(sortedPayments.length / PAGE_SIZE));
  const safePaymentPage = Math.min(Math.max(1, paymentPage), totalPaymentPages);
  const paginatedPayments = sortedPayments.slice((safePaymentPage - 1) * PAGE_SIZE, safePaymentPage * PAGE_SIZE);

  // Today's attendance log preview
  const todayAttendance = attendance.find(a => {
    if (!a.loginTime) return false;
    const loginDate = a.loginTime?.toDate ? a.loginTime.toDate() : new Date(a.loginTime);
    return format(loginDate, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
  });

  const currentModuleTab = activeView || 'dashboard';

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-primary/10 text-primary border-none px-2.5 py-0.5 rounded-md font-extrabold text-[10px] uppercase tracking-wider">
              Student Portal
            </Badge>
            <Badge variant="outline" className="border-slate-200 text-slate-600 font-bold text-[10px]">
              {library?.name || 'Library Member'}
            </Badge>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">Welcome, {student.name.split(' ')[0]}</h1>
          <p className="text-slate-500 font-medium text-xs mt-0.5">
            Seat #{student.seatNumber || student.lastSeatNumber || 'Unassigned'} • Shift: {student.slotStartTime || 'Full Day'} {student.slotEndTime ? `- ${student.slotEndTime}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            onClick={() => setShowQrModal(true)}
            variant="outline"
            className="rounded-xl border-slate-200 font-bold text-slate-700 hover:bg-slate-50 shadow-sm gap-2 h-10 px-4 text-xs"
          >
            <QrIcon className="h-4 w-4 text-primary" /> QR Pass
          </Button>

          <div className="hidden sm:flex items-center gap-3 bg-white px-4 py-2 rounded-xl shadow-sm border border-slate-200/80">
            <div className="h-8 w-8 rounded-lg bg-slate-900 grid place-items-center text-white">
              <Clock size={16} />
            </div>
            <div>
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none">Session Time</p>
              <p className="text-xs font-black text-slate-800 leading-tight mt-0.5">{format(new Date(), 'hh:mm a')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Render Module specific view based on currentTab */}

      {/* ========================================================================================= */}
      {/* MODULE 1: HOME (EXECUTIVE SUMMARY DASHBOARD) */}
      {/* ========================================================================================= */}
      {(currentModuleTab === 'dashboard' || currentModuleTab === 'home' || currentModuleTab === 'overview') && (
        <div className="space-y-6">
          {/* Executive Summary Cards Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* 1. Membership Status Card */}
            <Card className="border-none shadow-md bg-gradient-to-br from-slate-900 to-slate-800 text-white relative overflow-hidden">
              <div className="absolute -bottom-6 -right-6 opacity-10">
                <ShieldCheck size={120} />
              </div>
              <CardHeader className="pb-1 pt-5 px-5">
                <CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Membership</CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5 pt-0 relative z-10">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-black tracking-tight">{isTrulyActive ? 'ACTIVE' : 'EXPIRED'}</p>
                    <p className="text-[11px] font-medium text-slate-300 mt-0.5">
                      Expires {expiryDate ? format(expiryDate, 'MMM dd, yyyy') : 'No Date'}
                    </p>
                  </div>
                  <div className={`grid h-10 w-10 place-items-center rounded-xl backdrop-blur-md ${isTrulyActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                    {isTrulyActive ? <CalendarCheck size={20} /> : <AlertCircle size={20} />}
                  </div>
                </div>
                {isTrulyActive && (
                  <div className="mt-4">
                    <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      <span>Progress</span>
                      <span>{daysRemaining} Days Left</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all duration-500" 
                        style={{ width: `${Math.max(5, Math.min(100, (daysRemaining / 30) * 100))}%` }}
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 2. Assigned Seat Card */}
            <Card className="border-none shadow-md bg-white hover:shadow-lg transition-all group">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2.5 bg-primary/10 text-primary rounded-xl group-hover:bg-primary group-hover:text-white transition-colors">
                    <Armchair size={18} />
                  </div>
                  <Badge className="bg-slate-100 text-slate-600 border-none text-[9px] font-bold">ASSIGNED</Badge>
                </div>
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Your Seat</h3>
                <p className="text-3xl font-black text-slate-900 tracking-tight mt-0.5">#{student.seatNumber || student.lastSeatNumber || 'N/A'}</p>
                <p className="text-[10px] font-bold text-slate-500 mt-1 truncate">
                  Shift: {student.slotStartTime || 'Full Day'} {student.slotEndTime ? `- ${student.slotEndTime}` : ''}
                </p>
              </CardContent>
            </Card>

            {/* 3. Last Payment Summary */}
            <Card className="border-none shadow-md bg-white hover:shadow-lg transition-all group">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    <CreditCard size={18} />
                  </div>
                  <Badge className="bg-emerald-50 text-emerald-700 border-none text-[9px] font-bold">VERIFIED</Badge>
                </div>
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Last Payment</h3>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {student.lastPayment ? format(student.lastPayment.toDate(), 'MMM dd, yyyy') : 'No Record'}
                </p>
                <p className="text-[10px] font-bold text-emerald-600 mt-1">
                  {payments.length > 0 ? `Latest: ₹${payments[0].amount}` : 'All caught up'}
                </p>
              </CardContent>
            </Card>

            {/* 4. Today's Attendance Preview */}
            <Card className="border-none shadow-md bg-white hover:shadow-lg transition-all group">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <History size={18} />
                  </div>
                  <Badge className={`border-none text-[9px] font-bold ${todayAttendance ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {todayAttendance ? (todayAttendance.status === 'active' ? 'IN LIBRARY' : 'COMPLETED') : 'NOT LOGGED'}
                  </Badge>
                </div>
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Today's Attendance</h3>
                <p className="text-sm font-black text-slate-800 mt-1 truncate">
                  {todayAttendance?.loginTime 
                    ? `In: ${format(todayAttendance.loginTime.toDate ? todayAttendance.loginTime.toDate() : new Date(todayAttendance.loginTime), 'hh:mm a')}`
                    : 'No check-in today'}
                </p>
                <p className="text-[10px] font-bold text-slate-500 mt-1">
                  {todayAttendance?.logoutTime 
                    ? `Out: ${format(todayAttendance.logoutTime.toDate ? todayAttendance.logoutTime.toDate() : new Date(todayAttendance.logoutTime), 'hh:mm a')}`
                    : (todayAttendance ? 'Active Session' : 'Scan QR at entrance')}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Pending Bills Quick Action Banner */}
          {pendingBills.length > 0 && (
            <Card className="border-none shadow-md bg-orange-50 border border-orange-200">
              <CardContent className="flex items-center justify-between p-5">
                <div className="flex items-center gap-4">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-orange-100 text-orange-600">
                    <IndianRupee size={22} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Pending Dues ({pendingBills.length})</h4>
                    <p className="text-xs text-slate-600">Total amount due: ₹{pendingBills.reduce((acc, b) => acc + b.amount, 0)}</p>
                  </div>
                </div>
                <Button 
                  onClick={() => onViewChange?.('billing')}
                  className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold text-xs px-4"
                >
                  Pay Dues Now <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </CardContent>
            </Card>
          )}


        </div>
      )}

      {/* ========================================================================================= */}
      {/* MODULE 2: STUDENTS / MY PROFILE & LEAVE LIBRARY WORKFLOW */}
      {/* ========================================================================================= */}
      {(currentModuleTab === 'students' || currentModuleTab === 'profile') && (
        <div className="space-y-6">
          <Card className="border-none shadow-xl bg-white overflow-hidden">
            <CardHeader className="bg-slate-50/50 px-6 py-5 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-black text-slate-900">Student Profile & Membership Details</CardTitle>
                <CardDescription className="text-xs font-medium text-slate-500">Your registered details at {library?.name || 'Library'}</CardDescription>
              </div>
              <Badge className={`border-none font-bold text-xs uppercase ${isTrulyActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                {isTrulyActive ? 'ACTIVE MEMBER' : 'EXPIRED MEMBER'}
              </Badge>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Full Name</p>
                  <p className="text-sm font-black text-slate-800 mt-1">{student.name}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Phone Number</p>
                  <p className="text-sm font-black text-slate-800 mt-1">{student.phone}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Email Address</p>
                  <p className="text-sm font-black text-slate-800 mt-1">{student.email || 'Not Provided'}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Library Name</p>
                  <p className="text-sm font-black text-slate-800 mt-1">{library?.name || 'Library'}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Joined Date</p>
                  <p className="text-sm font-black text-slate-800 mt-1">
                    {student.joiningDate ? format(student.joiningDate.toDate ? student.joiningDate.toDate() : new Date(student.joiningDate), 'MMM dd, yyyy') : '--'}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Plan Duration</p>
                  <p className="text-sm font-black text-slate-800 mt-1 capitalize">
                    {(student.planType === 'custom_date' || student.planDuration === 'custom_date' || String(student.planType || '').toLowerCase().includes('custom')) ? (
                      `cust - ${(student.expiryDate || student.endDate) && toJSDate(student.expiryDate || student.endDate) ? format(toJSDate(student.expiryDate || student.endDate)!, 'dd MMM yyyy') : '--'}`
                    ) : (
                      student.planType || student.planDuration || 'Monthly'
                    )}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Daily Shift Slot</p>
                  <p className="text-sm font-black text-slate-800 mt-1">
                    {student.slotStartTime || 'Full Day'} {student.slotEndTime ? `- ${student.slotEndTime}` : ''}
                  </p>
                </div>
              </div>

              {/* Leave Library Workflow Container */}
              <div className="mt-8 pt-6 border-t border-slate-100 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-100 text-amber-700 rounded-xl">
                    <LogOut className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900">Leave Library & Switch Library Options</h4>
                    <p className="text-xs text-slate-500">Manage your membership status with {library?.name}</p>
                  </div>
                </div>

                {/* Eligibility status alert */}
                {isLeaveLibraryEligible ? (
                  <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-amber-900">Leave Library Option Available</p>
                        <p className="text-xs text-amber-700 mt-0.5">
                          Your subscription expired {daysExpired} days ago (more than 2 days). You have no pending dues and are eligible to leave this library permanently and join a new library with your account.
                        </p>
                      </div>
                    </div>
                    <Button 
                      onClick={() => setIsLeaveModalOpen(true)}
                      className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs px-5 h-10 shadow-md"
                    >
                      Leave Library Permanently
                    </Button>
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2">
                    <div className="flex items-center gap-2 text-slate-700 font-bold">
                      <Info className="h-4 w-4 text-slate-500" /> Leave Library Rules:
                    </div>
                    <ul className="list-disc pl-5 text-slate-500 space-y-1">
                      <li>Option becomes active <strong>2 days after subscription expiry</strong>.</li>
                      <li>Current status: {isSubscriptionExpired ? `Subscription expired ${daysExpired} day(s) ago` : 'Active subscription'}.</li>
                      <li>Pending dues: {pendingBills.length > 0 ? `${pendingBills.length} pending bill(s) must be paid first.` : 'None.'}</li>
                      {!isSubscriptionExpired && <li>Once your subscription expires and 2 days pass, you can leave permanently to join another library.</li>}
                      {isSubscriptionExpired && daysExpired < 2 && <li>Will be unlocked in {2 - daysExpired} day(s).</li>}
                    </ul>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================================================= */}
      {/* MODULE 3: SEATS & RE-ALLOTMENT */}
      {/* ========================================================================================= */}
      {currentModuleTab === 'seats' && (
        <div className="space-y-6">
          <Card className="border-none shadow-xl bg-white overflow-hidden">
            <CardHeader className="bg-slate-50/50 px-6 py-5 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-black text-slate-900">Seat Allocation & Memory</CardTitle>
                <CardDescription className="text-xs font-medium text-slate-500">Your allotted seat and renewal re-allotment rule</CardDescription>
              </div>
              <Badge className="bg-primary/10 text-primary border-none font-bold text-xs">
                FIXED SEAT #{student.seatNumber || student.lastSeatNumber || 'N/A'}
              </Badge>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Assigned Seat</span>
                    <Armchair className="text-primary h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-4xl font-black tracking-tight">Seat #{student.seatNumber || student.lastSeatNumber || 'N/A'}</h3>
                    <p className="text-xs text-slate-400 mt-1">Zone A • Main Reading Hall</p>
                  </div>
                  <div className="pt-4 border-t border-slate-800 text-xs space-y-1">
                    <p className="text-slate-300"><strong>Daily Slot:</strong> {student.slotStartTime || 'Full Day'} {student.slotEndTime ? `- ${student.slotEndTime}` : ''}</p>
                    <p className="text-slate-400"><strong>Status:</strong> {isTrulyActive ? 'Seat Occupied & Active' : 'Seat Vacant / Saved for Re-allotment'}</p>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-primary" /> Seat Re-allotment Policy
                  </h4>
                  <div className="text-xs text-slate-600 space-y-2 leading-relaxed">
                    <p>
                      • If your subscription expires, your seat automatically becomes vacant for public bookings.
                    </p>
                    <p>
                      • When you pay for plan renewal, your seat (<strong>#{student.seatNumber || student.lastSeatNumber || 'N/A'}</strong>) will automatically be re-allotted to you if available.
                    </p>
                    <p>
                      • The system retains memory of your previously selected seat to ensure seamless continuous seating.
                    </p>
                  </div>

                  {!isTrulyActive && (
                    <Button 
                      onClick={() => onViewChange?.('billing')}
                      className="w-full bg-primary hover:bg-primary/90 text-white font-bold rounded-xl text-xs h-10 mt-2"
                    >
                      Renew Subscription to Re-allot Seat
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================================================= */}
      {/* MODULE 4: BILLING & PAGINATED PAYMENT HISTORY */}
      {/* ========================================================================================= */}
      {currentModuleTab === 'billing' && (
        <div className="space-y-6">
          {/* Pending Bills */}
          {pendingBills.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-orange-600">Pending Bills ({pendingBills.length})</h3>
              <div className="grid gap-4">
                {pendingBills.map(bill => (
                  <Card key={bill.id} className="border-none shadow-md bg-orange-50/50 border border-orange-200 overflow-hidden">
                    <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between p-6 gap-4">
                      <div className="flex items-center gap-4">
                        <div className="grid h-12 w-12 place-items-center rounded-xl bg-orange-100 text-orange-600 shrink-0">
                          <IndianRupee size={24} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-slate-900 text-base">₹{bill.amount}</h4>
                            <Badge className="bg-orange-500 text-white border-none text-[10px]">Action Required</Badge>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Ref: <span className="font-mono">{bill.id.substring(0, 8)}</span> • {bill.createdAt ? format(bill.createdAt.toDate ? bill.createdAt.toDate() : new Date(bill.createdAt), 'MMM dd, yyyy') : ''}
                          </p>
                          {bill.rejectionReason && (
                            <p className="text-xs text-red-600 font-medium mt-1">Rejection reason: "{bill.rejectionReason}"</p>
                          )}
                        </div>
                      </div>

                      <Dialog open={payingBill?.id === bill.id} onOpenChange={(open) => { if(!open) { setPayingBill(null); setPaymentMethod(null); } }}>
                        <DialogTrigger render={
                          <Button onClick={() => setPayingBill(bill)} className="bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl text-xs px-5 h-10 shadow-md">
                            Pay / Submit Proof
                          </Button>
                        } />
                        <DialogContent className="sm:max-w-md rounded-3xl p-6">
                          <DialogHeader>
                            <DialogTitle className="text-xl font-bold">Pay ₹{bill.amount}</DialogTitle>
                            <DialogDescription className="text-xs">Choose payment method to complete bill payment</DialogDescription>
                          </DialogHeader>

                          {!paymentMethod ? (
                            <div className="grid gap-3 pt-4">
                              {library?.paymentMode !== 'automatic' && (
                                <Button 
                                  variant="outline"
                                  onClick={() => setPaymentMethod('manual')}
                                  className="h-auto p-4 rounded-xl flex items-center gap-3 border-2 hover:border-primary hover:bg-primary/5 transition-all text-left w-full"
                                >
                                  <QrIcon className="h-6 w-6 text-primary shrink-0" />
                                  <div>
                                    <div className="font-bold text-sm text-slate-900">Manual UPI / QR Scanner</div>
                                    <div className="text-[10px] text-slate-500">Pay via UPI App and submit transaction ID</div>
                                  </div>
                                </Button>
                              )}

                              {(library?.razorpayKeyId || library?.paymentMode === 'automatic' || library?.paymentMode === 'both') && (
                                <Button 
                                  variant="outline"
                                  onClick={() => handleRazorpayPayment()}
                                  className="h-auto p-4 rounded-xl flex items-center gap-3 border-2 border-primary/20 hover:border-primary hover:bg-primary/5 transition-all text-left w-full text-primary"
                                >
                                  <ShieldCheck className="h-6 w-6 text-primary shrink-0" />
                                  <div>
                                    <div className="font-bold text-sm">Pay Online (Razorpay)</div>
                                    <div className="text-[10px] opacity-80">Instant automatic payment verification</div>
                                  </div>
                                </Button>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-4 pt-2">
                              {library?.upiId ? (
                                <div className="space-y-3 text-center bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                  <p className="text-xs font-bold text-slate-700">Scan QR or Pay to UPI ID</p>
                                  <div className="flex justify-center p-2 bg-white rounded-xl shadow-inner w-fit mx-auto">
                                    <QRCode 
                                      value={`upi://pay?pa=${library.upiId}&pn=${encodeURIComponent(library.name)}&am=${bill.amount}&cu=INR`} 
                                      size={140} 
                                    />
                                  </div>
                                  <div className="flex items-center justify-between bg-white px-3 py-1.5 rounded-lg border text-xs">
                                    <span className="font-mono text-slate-700">{library.upiId}</span>
                                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { copyToClipboard(library.upiId || ''); toast.success('UPI ID copied'); }}>
                                      <Copy className="h-3 w-3" />
                                    </Button>
                                  </div>
                                </div>
                              ) : null}

                              <div className="space-y-2">
                                <Label htmlFor="txId" className="text-xs font-bold text-slate-700">Transaction ID / UTR Number</Label>
                                <Input 
                                  id="txId"
                                  placeholder="e.g. 123456789012"
                                  value={transactionId}
                                  onChange={(e) => setTransactionId(e.target.value)}
                                  className="rounded-xl border-slate-200 text-xs"
                                />
                              </div>

                              <DialogFooter className="pt-2 flex flex-row justify-between gap-2">
                                <Button variant="outline" size="sm" onClick={() => setPaymentMethod(null)} className="rounded-xl text-xs">
                                  Back
                                </Button>
                                <Button onClick={handleSubmitManualPayment} disabled={isPaymentSimulating} className="bg-slate-900 text-white rounded-xl text-xs font-bold px-4">
                                  {isPaymentSimulating ? 'Submitting...' : 'Submit Proof'}
                                </Button>
                              </DialogFooter>
                            </div>
                          )}
                        </DialogContent>
                      </Dialog>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {verifyingBills.length > 0 && (
            <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 text-xs text-blue-900 font-medium">
              You have {verifyingBills.length} payment(s) currently under verification by the admin.
            </div>
          )}

          {/* Paginated Payment History */}
          <Card className="border-none shadow-xl bg-white overflow-hidden">
            <CardHeader className="bg-slate-50/50 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base sm:text-lg font-black text-slate-900">Payment History</CardTitle>
                <CardDescription className="text-xs font-medium text-slate-500">
                  Showing {payments.length === 0 ? '0' : `${(safePaymentPage - 1) * PAGE_SIZE + 1} - ${Math.min(safePaymentPage * PAGE_SIZE, payments.length)}`} of {payments.length} records
                </CardDescription>
              </div>

              {totalPaymentPages > 1 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-bold">
                    Page {safePaymentPage} of {totalPaymentPages}
                  </span>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-4 sm:p-0">
              {/* Mobile Card View (Visible on mobile screens) */}
              <div className="block sm:hidden space-y-3">
                {paginatedPayments.length > 0 ? (
                  paginatedPayments.map((p) => (
                    <div key={p.id} className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-2.5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800">
                            {p.createdAt ? format(p.createdAt.toDate ? p.createdAt.toDate() : new Date(p.createdAt), 'MMM dd, yyyy') : '--'}
                          </span>
                          <Badge className={`border-none text-[9px] font-bold uppercase ${p.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : p.status === 'verifying' ? 'bg-blue-100 text-blue-800' : 'bg-orange-100 text-orange-800'}`}>
                            {p.status}
                          </Badge>
                        </div>
                        <span className="text-sm font-black text-slate-900">₹{p.amount}</span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <span className="text-[10px] uppercase font-bold text-slate-400">Method:</span>
                          <span className="font-semibold capitalize text-slate-700">{p.method || 'Cash'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] uppercase font-bold text-slate-400">Ref ID:</span>
                          <span className="font-mono text-[11px] text-slate-600">{p.billId?.substring(0, 8) || p.id.substring(0, 8)}</span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-xs text-slate-400 font-medium">
                    No payment records found.
                  </div>
                )}
              </div>

              {/* Desktop Table View (Hidden on mobile) */}
              <div className="hidden sm:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/50">
                      <TableHead className="px-6 text-[10px] font-black uppercase tracking-wider">Date</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-wider">Amount</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-wider">Method</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-wider">Status</TableHead>
                      <TableHead className="px-6 text-right text-[10px] font-black uppercase tracking-wider">Ref ID</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedPayments.map((p) => (
                      <TableRow key={p.id} className="border-slate-100">
                        <TableCell className="px-6 py-4 text-xs font-bold text-slate-800">
                          {p.createdAt ? format(p.createdAt.toDate ? p.createdAt.toDate() : new Date(p.createdAt), 'MMM dd, yyyy') : '--'}
                        </TableCell>
                        <TableCell className="text-xs font-black text-slate-900">₹{p.amount}</TableCell>
                        <TableCell className="text-xs font-medium capitalize">{p.method}</TableCell>
                        <TableCell>
                          <Badge className={`border-none text-[9px] font-bold uppercase ${p.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : p.status === 'verifying' ? 'bg-blue-100 text-blue-800' : 'bg-orange-100 text-orange-800'}`}>
                            {p.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-6 py-4 text-right font-mono text-[10px] text-slate-500">
                          {p.billId?.substring(0, 8) || p.id.substring(0, 8)}
                        </TableCell>
                      </TableRow>
                    ))}

                    {payments.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-xs text-slate-400 font-medium">
                          No payment records found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination Controls */}
              {totalPaymentPages > 1 && (
                <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-t border-slate-100 bg-slate-50/50">
                  <span className="text-xs text-slate-500 font-medium">
                    Page {safePaymentPage} of {totalPaymentPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPaymentPage(p => Math.max(1, p - 1))}
                      disabled={safePaymentPage === 1}
                      className="rounded-xl h-8 text-xs font-bold px-3"
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" /> Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPaymentPage(p => Math.min(totalPaymentPages, p + 1))}
                      disabled={safePaymentPage === totalPaymentPages}
                      className="rounded-xl h-8 text-xs font-bold px-3"
                    >
                      Next <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================================================= */}
      {/* MODULE 5: INQUIRIES & SUPPORT - WHATSAPP ADMISSION LINK SHARE */}
      {/* ========================================================================================= */}
      {(currentModuleTab === 'inquiries' || currentModuleTab === 'inquiry_group') && (
        <div className="space-y-6">
          <Card className="border-none shadow-xl bg-white overflow-hidden">
            <CardHeader className="bg-slate-900 text-white px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Badge className="bg-emerald-500/20 text-emerald-300 border-none font-bold text-[10px] uppercase tracking-wider">
                    WhatsApp Share & Admission
                  </Badge>
                </div>
                <CardTitle className="text-xl font-black text-white">Share Library Inquiry Form</CardTitle>
                <CardDescription className="text-xs text-slate-300 mt-1 max-w-xl">
                  Share {library?.name || 'our library'}'s admission inquiry form directly with your friends on WhatsApp!
                </CardDescription>
              </div>

              <Button 
                onClick={() => {
                  const inquiryUrl = `${window.location.origin}/inquire/${library?.slug || library?.code || library?.id || ''}`;
                  const shareText = `Hi! Check out ${library?.name || 'our Library'} for a peaceful study environment and modern facilities. Fill out the admission inquiry form here: ${inquiryUrl}`;
                  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank');
                }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs px-5 h-11 shadow-lg gap-2 shrink-0"
              >
                <Share2 className="h-4 w-4" /> Share on WhatsApp
              </Button>
            </CardHeader>

            <CardContent className="p-6 space-y-6">
              {/* Public Link Box */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Public Admission & Inquiry Link</p>
                  <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-300 bg-emerald-50 font-bold">
                    Official Link
                  </Badge>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex-1 bg-white px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-mono text-slate-700 truncate shadow-inner">
                    {`${window.location.origin}/inquire/${library?.slug || library?.code || library?.id || ''}`}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button 
                      onClick={() => {
                        const inquiryUrl = `${window.location.origin}/inquire/${library?.slug || library?.code || library?.id || ''}`;
                        copyToClipboard(inquiryUrl);
                        toast.success('Inquiry form link copied to clipboard!');
                      }}
                      variant="outline"
                      className="rounded-xl border-slate-300 font-bold text-xs h-10 px-4 gap-2 hover:bg-slate-100"
                    >
                      <Copy className="h-4 w-4 text-slate-600" /> Copy Link
                    </Button>
                    <Button 
                      onClick={() => {
                        const inquiryUrl = `${window.location.origin}/inquire/${library?.slug || library?.code || library?.id || ''}`;
                        window.open(inquiryUrl, '_blank');
                      }}
                      variant="ghost"
                      className="rounded-xl font-bold text-xs h-10 px-3 text-slate-600 hover:text-primary"
                    >
                      <ExternalLink className="h-4 w-4" /> Open
                    </Button>
                  </div>
                </div>
              </div>

              {/* Steps overview */}
              <div className="grid gap-4 sm:grid-cols-3 pt-2">
                <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 space-y-2">
                  <div className="h-8 w-8 rounded-xl bg-emerald-600 text-white grid place-items-center font-bold text-xs">
                    1
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">Share with Friends</h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Send the admission inquiry form link to your friends or study circles on WhatsApp.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 space-y-2">
                  <div className="h-8 w-8 rounded-xl bg-emerald-600 text-white grid place-items-center font-bold text-xs">
                    2
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">Friend Fills Form</h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Your friend submits their details and preferred shift time on the public form.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 space-y-2">
                  <div className="h-8 w-8 rounded-xl bg-emerald-600 text-white grid place-items-center font-bold text-xs">
                    3
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">Seat Allotment</h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Library management contacts them immediately for seat confirmation and admission!
                  </p>
                </div>
              </div>

              {/* Direct Admin Contact */}
              {library?.phone && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Library Admin Contact</h4>
                      <p className="text-[11px] text-slate-500">Need help? Connect with library management directly</p>
                    </div>
                  </div>
                  <Button 
                    onClick={() => window.open(`https://wa.me/91${(library?.phone || '').replace(/\D/g, '')}`, '_blank')}
                    variant="outline"
                    className="rounded-xl border-emerald-500 text-emerald-700 font-bold text-xs px-4 h-9 hover:bg-emerald-50 gap-2"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp Admin
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================================================= */}
      {/* DIALOGS & MODALS */}
      {/* ========================================================================================= */}

      {/* 1. Leave Library Confirmation Dialog */}
      <Dialog open={isLeaveModalOpen} onOpenChange={setIsLeaveModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-red-600 flex items-center gap-2">
              <AlertTriangle className="h-6 w-6 text-red-600" /> Leave Library Permanently?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 mt-2 space-y-2 leading-relaxed">
              <p>
                Are you sure you want to leave <strong>{library?.name}</strong>?
              </p>
              <ul className="list-disc pl-5 text-slate-500 space-y-1">
                <li>Your active seat reservation will be unlinked and vacated.</li>
                <li>Your membership with this library will be closed.</li>
                <li>All your past payment history, attendance logs, and student profile records will remain safely archived as historical data.</li>
                <li>You can immediately register with another library using your credentials.</li>
              </ul>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-4 flex flex-row justify-end gap-3">
            <Button variant="outline" onClick={() => setIsLeaveModalOpen(false)} className="rounded-xl text-xs font-bold">
              Cancel
            </Button>
            <Button 
              onClick={handleLeaveLibrary} 
              disabled={isLeavingLibrary}
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold px-5"
            >
              {isLeavingLibrary ? 'Leaving Library...' : 'Confirm & Leave Library'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 3. Quick QR Entry Pass Modal */}
      <Dialog open={showQrModal} onOpenChange={setShowQrModal}>
        <DialogContent className="sm:max-w-sm rounded-3xl p-6 text-center">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">Digital Entry Pass</DialogTitle>
            <DialogDescription className="text-xs">Scan at the library entrance scanner</DialogDescription>
          </DialogHeader>

          <div className="my-6 flex justify-center">
            <div className="p-6 bg-white rounded-3xl shadow-xl ring-8 ring-slate-100 border border-slate-200">
              <QRCode value={user.uid} size={200} />
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Student ID</p>
            <p className="font-mono text-sm font-black text-slate-900">{user.uid.slice(0, 14).toUpperCase()}</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
