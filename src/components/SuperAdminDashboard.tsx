import React, { useState, useEffect, useContext, useMemo } from 'react';
import { ThemeContext } from '../App';
import { themes } from '../constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, onSnapshot, query, doc, updateDoc, setDoc, addDoc, deleteDoc, serverTimestamp, getDocs, getDoc, where, orderBy } from 'firebase/firestore';
import { Library, UserProfile, Student, Invoice, AttendanceLog, Bill, DiscountRequest, SystemLog } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from './ui/dialog';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { toast } from 'sonner';
import { Users, Building2, IndianRupee, TrendingUp, Plus, Search, Trash2, Edit2, FileText, Download, CheckCircle2, Clock, AlertTriangle, CreditCard, ShieldCheck, ChevronUp, ChevronDown, Loader2, ExternalLink, Terminal, History, Filter, Copy, FileJson, RefreshCcw, X, User, Globe, Cpu, Laptop, Smartphone } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, startOfMonth, subMonths, endOfMonth, getDaysInMonth } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cn, validatePhone, validateGST } from '../lib/utils';
import { Pagination } from './Pagination';

const safeGetDate = (val: any) => {
  if (!val) return null;
  if (typeof val.toDate === 'function') return val.toDate();
  if (typeof val === 'string' || typeof val === 'number') return new Date(val);
  return null;
};

export function SuperAdminDashboard({ user, activeView: propActiveView = 'dashboard', onViewChange, targetId }: { user: UserProfile, activeView?: string, onViewChange?: (view: string) => void, targetId?: string }) {
  const { theme } = useContext(ThemeContext);
  const currentTheme = themes[theme];
  const [activeView, setActiveView] = useState(propActiveView);

  useEffect(() => {
    if (propActiveView && propActiveView !== activeView) {
      setActiveView(propActiveView);
    }
  }, [propActiveView]);

  const handleViewChange = (view: string) => {
    setActiveView(view);
    if (onViewChange) onViewChange(view);
  };
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [payments, setPayments] = useState<Bill[]>([]);
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>([]);
  const [discountRequests, setDiscountRequests] = useState<DiscountRequest[]>([]);
  const [platformConfig, setPlatformConfig] = useState<{ upiId: string, name: string } | null>(null);
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingLib, setEditingLib] = useState<Library | null>(null);
  const [selectedLibraryForDetails, setSelectedLibraryForDetails] = useState<Library | null>(null);
  const [isGenModalOpen, setIsGenModalOpen] = useState(false);
  const [billingMonthToGen, setBillingMonthToGen] = useState(format(new Date(), 'MMMM yyyy'));
  const [isLoading, setIsLoading] = useState(false);
  const [newLib, setNewLib] = useState({ 
    name: '', 
    address: '', 
    totalSeats: 50, 
    extraSeats: 0,
    ownerName: '', 
    ownerPhone: '', 
    ownerEmail: '',
    gstNumber: '',
    billingMode: 'paid' as 'free' | 'paid',
    discountType: 'flat' as 'flat' | 'percent',
    discountValue: '' as string | number,
    paymentMode: 'manual' as 'manual' | 'both',
    perStudentMonthlyCharge: 10
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [libToDelete, setLibToDelete] = useState<Library | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPreloadingEdit, setIsPreloadingEdit] = useState(false);
  const [invoiceToUpdate, setInvoiceToUpdate] = useState<{ id: string, currentStatus: string } | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isWiping, setIsWiping] = useState(false);
  const [processingAdminUid, setProcessingAdminUid] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [adminToReject, setAdminToReject] = useState<string | null>(null);
  const [resetConfirmationText, setResetConfirmationText] = useState('');
  const [expandedLibraryIds, setExpandedLibraryIds] = useState<Set<string>>(new Set());

  // Pagination states
  const [libsPage, setLibsPage] = useState(1);
  const [libsPageSize, setLibsPageSize] = useState(10);

  const [pendingUsersPage, setPendingUsersPage] = useState(1);
  const [pendingUsersPageSize, setPendingUsersPageSize] = useState(10);

  const [invoicesPage, setInvoicesPage] = useState(1);
  const [invoicesPageSize, setInvoicesPageSize] = useState(10);

  const [studentsPage, setStudentsPage] = useState(1);
  const [studentsPageSize, setStudentsPageSize] = useState(10);

  const [attendancePage, setAttendancePage] = useState(1);
  const [attendancePageSize, setAttendancePageSize] = useState(10);

  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(10);

  const [logsPage, setLogsPage] = useState(1);
  const [logsPageSize, setLogsPageSize] = useState(20);
  const [selectedLog, setSelectedLog] = useState<SystemLog | null>(null);
  const [logSearchTerm, setLogSearchTerm] = useState('');
  const [logLevelFilter, setLogLevelFilter] = useState('all');

  const lastSixMonths = () => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      months.push(format(subMonths(new Date(), i), 'MMMM yyyy'));
    }
    return months;
  };

  const revenueData = useMemo(() => {
    const months = lastSixMonths();
    return months.map(m => ({
      month: m,
      revenue: invoices
        .filter(inv => inv.billingMonth === m && inv.status === 'paid')
        .reduce((acc, curr) => acc + (Number(curr.finalAmount) || 0), 0)
    }));
  }, [invoices]);

  const handleSavePlatformConfig = async () => {
    if (!platformConfig?.upiId || !platformConfig?.name) {
      toast.error('Please fill both UPI ID and Name');
      return;
    }
    setIsSavingConfig(true);
    try {
      await setDoc(doc(db, 'platform_config', 'payment'), platformConfig);
      toast.success('Configuration saved successfully');
    } catch (err) {
      toast.error('Failed to save configuration');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  const clearAllLogs = async () => {
    if (!confirm('Are you sure you want to clear all system logs? This action cannot be undone.')) return;
    
    setIsLoading(true);
    try {
      const q = query(collection(db, 'system_logs'));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map(d => deleteDoc(doc(db, 'system_logs', d.id)));
      await Promise.all(deletePromises);
      toast.success('All logs cleared');
    } catch (err) {
      toast.error('Failed to clear logs');
    } finally {
      setIsLoading(false);
    }
  };

  const downloadLogAsJson = (log: SystemLog) => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(log, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `log-${log.id || 'export'}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const toggleExpandLibrary = (id: string) => {
    setExpandedLibraryIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  useEffect(() => {
    const runSystemMaintenance = async () => {
      if (libraries.length === 0 || isLoading) return;
      
      const today = new Date();
      const isLastDay = today.getDate() === getDaysInMonth(today);
      const currentMonthStr = format(today, 'MMMM yyyy');

      for (const lib of libraries) {
        // 1. Auto Bill Generation check
        if (isLastDay && lib.billingMode === 'paid' && (lib.accountStatus === 'active' || lib.isActive)) {
           await generateInvoice(lib, currentMonthStr);
        }

        // 2. Status & Suspension Logic
        const unpaidInvoices = invoices.filter(i => i.libraryId === lib.id && i.status !== 'paid' && i.status !== 'cancelled');
        
        let newSubStatus = 'active';
        if (unpaidInvoices.length > 0) {
          let hasSuspensionLevel = false;
          let hasGraceLevel = false;
          let hasDueLevel = false;

          for (const inv of unpaidInvoices) {
            const dueDate = safeGetDate(inv.dueDate);
            if (dueDate) {
              const gracePeriodEnd = new Date(dueDate);
              gracePeriodEnd.setDate(gracePeriodEnd.getDate() + 7);

              if (today > gracePeriodEnd) hasSuspensionLevel = true;
              else if (today > dueDate) hasGraceLevel = true;
              else hasDueLevel = true;
            }
          }

          if (hasSuspensionLevel) newSubStatus = 'suspended';
          else if (hasGraceLevel) newSubStatus = 'grace_period';
          else if (hasDueLevel) newSubStatus = 'payment_due';
        }

        if (newSubStatus !== lib.subscriptionStatus && lib.subscriptionStatus !== 'closed') {
          await updateDoc(doc(db, 'libraries', lib.id), { 
            subscriptionStatus: newSubStatus,
            accountStatus: newSubStatus === 'suspended' ? 'suspended' : (lib.accountStatus === 'suspended' ? 'active' : lib.accountStatus)
          });
          
          if (newSubStatus === 'suspended') {
            await addDoc(collection(db, 'audit_logs'), {
              action: 'AUTO_SUSPENSION',
              details: { libraryId: lib.id, reason: 'Payment overdue beyond grace period' },
              timestamp: serverTimestamp(),
              userId: 'system',
              userRole: 'system'
            });
          }
        }
      }
    };

    if (user.role === 'super-admin') {
      const timer = setTimeout(runSystemMaintenance, 5000); // Delay slightly to avoid initial load heavy lifting
      return () => clearTimeout(timer);
    }
  }, [libraries.length, invoices.length, user.role]);

  useEffect(() => {
    // Platform Config subscription
    const unsubConfig = onSnapshot(doc(db, 'platform_config', 'main'), (docSnap) => {
      if (docSnap.exists()) {
        setPlatformConfig(docSnap.data() as { upiId: string, name: string });
      }
    }, (err) => console.error("Config listener error:", err));

    // Libraries subscription
    const qLibs = query(collection(db, 'libraries'));
    const unsubLibs = onSnapshot(qLibs, (snapshot) => {
      setLibraries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Library)));
    }, (err) => console.error("Libraries listener error:", err));

    const qPending = query(collection(db, 'users'), where('approvalStatus', '==', 'pending'));
    const unsubPending = onSnapshot(qPending, (snapshot) => {
      setPendingUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
    }, (err) => console.error("Pending users listener error:", err));

    // Global Students subscription (for metrics)
    const qStudents = query(collection(db, 'students'));
    const unsubStudents = onSnapshot(qStudents, (snapshot) => {
      setStudents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
    }, (err) => console.error("Students metrics listener error:", err));

    // Invoices subscription
    const qInvoices = query(collection(db, 'invoices'), orderBy('createdAt', 'desc'));
    const unsubInvoices = onSnapshot(qInvoices, (snapshot) => {
      setInvoices(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Invoice)));
    }, (err) => console.error("Invoices listener error:", err));

    const unsubDiscountReqs = onSnapshot(query(collection(db, 'discount_requests'), orderBy('requestAt', 'desc')), (snapshot) => {
      setDiscountRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DiscountRequest)));
    }, (err) => console.error("Discount requests listener error:", err));

    return () => {
      unsubConfig();
      unsubLibs();
      unsubPending();
      unsubStudents();
      unsubInvoices();
      unsubDiscountReqs();
    };
  }, []);

  useEffect(() => {
    if (activeView === 'students') {
      const q = query(collection(db, 'students'));
      return onSnapshot(q, (snapshot) => {
        setStudents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
      }, (err) => console.error("Students view listener error:", err));
    }
    if (activeView === 'attendance') {
      const q = query(collection(db, 'attendance_logs'));
      return onSnapshot(q, (snapshot) => {
        setAttendance(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceLog)));
      }, (err) => console.error("Attendance view listener error:", err));
    }
    if (activeView === 'payments') {
      const q = query(collection(db, 'bills'));
      return onSnapshot(q, (snapshot) => {
        setPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bill)));
      }, (err) => console.error("Payments view listener error:", err));
    }
    if (activeView === 'logs') {
      const q = query(collection(db, 'system_logs'), orderBy('timestamp', 'desc'));
      return onSnapshot(q, (snapshot) => {
        setSystemLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SystemLog)));
      }, (err) => console.error("Logs view listener error:", err));
    }
  }, [activeView]);

  useEffect(() => {
    if (targetId && invoices.length > 0) {
      const matchedInvoice = invoices.find(i => i.id === targetId);
      if (matchedInvoice) {
        setInvoiceToUpdate({ id: matchedInvoice.id, currentStatus: matchedInvoice.status });
      }
    }
  }, [targetId, invoices]);

  const getLibraryName = (libId: string) => {
    return libraries.find(l => l.id === libId)?.name || 'Unknown Library';
  };

  const updateLibraryAccountStatus = async (libId: string, status: 'active' | 'inactive' | 'suspended') => {
    try {
      await updateDoc(doc(db, 'libraries', libId), { 
        accountStatus: status,
        isActive: status === 'active'
      });
      
      // Also update the owner's accountStatus for consistency
      const lib = libraries.find(l => l.id === libId);
      if (lib?.ownerUid) {
        await updateDoc(doc(db, 'users', lib.ownerUid), { accountStatus: status });
      }

      // Audit Log
      await addDoc(collection(db, 'audit_logs'), {
        action: 'UPDATE_LIBRARY_STATUS',
        details: { libraryId: libId, status },
        timestamp: serverTimestamp(),
        userId: user.uid,
        userRole: 'super-admin'
      });

      toast.success(`Library status updated to ${status}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const validateLibForm = (data: any) => {
    const errors: Record<string, string> = {};
    if (!data.name.trim()) errors.name = 'Library name is required';
    if (!data.address.trim()) errors.address = 'Address is required';
    if (!data.ownerName?.trim()) errors.ownerName = 'Owner name is required';
    if (data.totalSeats < 1) errors.totalSeats = 'Must have at least 1 seat';
    if (data.ownerPhone && !validatePhone(data.ownerPhone)) errors.ownerPhone = 'Enter a valid 10-digit phone number';
    if (data.gstNumber && !validateGST(data.gstNumber)) errors.gstNumber = 'Enter a valid GST number (e.g., 22AAAAA0000A1Z5)';
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAddLibrary = async () => {
    if (!validateLibForm(newLib)) return;
    setIsLoading(true);
    try {
      // Manual addition - we don't have an ownerUid yet unless we find it by ownerEmail
      let targetOwnerUid = null;
      if (newLib.ownerEmail) {
        const userQ = query(collection(db, 'users'), where('email', '==', newLib.ownerEmail));
        const userSnap = await getDocs(userQ);
        if (!userSnap.empty) {
          targetOwnerUid = userSnap.docs[0].id;
        }
      }

      const libRef = await addDoc(collection(db, 'libraries'), {
        ...newLib,
        isActive: true,
        ownerUid: targetOwnerUid,
        createdAt: serverTimestamp(),
        paymentMode: 'manual',
        subscriptionStatus: 'active',
        nextBillingDate: endOfMonth(new Date()),
        totalOutstanding: 0
      });

      // If we found an ownerUid, link the library back to them
      if (targetOwnerUid) {
        await updateDoc(doc(db, 'users', targetOwnerUid), { libraryId: libRef.id });
      }

      setIsAdding(false);
      setNewLib({ 
        name: '', 
        address: '', 
        totalSeats: 50, 
        extraSeats: 0,
        ownerName: '', 
        ownerPhone: '', 
        ownerEmail: '',
        gstNumber: '',
        billingMode: 'paid',
        discountType: 'flat',
        discountValue: 0,
        paymentMode: 'manual',
        perStudentMonthlyCharge: 10
      });
      setFormErrors({});
      toast.success('Library added successfully');
    } catch (error) {
      toast.error('Failed to add library');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveAdmin = async (uid: string, targetUser: UserProfile) => {
    setProcessingAdminUid(uid);
    try {
      // 1. Approve User
      await updateDoc(doc(db, 'users', uid), { 
        approvalStatus: 'approved',
        verificationStatus: 'approved',
        accountStatus: 'active'
      });
      
      // 2. Automatically Create Library
      const libData = {
        name: targetUser.registrationDetails?.libraryName || 'New Library',
        address: '',
        totalSeats: 50,
        ownerName: targetUser.name || 'Admin',
        ownerEmail: targetUser.email,
        ownerPhone: targetUser.registrationDetails?.phone || '',
        gstNumber: targetUser.registrationDetails?.gstNumber || '',
        isActive: true,
        verificationStatus: 'approved',
        accountStatus: 'active',
        subscriptionStatus: 'active',
        perStudentMonthlyCharge: 10,
        nextBillingDate: endOfMonth(new Date()),
        ownerUid: uid,
        createdAt: serverTimestamp(),
      };
      const libRef = await addDoc(collection(db, 'libraries'), libData);

      // 3. Link Library to User
      await updateDoc(doc(db, 'users', uid), { libraryId: libRef.id });

      // Create notification for the user
      await addDoc(collection(db, 'notifications'), {
        user_uid: uid,
        title: 'Library Approved!',
        message: `Your library "${libData.name}" has been approved. You can now access your dashboard.`,
        type: 'system',
        read: false,
        created_at: serverTimestamp()
      });

      // Audit Log
      await addDoc(collection(db, 'audit_logs'), {
        action: 'APPROVE_LIBRARY',
        details: { libraryId: libRef.id, libraryName: libData.name, adminUid: uid },
        timestamp: serverTimestamp(),
        userId: user.uid,
        userRole: 'super-admin'
      });

      toast.success('Admin approved and library created successfully.');
    } catch (error) {
      console.error(error);
      toast.error('Failed to approve admin and create library');
    } finally {
      setProcessingAdminUid(null);
    }
  };

  const handleResetDatabase = async () => {
    if (resetConfirmationText.trim().toUpperCase() !== 'DELETE ALL') {
      toast.error('Action cancelled: Confirmation text did not match.');
      return;
    }

    setIsWiping(true);
    try {
      toast.info('Starting full database wipe...', { duration: 5000 });
      const collectionsToWipe = ['libraries', 'students', 'attendance_logs', 'student_payments', 'invoices', 'inquiries', 'bills', 'audit_logs'];
      
      // Delete all documents in standard collections
      for (const colName of collectionsToWipe) {
        const q = query(collection(db, colName));
        const snap = await getDocs(q);
        const deletePromises = snap.docs.map(docSnap => deleteDoc(doc(db, colName, docSnap.id)));
        await Promise.all(deletePromises);
      }

      // Delete all users EXCEPT the current super admin
      const usersQ = query(collection(db, 'users'));
      const usersSnap = await getDocs(usersQ);
      const userDeletePromises = usersSnap.docs.map(docSnap => {
        if (docSnap.id !== user.uid) { // Keep current super admin logged in
          return deleteDoc(doc(db, 'users', docSnap.id));
        }
        return Promise.resolve();
      });
      await Promise.all(userDeletePromises);

      toast.success('Database has been completely wiped!');
      setIsResetDialogOpen(false);
      setResetConfirmationText('');
    } catch (error: any) {
      console.error(error);
      toast.error('Failed to wipe database: ' + error.message);
    } finally {
      setIsWiping(false);
    }
  };

  const handleRejectAdmin = async () => {
    if (!adminToReject) return;
    if (!rejectionReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }
    
    setProcessingAdminUid(adminToReject);
    try {
      await updateDoc(doc(db, 'users', adminToReject), { 
        approvalStatus: 'rejected',
        verificationStatus: 'rejected',
        rejectionReason: rejectionReason
      });
      
      // Also update in admin_requests if it exists there
      const q = query(collection(db, 'admin_requests'), where('uid', '==', adminToReject));
      const snap = await getDocs(q);
      if (!snap.empty) {
        await updateDoc(doc(db, 'admin_requests', snap.docs[0].id), {
          approvalStatus: 'rejected',
          verificationStatus: 'rejected',
          rejectionReason: rejectionReason
        });
      }

      // Audit Log
      await addDoc(collection(db, 'audit_logs'), {
        action: 'REJECT_LIBRARY',
        details: { adminUid: adminToReject, reason: rejectionReason },
        timestamp: serverTimestamp(),
        userId: user.uid,
        userRole: 'super-admin'
      });

      toast.success('Admin registration rejected');
      setAdminToReject(null);
      setRejectionReason('');
    } catch (error) {
      toast.error('Failed to reject admin');
    } finally {
      setProcessingAdminUid(null);
    }
  };

  const handleDeleteLibrary = async (libId: string) => {
    setIsDeleting(true);
    try {
      // Clean up related data (In real app, use a cloud function for this)
      const collections = ['students', 'attendance_logs', 'student_payments', 'inquiries', 'bills', 'invoices', 'users'];
      for (const col of collections) {
        const q = query(collection(db, col), where('libraryId', '==', libId));
        const snap = await getDocs(q);
        for (const d of snap.docs) {
          await deleteDoc(doc(db, col, d.id));
        }
      }
      
      await deleteDoc(doc(db, 'libraries', libId));
      setIsDeleting(false);
      setLibToDelete(null);
      toast.success('Library and all associated data deleted');
    } catch (error) {
      setIsDeleting(false);
      console.error("Delete Error:", error);
      toast.error('Failed to delete library: ' + (error instanceof Error ? error.message : String(error)));
    }
  };

  const handleUpdateLibrary = async () => {
    if (!editingLib) return;
    
    if (!validateLibForm(editingLib)) {
      toast.error('Please fix form errors before updating.');
      return;
    }
    
    setIsLoading(true);

    try {
      const { id, ...data } = editingLib;
      await updateDoc(doc(db, 'libraries', id), data);
      
      // Sync pending invoice if billing mode is paid
      if (data.billingMode === 'paid') {
        await generateInvoice(editingLib, format(new Date(), 'MMMM yyyy'));
      }
      
      setEditingLib(null);
      setFormErrors({});
      toast.success('Library details updated and billing synchronized');
    } catch (error: any) {
      console.error(error);
      toast.error('Failed to update library: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const calculateProportionalActiveCount = (studentsList: Student[], libId: string, billingMonthStr: string) => {
    const monthDate = new Date(billingMonthStr);
    const startMonth = startOfMonth(monthDate);
    const endMonth = endOfMonth(monthDate);
    const daysInMonth = getDaysInMonth(monthDate);

    return studentsList
      .filter(s => s.libraryId === libId && s.status === 'active')
      .reduce((acc, student) => {
        const joiningDate = safeGetDate(student.joiningDate);
        if (!joiningDate || joiningDate <= startMonth) return acc + 1;
        if (joiningDate > endMonth) return acc;
        
        // Joined mid-month: proportional calculation
        const activeDays = endMonth.getDate() - joiningDate.getDate() + 1;
        return acc + (activeDays / daysInMonth);
      }, 0);
  };

  const generateInvoice = async (library: Library, targetMonth: string, forceRegenerate = false) => {
    try {
      const billingMonth = targetMonth;

      // Direct Firestore check to see if a bill already exists
      const q = query(
        collection(db, 'invoices'), 
        where('libraryId', '==', library.id), 
        where('billingMonth', '==', billingMonth)
      );
      const snap = await getDocs(q);
      const billExists = !snap.empty;

      if (billExists && !forceRegenerate) {
        return; // Silent fail if exists and not forced
      }

      const proportionalCount = calculateProportionalActiveCount(students, library.id, billingMonth);
      
      const costPerStudent = library.perStudentMonthlyCharge || 10;
      const totalAmount = Math.round(proportionalCount * costPerStudent);
      let discountAmount = 0;
      
      if (library.discountValue) {
        if (library.discountType === 'percent') {
          discountAmount = Math.round((totalAmount * library.discountValue) / 100);
        } else {
          discountAmount = Math.round(library.discountValue);
        }
      }

      const taxableAmount = Math.max(0, totalAmount - discountAmount);
      const gstPercentage = 18;
      const gstAmount = Math.round((taxableAmount * gstPercentage) / 100);
      const finalAmount = taxableAmount + gstAmount;
      
      const invoiceNumber = `INV-${format(new Date(targetMonth), 'yyyy-MM')}-${library.id.substring(0, 5).toUpperCase()}`;
      const dueDate = endOfMonth(new Date(targetMonth));
      
      const sendNotifications = async (title: string, message: string) => {
        if (!library.id) return;
        
        const staffQ = query(collection(db, 'users'), where('libraryId', '==', library.id));
        const staffSnap = await getDocs(staffQ);
        
        const notifPromises = staffSnap.docs.map(staffDoc => 
          addDoc(collection(db, 'notifications'), {
            user_uid: staffDoc.id,
            title,
            message,
            type: 'bill',
            read: false,
            created_at: serverTimestamp()
          })
        );
        
        if (library.ownerUid && !staffSnap.docs.some(d => d.id === library.ownerUid)) {
          notifPromises.push(
            addDoc(collection(db, 'notifications'), {
              user_uid: library.ownerUid,
              title,
              message,
              type: 'bill',
              read: false,
              created_at: serverTimestamp()
            })
          );
        }
        
        await Promise.all(notifPromises).catch(err => console.error("Notif failed:", err));
      };

      if (!snap.empty) {
        const docRef = snap.docs[0].ref;
        const existingData = snap.docs[0].data() as Invoice;
        const newVersion = (existingData.version || 1) + 1;
        
        await updateDoc(docRef, {
            activeStudentCount: proportionalCount,
            costPerStudent,
            totalAmount,
            discountAmount,
            gstPercentage,
            gstAmount,
            finalAmount,
            status: existingData.status === 'paid' ? 'paid' : 'pending',
            updatedAt: serverTimestamp(),
            version: newVersion,
            dueDate,
            invoiceNumber
        });

        await sendNotifications(
          'Invoice Updated',
          `Your invoice for ${billingMonth} has been updated. Please review and pay.`
        );
        
        // Audit log
        await addDoc(collection(db, 'audit_logs'), {
          action: 'INVOICE_UPDATED',
          details: { libraryId: library.id, billingMonth, amount: finalAmount, invoiceNumber },
          timestamp: serverTimestamp(),
          userId: user.uid,
          userRole: 'super-admin'
        });

        toast.success(`Invoice updated for ${library.name}`);
      } else {
        await addDoc(collection(db, 'invoices'), {
          libraryId: library.id,
          billingMonth,
          invoiceNumber,
          activeStudentCount: proportionalCount,
          costPerStudent,
          totalAmount,
          discountAmount,
          gstPercentage,
          gstAmount,
          finalAmount,
          version: 1,
          status: 'pending',
          dueDate,
          createdAt: serverTimestamp()
        });

        // Update library outstanding and status
        await updateDoc(doc(db, 'libraries', library.id), {
          totalOutstanding: (library.totalOutstanding || 0) + finalAmount,
          subscriptionStatus: library.subscriptionStatus === 'suspended' ? 'suspended' : 'payment_due'
        });

        await sendNotifications(
          'New Bill Generated',
          `Platform invoice of ₹${finalAmount.toFixed(2)} for ${billingMonth} is due.`
        );

        // Audit log
        await addDoc(collection(db, 'audit_logs'), {
          action: 'INVOICE_GENERATED',
          details: { libraryId: library.id, billingMonth, amount: finalAmount, invoiceNumber },
          timestamp: serverTimestamp(),
          userId: user.uid,
          userRole: 'super-admin'
        });
  
        toast.success(`Invoice generated for ${library.name}`);
      }
    } catch (error) {
      console.error('Invoice error:', error);
      toast.error('Failed to process invoice: ' + (error instanceof Error ? error.message : String(error)));
    }
  };

  const downloadInvoicePDF = (invoice: Invoice, library: Library) => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;

      // Brand Colors
      const primaryColor: [number, number, number] = [15, 23, 42]; // Slate 900
      const accentColor: [number, number, number] = [59, 130, 246]; // Blue 500
      const grayColor: [number, number, number] = [100, 116, 139]; // Slate 500
      const lightGray: [number, number, number] = [248, 250, 252]; // Slate 50

      // Helper: Format Currency (With decimals and proper alignment)
      const fC = (num: any) => {
  const val = Number(num) || 0;
  return `Rs. ${val.toFixed(2)}`;
};

      // 1. Header with Background
      doc.setFillColor(...primaryColor);
      doc.rect(0, 0, pageWidth, 50, 'F');

      // Logo
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(26);
      doc.setFont('helvetica', 'bold');
      doc.text('LibStack', 20, 30);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text('Professional Library Management SaaS', 20, 38);

      // Invoice Title
      doc.setFontSize(28);
      doc.setFont('helvetica', 'bold');
      doc.text('INVOICE', pageWidth - 20, 35, { align: 'right' });

      // 2. Invoice Meta Info Row (Simplified border style)
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.1);
      doc.line(20, 60, pageWidth - 20, 60);
      doc.line(20, 90, pageWidth - 20, 90);
      
      doc.setTextColor(...primaryColor);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      
      const metaY = 72;
      const colW = (pageWidth - 40) / 4;
      
      // Col 1
      doc.text('INVOICE #', 25, metaY);
      doc.setFont('helvetica', 'bold');
      doc.text(`${invoice.invoiceNumber || invoice.id.slice(0, 8).toUpperCase()}`, 25, metaY + 6);
      
      // Col 2
      doc.setFont('helvetica', 'normal');
      doc.text('DATE', 25 + colW, metaY);
      doc.setFont('helvetica', 'bold');
      doc.text(`${format(invoice.createdAt?.toDate ? invoice.createdAt.toDate() : new Date(), 'dd MMM yyyy')}`, 25 + colW, metaY + 6);
      
      // Col 3
      doc.setFont('helvetica', 'normal');
      doc.text('BILLING MONTH', 25 + colW * 2, metaY);
      doc.setFont('helvetica', 'bold');
      doc.text(`${invoice.billingMonth}`, 25 + colW * 2, metaY + 6);
      
      // Col 4 (Status)
      doc.setFont('helvetica', 'normal');
      doc.text('STATUS', pageWidth - 25, metaY, { align: 'right' });
      const status = (invoice.status || 'pending').toUpperCase();
      if (status === 'PAID') doc.setTextColor(22, 163, 74);
      else if (status === 'PENDING') doc.setTextColor(234, 179, 8);
      else doc.setTextColor(220, 38, 38);
      doc.setFont('helvetica', 'bold');
      doc.text(status, pageWidth - 25, metaY + 6, { align: 'right' });

      // 3. Bill To / Bill From Sections
      doc.setTextColor(...primaryColor);
      const sectionY = 105;
      
      // Bill From
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('BILL FROM', 20, sectionY);
      doc.setDrawColor(...accentColor);
      doc.setLineWidth(0.5);
      doc.line(20, sectionY + 2, 40, sectionY + 2);
      
      doc.setFontSize(9);
      doc.text('LibStack Platform Services', 20, sectionY + 10);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...grayColor);
      doc.text('New Delhi, India', 20, sectionY + 16);
      doc.text('Email: billing@libstack.in', 20, sectionY + 22);

      // Bill To
      doc.setTextColor(...primaryColor);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('BILL TO', 110, sectionY);
      doc.line(110, sectionY + 2, 130, sectionY + 2);
      
      doc.setFontSize(9);
      doc.text(`${library.name}`, 110, sectionY + 10);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...grayColor);
      doc.text(`Owner: ${library.ownerName || 'N/A'}`, 110, sectionY + 16);
      doc.text(`Email: ${library.ownerEmail || 'N/A'}`, 110, sectionY + 22);
      doc.text(`Address: ${library.address || 'N/A'}`, 110, sectionY + 28, { maxWidth: 80 });
      doc.text(`GSTIN: ${library.gstNumber || 'N/A'}`, 110, sectionY + 42);

      // 4. Itemized Table
      autoTable(doc, {
        startY: 155,
        head: [['Description', 'Quantity', 'Rate', 'Amount']],
        body: [
          [
            `Platform Subscription (${invoice.billingMonth})`,
            `${invoice.activeStudentCount} Students`,
            fC(invoice.costPerStudent),
            fC(invoice.totalAmount)
          ],
          [
            'Library Capacity Management',
            `${library.totalSeats} Total Seats`,
            'Included',
            fC(0)
          ]
        ],
        theme: 'striped',
        headStyles: { 
          fillColor: primaryColor, 
          textColor: [255, 255, 255], 
          fontStyle: 'bold',
          halign: 'left',
          fontSize: 9
        },
        bodyStyles: {
          fontSize: 8,
          textColor: primaryColor
        },
        columnStyles: {
          1: { halign: 'left' },
          2: { halign: 'right' },
          3: { halign: 'right' }
        },
        margin: { left: 20, right: 20 }
      });

      let finalY = (doc as any).lastAutoTable.finalY + 10;

      // 5. Calculations Summary
      const summaryX = pageWidth - 90;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...grayColor);
      
      doc.text('Subtotal:', summaryX, finalY);
      doc.setTextColor(...primaryColor);
      doc.text(fC(invoice.totalAmount), pageWidth - 20, finalY, { align: 'right' });
      
      finalY += 7;
      doc.setTextColor(...grayColor);
      doc.text(`Discount (${library.discountType === 'percent' ? library.discountValue + '%' : 'Flat'}):`, summaryX, finalY);
      doc.setTextColor(220, 38, 38);
      doc.text(`- ${fC(invoice.discountAmount)}`, pageWidth - 20, finalY, { align: 'right' });
      
      finalY += 7;
      doc.setTextColor(...grayColor);
      doc.text(`GST (${invoice.gstPercentage || 0}%):`, summaryX, finalY);
      doc.setTextColor(...primaryColor);
      doc.text(fC(invoice.gstAmount), pageWidth - 20, finalY, { align: 'right' });

      // Total Box
      finalY += 5;
      doc.setFillColor(...primaryColor);
      doc.rect(summaryX - 5, finalY, 75, 12, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('GRAND TOTAL', summaryX, finalY + 8);
      doc.text(fC(invoice.finalAmount), pageWidth - 30, finalY + 8, { align: 'right' });

      // 6. Terms & Notes (Updated as requested)
      doc.setTextColor(...primaryColor);
      let bottomY = finalY + 30;
      
      if (bottomY > pageHeight - 60) {
        doc.addPage();
        bottomY = 20;
      }

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('TERMS & NOTES', 20, bottomY);
      doc.setDrawColor(...accentColor);
      doc.line(20, bottomY + 2, 50, bottomY + 2);
      
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...grayColor);
      doc.text('1. Please quote Invoice Number in all payments.', 20, bottomY + 10);
      doc.text('2. Payment must be completed within 7 days from the invoice date.', 20, bottomY + 15);
      doc.text('3. Payments received from the 8th day onward will be treated as late payments.', 20, bottomY + 20);
      doc.text('4. Late payments may attract a surcharge of 2%.', 20, bottomY + 25);
      
      doc.setTextColor(220, 38, 38);
      doc.setFont('helvetica', 'bold');
      doc.text('IMPORTANT: Library services may be suspended if payment is still pending after the 7-day grace period.', 20, bottomY + 35);

      // 7. Footer
      doc.setTextColor(...grayColor);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('Thank You for Using LibStack SaaS', pageWidth / 2, pageHeight - 20, { align: 'center' });
      
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.text(`Generated on: ${format(new Date(), 'dd/MM/yyyy HH:mm:ss')} | System Generated Invoice | Page 1 of 1`, pageWidth / 2, pageHeight - 15, { align: 'center' });

      // Save PDF
      const fileName = `Invoice_${library.name.replace(/\s+/g, '_')}_${invoice.billingMonth.replace(/\s+/g, '_')}.pdf`;
      doc.save(fileName);
      toast.success('Invoice downloaded successfully!');
    } catch (e: any) {
      console.error("PDF Download error:", e);
      toast.error('Failed to generate PDF: ' + e.message);
    }
  };

  const filteredLibraries = libraries.filter(l => 
    l.name.toLowerCase().includes(search.toLowerCase()) || 
    l.address.toLowerCase().includes(search.toLowerCase())
  );

  const totalActiveStudents = students.length;
  const activeLibrariesCount = libraries.filter(l => l.subscriptionStatus === 'active' || l.accountStatus === 'active' || l.isActive).length;
  const suspendedLibrariesCount = libraries.filter(l => l.subscriptionStatus === 'suspended' || l.accountStatus === 'suspended').length;
  const paymentDueCount = libraries.filter(l => l.subscriptionStatus === 'payment_due').length;
  const gracePeriodCount = libraries.filter(l => l.subscriptionStatus === 'grace_period').length;
  
  const totalCollectedRevenue = invoices
    .filter(i => i.status === 'paid')
    .reduce((acc, curr) => acc + (Number(curr.finalAmount) || 0), 0);

  const totalPendingRevenue = invoices
    .filter(i => i.status === 'pending' || i.status === 'overdue' || i.status === 'verifying')
    .reduce((acc, curr) => acc + (Number(curr.finalAmount) || 0), 0);
    
  const revenueThisMonth = invoices
    .filter(i => i.status === 'paid' && i.billingMonth === format(new Date(), 'MMMM yyyy'))
    .reduce((acc, curr) => acc + (Number(curr.finalAmount) || 0), 0);
    
  const collectionRate = totalCollectedRevenue + totalPendingRevenue > 0 
    ? (totalCollectedRevenue / (totalCollectedRevenue + totalPendingRevenue)) * 100 
    : 0;

  const studentsThisMonth = students.filter(s => {
    const date = safeGetDate(s.joiningDate);
    return date && date >= startOfMonth(new Date());
  }).length;

  const previousMonthStart = startOfMonth(subMonths(new Date(), 1));
  const studentsPrevMonth = students.filter(s => {
    const date = safeGetDate(s.joiningDate);
    return date && date >= previousMonthStart && date < startOfMonth(new Date());
  }).length;

  const rawGrowth = studentsPrevMonth === 0 ? (studentsThisMonth > 0 ? 100 : 0) : ((studentsThisMonth - studentsPrevMonth) / studentsPrevMonth) * 100;
  const studentGrowth = isNaN(rawGrowth) || !isFinite(rawGrowth) ? 0 : rawGrowth;

  const roundVal = (v: any) => {
    const num = Number(v);
    return isNaN(num) ? "0.00" : num.toFixed(2);
  };

  const chartData = libraries.map(l => ({
    name: (l.name || 'Library').substring(0, 10),
    seats: l.totalSeats || 0,
  }));

  const handleGenerateMonthlyBills = async (targetMonth: string) => {
    setIsLoading(true);
    try {
      const activeLibs = libraries.filter(l => (l.accountStatus === 'active' || l.isActive) && l.billingMode === 'paid');
      if (activeLibs.length === 0) {
        toast.info("No active paid libraries found to bill.");
        return;
      }

      const billingMonth = targetMonth;
      
      // Check which active libraries already have an invoice for this month
      const invoicesSnap = await getDocs(query(collection(db, 'invoices'), where('billingMonth', '==', billingMonth)));
      const existingLibIds = new Set(invoicesSnap.docs.map(d => d.data().libraryId));

      let count = 0;
      for (const lib of activeLibs) {
        if (!existingLibIds.has(lib.id)) {
          await generateInvoice(lib, billingMonth);
          count++;
        }
      }
      
      if (count === 0) {
        toast.info(`Invoices already exist for all libraries for ${billingMonth}.`);
      } else {
        toast.success(`Successfully generated invoices for ${count} libraries for ${billingMonth}.`);
      }
      setIsGenModalOpen(false);
    } catch (error) {
       toast.error("Failed to generate monthly bills.");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleInvoiceStatus = async (invoiceId: string, currentStatus: string) => {
    if (currentStatus === 'paid') {
      toast.info('Paid invoices cannot be changed back to pending.');
      return;
    }
    setInvoiceToUpdate({ id: invoiceId, currentStatus });
  };

  const handleConfirmStatusChange = async () => {
    if (!invoiceToUpdate) return;
    
    setIsUpdatingStatus(true);
    try {
      await updateDoc(doc(db, 'invoices', invoiceToUpdate.id), { 
        status: 'paid',
        paidAt: serverTimestamp()
      });

      // Send verification success notification to library admin/staff
      try {
        const invDoc = await getDoc(doc(db, 'invoices', invoiceToUpdate.id));
        if (invDoc.exists()) {
          const invData = invDoc.data();
          const libraryId = invData.libraryId;
          
          const libDoc = await getDoc(doc(db, 'libraries', libraryId));
          const libData = libDoc.exists() ? libDoc.data() : null;
          
          const staffQ = query(collection(db, 'users'), where('libraryId', '==', libraryId));
          const staffSnap = await getDocs(staffQ);
          
          const notifyUids = new Set<string>();
          staffSnap.docs.forEach(d => {
            const uData = d.data();
            if (uData.role === 'library-admin' || uData.role === 'library-staff') {
              notifyUids.add(d.id);
            }
          });
          if (libData && libData.ownerUid) {
            notifyUids.add(libData.ownerUid);
          }
          
          const notifPromises = Array.from(notifyUids).map(targetUid => 
            addDoc(collection(db, 'notifications'), {
              user_uid: targetUid,
              title: 'Platform Payment Verified',
              message: 'Your Platform Fee payment has been verified successfully.',
              type: 'platform_billing',
              targetId: invoiceToUpdate.id,
              read: false,
              created_at: serverTimestamp(),
              createdAt: serverTimestamp()
            })
          );
          await Promise.all(notifPromises);
        }
      } catch (notifErr) {
        console.error('Failed to send verification notifications:', notifErr);
      }

      toast.success('Invoice marked as paid');
      setInvoiceToUpdate(null);
    } catch (error: any) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `invoices/${invoiceToUpdate.id}`);
      } catch (wrappedError: any) {
        const errorInfo = JSON.parse(wrappedError.message);
        toast.error(`Failed to update status: ${errorInfo.error}`);
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleApproveDiscount = async (req: DiscountRequest) => {
    try {
      const inv = invoices.find(i => i.id === req.invoiceId);
      if (!inv) throw new Error("Invoice not found");

      const total = Number(inv.totalAmount || 0);
      let discAmt = 0;
      if (req.type === 'percent') {
        discAmt = Math.round((total * Number(req.value)) / 100);
      } else {
        discAmt = Math.round(Number(req.value));
      }

      const taxable = Math.max(0, total - discAmt);
      const gst = Math.round((taxable * (inv.gstPercentage || 18)) / 100);
      const final = taxable + gst;

      await updateDoc(doc(db, 'invoices', inv.id), {
        discountAmount: discAmt,
        gstAmount: gst,
        finalAmount: final,
        version: (inv.version || 1) + 1,
        updatedAt: serverTimestamp()
      });

      await updateDoc(doc(db, 'discount_requests', req.id), {
        status: 'approved',
        approvedAt: serverTimestamp()
      });

      // Send notifications to all staff
      const sendDiscountNotifications = async () => {
        if (!inv.libraryId) return;
        const staffQ = query(collection(db, 'users'), where('libraryId', '==', inv.libraryId));
        const staffSnap = await getDocs(staffQ);
        
        const notifPromises = staffSnap.docs.map(staffDoc => 
          addDoc(collection(db, 'notifications'), {
            user_uid: staffDoc.id,
            title: 'Discount Approved',
            message: `Your discount request for ${inv.billingMonth} has been approved! New amount: ₹${final.toFixed(2)}`,
            type: 'bill',
            read: false,
            created_at: serverTimestamp()
          })
        );
        
        // Also the library owner if not in the staff list
        const lib = libraries.find(l => l.id === inv.libraryId);
        if (lib?.ownerUid && !staffSnap.docs.some(d => d.id === lib.ownerUid)) {
          notifPromises.push(
            addDoc(collection(db, 'notifications'), {
              user_uid: lib.ownerUid,
              title: 'Discount Approved',
              message: `Your discount request for ${inv.billingMonth} has been approved! New amount: ₹${final.toFixed(2)}`,
              type: 'bill',
              read: false,
              created_at: serverTimestamp()
            })
          );
        }
        await Promise.all(notifPromises).catch(err => console.error("Discount notif failed:", err));
      };

      await sendDiscountNotifications();

      toast.success('Discount approved and invoice updated!');
    } catch (e: any) {
      toast.error('Approval failed: ' + e.message);
    }
  };

  const handleRejectDiscount = async (req: DiscountRequest) => {
    try {
      await updateDoc(doc(db, 'discount_requests', req.id), {
        status: 'rejected',
        rejectedAt: serverTimestamp()
      });
      toast.success('Discount request rejected');
    } catch (e: any) {
      toast.error('Rejection failed: ' + e.message);
    }
  };

  const LibraryDetailsDrawer = ({ lib, onClose }: { lib: Library, onClose: () => void }) => {
    const libInvoices = invoices.filter(i => i.libraryId === lib.id).sort((a, b) => {
      return new Date(b.billingMonth).getTime() - new Date(a.billingMonth).getTime();
    });

    const currentStatus = lib.subscriptionStatus || 'active';
    
    return (
      <div className="fixed inset-0 z-[110] flex justify-end">
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        />
        <motion.div 
          initial={{ x: '100%' }} 
          animate={{ x: 0 }} 
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="relative w-full max-w-2xl bg-white h-full shadow-2xl overflow-y-auto flex flex-col"
        >
          <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
            <div>
              <h2 className="text-xl font-black text-slate-900">{lib.name}</h2>
              <p className="text-xs text-slate-500 font-medium">Library Management System Portal</p>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-slate-100">
              <X size={20} />
            </Button>
          </div>

          <div className="p-6 space-y-8 flex-1 pb-20">
            {/* Subscription Card */}
            <Card className={cn(
              "border-none shadow-lg overflow-hidden",
              currentStatus === 'active' && "bg-green-50",
              currentStatus === 'payment_due' && "bg-orange-50",
              currentStatus === 'grace_period' && "bg-yellow-50",
              currentStatus === 'suspended' && "bg-red-50"
            )}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest mb-1">Current Subscription</p>
                    <div className="flex items-center gap-2">
                      <Badge className={cn(
                        "rounded-full px-4 py-1 text-xs font-black uppercase border-none shadow-sm",
                        currentStatus === 'active' && "bg-green-600 text-white",
                        currentStatus === 'payment_due' && "bg-orange-600 text-white",
                        currentStatus === 'grace_period' && "bg-yellow-600 text-white",
                        currentStatus === 'suspended' && "bg-red-600 text-white"
                      )}>
                        {currentStatus.replace('_', ' ')}
                      </Badge>
                      {currentStatus === 'grace_period' && (
                        <div className="flex items-center gap-1 text-yellow-700 text-xs font-bold animate-pulse">
                          <Clock size={14} /> 5 Days Remaining
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest mb-1">Outstanding</p>
                    <p className="text-2xl font-black text-slate-900">₹{(lib.totalOutstanding || 0).toLocaleString()}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Current Plan</p>
                    <p className="text-sm font-bold text-slate-700">Premium SaaS</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Per Student</p>
                    <p className="text-sm font-bold text-slate-700">₹{lib.perStudentMonthlyCharge || 10}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Next Bill</p>
                    <p className="text-sm font-bold text-slate-700">
                      {lib.nextBillingDate ? format(safeGetDate(lib.nextBillingDate) || new Date(), 'dd MMM') : 'N/A'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Last Paid</p>
                    <p className="text-sm font-bold text-slate-700">
                      {lib.lastPaymentDate ? format(safeGetDate(lib.lastPaymentDate) || new Date(), 'dd MMM') : 'Never'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Library Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Building2 size={16} className="text-primary" /> Library Information
                </h3>
                <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <DetailItem label="Address" value={lib.address} />
                  <DetailItem label="GST Number" value={lib.gstNumber || 'N/A'} />
                  <DetailItem label="Created At" value={format(safeGetDate(lib.createdAt) || new Date(), 'dd MMM yyyy')} />
                  <DetailItem label="Billing Mode" value={lib.billingMode || 'paid'} uppercase />
                </div>
              </div>
              <div className="space-y-4">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <User size={16} className="text-primary" /> Owner Details
                </h3>
                <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <DetailItem label="Name" value={lib.ownerName || 'N/A'} />
                  <DetailItem label="Email" value={lib.ownerEmail || 'N/A'} />
                  <DetailItem label="Phone" value={lib.ownerPhone || 'N/A'} />
                  <div className="flex justify-end pt-2">
                    <Button variant="ghost" size="sm" className="h-7 text-[10px] font-bold gap-1 rounded-full hover:bg-primary/10 hover:text-primary">
                      <Search size={10} /> View Profile
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Billing Timeline */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <History size={16} className="text-primary" /> Billing Timeline
                </h3>
                <Button variant="outline" size="sm" className="h-8 rounded-xl font-bold gap-2" onClick={() => generateInvoice(lib, format(new Date(), 'MMMM yyyy'), true)}>
                  <RefreshCcw size={14} /> Force Gen
                </Button>
              </div>
              
              <div className="border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="text-[10px] uppercase font-bold">Month</TableHead>
                      <TableHead className="text-[10px] uppercase font-bold">Invoice #</TableHead>
                      <TableHead className="text-[10px] uppercase font-bold">Amount</TableHead>
                      <TableHead className="text-[10px] uppercase font-bold">Status</TableHead>
                      <TableHead className="text-right text-[10px] uppercase font-bold">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {libInvoices.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-slate-400 italic text-xs">No invoices generated yet</TableCell>
                      </TableRow>
                    ) : (
                      libInvoices.map(inv => (
                        <TableRow key={inv.id} className="hover:bg-slate-50/50">
                          <TableCell className="font-bold text-xs">{inv.billingMonth}</TableCell>
                          <TableCell className="text-[10px] font-mono text-slate-500">{inv.invoiceNumber || inv.id.substring(0, 8)}</TableCell>
                          <TableCell className="font-black text-xs text-slate-900">₹{inv.finalAmount.toLocaleString()}</TableCell>
                          <TableCell>
                            <Badge className={cn(
                              "rounded-full px-2 py-0.5 text-[9px] font-black uppercase border-none",
                              inv.status === 'paid' && "bg-green-100 text-green-700",
                              inv.status === 'pending' && "bg-orange-100 text-orange-700",
                              inv.status === 'overdue' && "bg-red-100 text-red-700",
                            )}>
                              {inv.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                             <div className="flex items-center justify-end gap-1">
                               <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={() => downloadInvoicePDF(inv, lib)}>
                                 <Download size={12} />
                               </Button>
                               <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={() => toggleInvoiceStatus(inv.id, inv.status)}>
                                 <CheckCircle2 size={12} className={inv.status === 'paid' ? 'text-green-500' : 'text-slate-300'} />
                               </Button>
                             </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
          
          <div className="p-6 border-t border-slate-100 bg-slate-50 flex items-center justify-between sticky bottom-0">
            <div className="flex items-center gap-3">
              <Button 
                variant={lib.accountStatus === 'suspended' ? 'default' : 'outline'}
                className={cn(
                  "rounded-xl font-bold h-10 px-6",
                  lib.accountStatus !== 'suspended' && "text-red-600 hover:bg-red-50 hover:border-red-200"
                )}
                onClick={() => updateLibraryAccountStatus(lib.id, lib.accountStatus === 'suspended' ? 'active' : 'suspended')}
              >
                {lib.accountStatus === 'suspended' ? 'Activate Library' : 'Suspend Library'}
              </Button>
            </div>
            <Button variant="ghost" className="rounded-xl font-bold text-slate-500" onClick={onClose}>Close Panel</Button>
          </div>
        </motion.div>
      </div>
    );
  };

  const DetailItem = ({ label, value, uppercase }: { label: string, value: string, uppercase?: boolean }) => (
    <div className="flex flex-col gap-0.5">
      <p className="text-[9px] uppercase font-bold text-slate-400 tracking-tighter">{label}</p>
      <p className={cn("text-xs font-bold text-slate-700", uppercase && "uppercase")}>{value}</p>
    </div>
  );

  const [selectedLibId, setSelectedLibId] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(format(new Date(), 'MMMM yyyy'));

  // Calculate unique billing months available from invoices
  const handleEditLibrary = (lib: Library) => {
    setIsPreloadingEdit(true);
    setTimeout(() => {
      setEditingLib({
        ...lib,
        billingMode: lib.billingMode || 'paid',
        discountType: lib.discountType || 'flat',
        discountValue: lib.discountValue ?? 0,
        totalSeats: lib.totalSeats ?? 0,
        perStudentMonthlyCharge: lib.perStudentMonthlyCharge ?? 10
      });
      setIsPreloadingEdit(false);
    }, 800);
  };

  const FullScreenLoader = () => (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-white/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-12 w-12 text-primary animate-spin" />
        <p className="text-sm font-bold text-slate-600 animate-pulse uppercase tracking-widest">Loading Settings...</p>
      </div>
    </div>
  );

  const availableMonths = Array.from(new Set(invoices.map(i => i.billingMonth).filter(Boolean))).sort((a: string, b: string) => {
    try {
      return new Date(b).getTime() - new Date(a).getTime();
    } catch {
      return 0;
    }
  });

  const renderMainContent = () => {
    if (activeView === 'billing') {
      const filteredInvoices = invoices.filter(inv => 
        (selectedLibId === 'all' || inv.libraryId === selectedLibId) &&
        inv.billingMonth === selectedMonth
      );

      const totalRevenueForLibraryAndMonth = filteredInvoices.reduce((acc, curr) => acc + (Number(curr.finalAmount) || 0), 0);
      const pendingRequests = discountRequests.filter(r => r.status === 'pending');

      return (
        <div className="space-y-6">
          {pendingRequests.length > 0 && (
            <Card className="border-none shadow-xl bg-amber-50">
              <CardHeader>
                <CardTitle className="text-amber-800 flex items-center gap-2">
                  <IndianRupee className="w-5 h-5" /> Discount Requests
                </CardTitle>
                <CardDescription className="text-amber-700/70">Libraries asking for platform fee discounts</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {pendingRequests.map(req => {
                    const lib = libraries.find(l => l.id === req.libraryId);
                    const inv = invoices.find(i => i.id === req.invoiceId);
                    return (
                      <div key={req.id} className="bg-white p-4 rounded-2xl border border-amber-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-bold text-slate-900">{lib?.name || 'Unknown'}</span>
                            <Badge variant="outline" className="bg-amber-100 text-amber-700 border-none text-[10px] uppercase">{inv?.billingMonth}</Badge>
                          </div>
                          <p className="text-xs text-slate-500 mb-2">Original: ₹{roundVal(inv?.finalAmount)}</p>
                          <div className="flex items-center gap-3">
                             <div className="bg-success/10 text-success px-3 py-1 rounded-full text-xs font-bold">
                               Proposed: {req.type === 'percent' ? `${req.value}%` : `₹${req.value}`} Off
                             </div>
                             {req.note && <p className="text-[10px] italic text-slate-400">"{req.note}"</p>}
                          </div>
                        </div>
                        <div className="flex gap-2 w-full md:w-auto">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="rounded-xl text-red-600 hover:text-red-700 hover:bg-red-50 font-bold"
                            onClick={() => handleRejectDiscount(req)}
                          >
                            Reject
                          </Button>
                          <Button 
                            size="sm" 
                            className="rounded-xl bg-success hover:bg-success/90 font-bold px-6"
                            onClick={() => handleApproveDiscount(req)}
                          >
                            Approve
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border-none shadow-xl">
          <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-bold">Platform Billing Directory</CardTitle>
                <CardDescription>Month-wise billing breakdown and revenue tracking</CardDescription>
              </div>
              
              <div className="flex flex-wrap gap-2">
                <Select value={selectedLibId} onValueChange={setSelectedLibId}>
                  <SelectTrigger className="w-[180px] rounded-xl">
                    <SelectValue placeholder="Select Library" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Libraries</SelectItem>
                    {libraries.map(lib => (
                      <SelectItem key={lib.id} value={lib.id}>{lib.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="w-[180px] rounded-xl">
                    <SelectValue placeholder="Select Month" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableMonths.map(month => (
                      <SelectItem key={month} value={month}>{month}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <Card className="bg-card/50 border-none">
                <CardContent className="pt-6">
                  <p className="text-xs font-bold text-muted-foreground uppercase">Total Revenue (Selected)</p>
                  <p className="text-2xl font-extrabold text-foreground">₹{totalRevenueForLibraryAndMonth.toLocaleString()}</p>
                </CardContent>
              </Card>
              <Card className="bg-card/50 border-none">
                  <CardContent className="pt-6">
                    <p className="text-xs font-bold text-muted-foreground uppercase">Total Invoices</p>
                    <p className="text-2xl font-extrabold text-foreground">{filteredInvoices.length}</p>
                  </CardContent>
              </Card>
            </div>

            <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-slate-100">
                    <TableHead>Library</TableHead>
                    <TableHead>Students</TableHead>
                    <TableHead>Final Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.slice((invoicesPage - 1) * invoicesPageSize, invoicesPage * invoicesPageSize).map(inv => {
                    const lib = libraries.find(l => l.id === inv.libraryId);
                    return (
                      <TableRow key={inv.id} className="border-slate-100 hover:bg-slate-50/50">
                        <TableCell className="font-bold">{lib?.name || 'Unknown'}</TableCell>
                        <TableCell>{Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')}</TableCell>
                        <TableCell className="font-black text-slate-900">₹{inv.finalAmount.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge className={cn(
                            "rounded-full px-3 py-1 text-[10px] font-black uppercase border-none",
                            inv.status === 'paid' && "bg-green-100 text-green-700",
                            inv.status === 'pending' && "bg-orange-100 text-orange-700",
                            inv.status === 'overdue' && "bg-red-100 text-red-700",
                          )}>
                            {inv.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl" onClick={() => lib && downloadInvoicePDF(inv, lib)} title="Download Invoice">
                            <Download size={14} />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl" onClick={() => toggleInvoiceStatus(inv.id, inv.status)} title="Mark as Paid/Pending">
                            <CheckCircle2 size={14} className={inv.status === 'paid' ? 'text-green-500' : 'text-slate-300'} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            
            <div className="lg:hidden space-y-3">
              {filteredInvoices.slice((invoicesPage - 1) * invoicesPageSize, invoicesPage * invoicesPageSize).map(inv => {
                const lib = libraries.find(l => l.id === inv.libraryId);
                return (
                  <div key={inv.id} className="p-4 border border-slate-100 rounded-2xl space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-slate-900">{lib?.name || 'Unknown'}</p>
                        <p className="text-[10px] text-slate-400 font-mono">INV: {inv.invoiceNumber || inv.id.substring(0, 8)}</p>
                      </div>
                      <Badge className={cn(
                        "rounded-full px-3 py-1 text-[10px] font-black uppercase border-none",
                        inv.status === 'paid' && "bg-green-100 text-green-700",
                        inv.status === 'pending' && "bg-orange-100 text-orange-700",
                      )}>
                        {inv.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-end">
                      <p className="text-lg font-black text-slate-900">₹{inv.finalAmount.toLocaleString()}</p>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" className="h-8 rounded-xl px-3 text-[10px] font-bold" onClick={() => lib && downloadInvoicePDF(inv, lib)}>
                          <Download size={12} className="mr-1" /> PDF
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 rounded-xl px-3 text-[10px] font-bold" onClick={() => toggleInvoiceStatus(inv.id, inv.status)}>
                          <CheckCircle2 size={12} className={cn("mr-1", inv.status === 'paid' ? 'text-green-500' : 'text-slate-300')} /> Status
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredInvoices.length > 0 && (
              <Pagination
                currentPage={invoicesPage}
                totalRecords={filteredInvoices.length}
                pageSize={invoicesPageSize}
                onPageChange={setInvoicesPage}
                onPageSizeChange={(sz) => {
                  setInvoicesPageSize(sz);
                  setInvoicesPage(1);
                }}
              />
            )}
          </CardContent>
        </Card>
      </div>
      );
    }

    if (activeView === 'libraries') {
      return (
        <Card className="border-none shadow-xl">
          <CardHeader className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-bold">Libraries Management</CardTitle>
              <CardDescription>Detailed management of all library tenants</CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <Dialog open={isGenModalOpen} onOpenChange={setIsGenModalOpen}>
                <DialogTrigger render={<Button className="gap-2 rounded-xl h-10 w-full sm:w-auto px-6 font-bold shadow-lg hover:shadow-xl transition-all"><Clock size={20} /> Generate Monthly Bills</Button>} />
                <DialogContent className="rounded-3xl sm:max-w-[400px]">
                  <DialogHeader>
                    <DialogTitle>Generate Monthly Bills</DialogTitle>
                    <DialogDescription>
                      Select the billing month to generate invoices for all active libraries.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Select Billing Month</Label>
                      <Select value={billingMonthToGen} onValueChange={setBillingMonthToGen}>
                        <SelectTrigger className="rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 1, 2].map(m => {
                            const date = subMonths(new Date(), m);
                            const val = format(date, 'MMMM yyyy');
                            return <SelectItem key={val} value={val}>{val}</SelectItem>
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl flex gap-3">
                      <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                      <p className="text-xs text-amber-700">Bills can only be generated once per month. Duplicate generation will be skipped for existing invoices.</p>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsGenModalOpen(false)} className="rounded-xl">Cancel</Button>
                    <Button onClick={() => handleGenerateMonthlyBills(billingMonthToGen)} isLoading={isLoading} className="rounded-xl font-bold">Generate Bills</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Dialog open={isAdding} onOpenChange={setIsAdding}>
                <DialogTrigger render={<Button className="gap-2 rounded-xl h-10 w-full sm:w-auto px-6 font-bold shadow-lg hover:shadow-xl transition-all"><Plus size={20} /> Add Library</Button>} />
                <DialogContent className="rounded-3xl sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                  <DialogHeader><DialogTitle>Onboard New Library</DialogTitle></DialogHeader>
                  <div className="grid gap-6 py-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Library Name</Label>
                        <Input 
                          value={newLib.name} 
                          onChange={e => setNewLib({...newLib, name: e.target.value})} 
                          className={cn("rounded-xl", formErrors.name && "border-red-500")}
                        />
                        {formErrors.name && <p className="text-[10px] text-red-500 font-bold">{formErrors.name}</p>}
                      </div>
                      <div className="space-y-2">
                        <Label>Owner Name</Label>
                        <Input 
                          value={newLib.ownerName} 
                          onChange={e => setNewLib({...newLib, ownerName: e.target.value})} 
                          className={cn("rounded-xl", formErrors.ownerName && "border-red-500")}
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Address</Label>
                      <Input 
                        value={newLib.address} 
                        onChange={e => setNewLib({...newLib, address: e.target.value})} 
                        className={cn("rounded-xl", formErrors.address && "border-red-500")}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Owner Email</Label>
                        <Input 
                          value={newLib.ownerEmail} 
                          onChange={e => setNewLib({...newLib, ownerEmail: e.target.value})} 
                          className="rounded-xl"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Owner Phone</Label>
                        <Input 
                          value={newLib.ownerPhone} 
                          onChange={e => setNewLib({...newLib, ownerPhone: e.target.value})} 
                          className={cn("rounded-xl", formErrors.ownerPhone && "border-red-500")}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label>Standard Seats</Label>
                        <Input 
                          type="number"
                          value={newLib.totalSeats === 0 ? '' : newLib.totalSeats || ''} 
                          onFocus={e => e.target.select()}
                          onChange={e => setNewLib({...newLib, totalSeats: e.target.value === '' ? 0 : parseInt(e.target.value) || 0})} 
                          className="rounded-xl"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Per Student Charge (₹)</Label>
                        <Input 
                          type="number"
                          value={newLib.perStudentMonthlyCharge} 
                          onFocus={e => e.target.select()}
                          onChange={e => setNewLib({...newLib, perStudentMonthlyCharge: parseInt(e.target.value) || 0})} 
                          className="rounded-xl font-bold"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Billing Mode</Label>
                        <Select value={newLib.billingMode} onValueChange={v => setNewLib({...newLib, billingMode: v as 'free' | 'paid'})}>
                          <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="paid">Paid (Standard)</SelectItem>
                            <SelectItem value="free">Free Project</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Discount Type</Label>
                        <Select value={newLib.discountType} onValueChange={v => setNewLib({...newLib, discountType: v as 'flat' | 'percent'})}>
                          <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="flat">Flat Cash</SelectItem>
                            <SelectItem value="percent">Percentage %</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Discount Value</Label>
                      <Input 
                        type="number"
                        value={newLib.discountValue} 
                        onFocus={e => e.target.select()}
                        onChange={e => setNewLib({...newLib, discountValue: e.target.value})} 
                        className="rounded-xl font-bold"
                      />
                    </div>
                    <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <Label className="text-[10px] uppercase font-bold text-slate-400">Monthly Bill Preview</Label>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-black text-slate-900 leading-none">
                          ₹{Math.max(0, 500 - (newLib.discountType === 'percent' ? (500 * Number(newLib.discountValue || 0)) / 100 : Number(newLib.discountValue || 0))).toFixed(2)}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">/ 50 seats</span>
                      </div>
                    </div>
                  </div>
                </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAdding(false)} className="rounded-xl">Cancel</Button>
                    <Button onClick={handleAddLibrary} isLoading={isLoading} className="rounded-xl font-bold">Create Library</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
                <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Library Name</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Owner</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Outstanding</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Sub. Status</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Due Date</TableHead>
                      <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLibraries.slice((libsPage - 1) * libsPageSize, libsPage * libsPageSize).map((lib) => (
                      <TableRow key={lib.id} className="border-slate-100 hover:bg-slate-50/50">
                        <TableCell>
                          <div className="font-bold text-slate-900 cursor-pointer hover:text-primary transition-colors" onClick={() => setSelectedLibraryForDetails(lib)}>{lib.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{lib.id.substring(0, 8)}</div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-700">{lib.ownerName || 'N/A'}</div>
                          <div className="text-xs text-slate-500">{lib.ownerPhone || 'No Phone'}</div>
                        </TableCell>
                        <TableCell>
                          <div className="font-bold text-slate-900">₹{(lib.totalOutstanding || 0).toLocaleString()}</div>
                        </TableCell>
                        <TableCell>
                          <Badge 
                            className={cn(
                              "rounded-full px-3 py-0.5 text-[10px] font-bold uppercase border-none",
                              lib.subscriptionStatus === 'active' && "bg-green-100 text-green-700",
                              lib.subscriptionStatus === 'payment_due' && "bg-orange-100 text-orange-700",
                              lib.subscriptionStatus === 'grace_period' && "bg-yellow-100 text-yellow-700",
                              lib.subscriptionStatus === 'suspended' && "bg-red-100 text-red-700",
                              (!lib.subscriptionStatus || lib.subscriptionStatus === 'closed') && "bg-slate-100 text-slate-700"
                            )}
                          >
                            {lib.subscriptionStatus?.replace('_', ' ') || 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-medium text-slate-600">
                            {lib.nextBillingDate ? format(safeGetDate(lib.nextBillingDate) || new Date(), 'dd MMM yyyy') : 'N/A'}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button 
                              variant="ghost" 
                              size="icon"
                              className="rounded-xl h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/5"
                              onClick={() => setSelectedLibraryForDetails(lib)}
                              title="View Details"
                            >
                              <ExternalLink size={14} />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              className="rounded-xl h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/5"
                              onClick={() => handleEditLibrary(lib)}
                              title="Edit Library"
                            >
                              <Edit2 size={14} />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              className="rounded-xl h-8 w-8 text-slate-400 hover:text-red-500 hover:bg-red-50"
                              onClick={() => setLibToDelete(lib)}
                              title="Delete Library"
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Accordion Card View */}
              <div className="lg:hidden space-y-4">
                {filteredLibraries.slice((libsPage - 1) * libsPageSize, libsPage * libsPageSize).map((lib) => (
                  <div key={lib.id} className="border border-slate-100 rounded-2xl p-4 bg-white shadow-sm">
                    <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleExpandLibrary(lib.id)}>
                      <div>
                        <div className="font-bold text-slate-900">{lib.name}</div>
                        <Badge 
                          className={cn(
                            "rounded-full px-2 py-0 mt-1 text-[10px] font-bold uppercase border-none shadow-sm",
                            (lib.accountStatus === 'active' || (!lib.accountStatus && lib.isActive)) && "bg-green-100 text-green-700",
                            lib.subscriptionStatus === 'payment_due' && "bg-orange-100 text-orange-700",
                            lib.subscriptionStatus === 'grace_period' && "bg-yellow-100 text-yellow-700",
                            lib.subscriptionStatus === 'suspended' && "bg-red-100 text-red-700"
                          )}
                        >
                          {lib.subscriptionStatus?.replace('_', ' ') || 'Inactive'}
                        </Badge>
                      </div>
                      {expandedLibraryIds.has(lib.id) ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                    </div>

                    {expandedLibraryIds.has(lib.id) && (
                      <div className="pt-4 border-t border-slate-100 mt-4 space-y-3">
                        <div className="text-xs text-slate-600">Address: {lib.address}</div>
                        <div className="text-xs text-slate-600">Owner: {lib.ownerName || 'N/A'}</div>
                        <div className="text-xs text-slate-600">Email: {lib.ownerEmail || 'N/A'}</div>
                        <div className="text-xs text-slate-600">Phone: {lib.ownerPhone || 'N/A'}</div>
                        <div className="text-xs text-slate-600">Seats: {lib.totalSeats}</div>
                        <div className="flex gap-2 flex-wrap pt-2">
                          <Button variant="ghost" size="sm" className="rounded-xl h-8 text-primary hover:bg-primary/5" onClick={() => setSelectedLibraryForDetails(lib)}><ExternalLink size={14} className="mr-1" /> View</Button>
                          <Button variant="ghost" size="sm" className="rounded-xl h-8 text-primary hover:bg-primary/5" onClick={() => handleEditLibrary(lib)}><Edit2 size={14} className="mr-1" /> Edit</Button>
                          <Button variant="ghost" size="sm" className="rounded-xl h-8 text-slate-500 hover:bg-slate-50" onClick={() => generateInvoice(lib, format(new Date(), 'MMMM yyyy'))}><FileText size={14} className="mr-1" /> Bill</Button>
                          <Select 
                            value={lib.accountStatus || (lib.isActive ? 'active' : 'inactive')} 
                            onValueChange={(v: any) => updateLibraryAccountStatus(lib.id, v)}
                          >
                            <SelectTrigger className="h-8 rounded-xl px-3 py-0 text-[10px] font-bold uppercase w-[110px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="inactive">Inactive</SelectItem>
                              <SelectItem value="suspended">Suspended</SelectItem>
                            </SelectContent>
                          </Select>
                          {user.role === 'super-admin' && (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="rounded-xl h-8 text-red-500 hover:text-red-600 hover:bg-red-50" 
                              onClick={() => setLibToDelete(lib)}
                            >
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {filteredLibraries.length > 0 && (
                <Pagination
                  currentPage={libsPage}
                  totalRecords={filteredLibraries.length}
                  pageSize={libsPageSize}
                  onPageChange={setLibsPage}
                  onPageSizeChange={(sz) => {
                    setLibsPageSize(sz);
                    setLibsPage(1);
                  }}
                />
              )}
          </CardContent>
        </Card>
      );
    }

    if (activeView === 'settings') {
      return (
        <div className="max-w-2xl mx-auto space-y-6">
          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="text-xl font-bold flex items-center gap-2">
                <CreditCard className="w-6 h-6 text-primary" /> Platform Payment Config
              </CardTitle>
              <CardDescription>
                Set the UPI ID to receive global bills from libraries.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form key={platformConfig ? 'config-loaded' : 'config-loading'} onSubmit={handleSavePlatformConfig} className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="upiId">Super Admin UPI ID</Label>
                  <Input 
                    id="upiId" 
                    name="upiId" 
                    placeholder="e.g. 9876543210@ybl" 
                    defaultValue={platformConfig?.upiId}
                    className="rounded-xl"
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="name">Business / Payee Name</Label>
                  <Input 
                    id="name" 
                    name="name" 
                    placeholder="e.g. LibStack Technologies" 
                    defaultValue={platformConfig?.name}
                    className="rounded-xl"
                    required
                  />
                </div>
                <Button type="submit" className="rounded-xl font-bold flex items-center justify-center gap-2" disabled={isSavingConfig}>
                  {isSavingConfig && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isSavingConfig ? 'Saving...' : 'Save Configuration'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border border-red-200 shadow-xl">
            <CardHeader className="bg-red-50/50 rounded-t-xl border-b border-red-100">
              <CardTitle className="text-xl font-bold text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-6 h-6" /> Danger Zone
              </CardTitle>
              <CardDescription className="text-red-600/80">
                Irreversible destructive actions for your platform.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900">Wipe All Data</h4>
                  <p className="text-sm text-slate-500 mt-1 max-w-sm">
                    Permanently deletes all libraries, students, attendance logs, invoices, and library admins. Your super admin account will remain.
                  </p>
                </div>
                <Dialog open={isResetDialogOpen} onOpenChange={setIsResetDialogOpen}>
                  <DialogTrigger render={<Button variant="destructive" className="font-bold rounded-xl whitespace-nowrap">Reset Database</Button>} />
                  <DialogContent className="rounded-3xl">
                    <DialogHeader>
                      <DialogTitle className="text-red-600 flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5" /> Warning: Permanent Data Loss
                      </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <p className="text-sm text-slate-700">
                        This action will permanently delete all data in the system (except Super Admins). This cannot be undone.
                      </p>
                      <div className="space-y-2">
                        <Label htmlFor="reset-confirm" className="text-sm font-semibold">
                          Type 'DELETE ALL' to confirm:
                        </Label>
                        <Input
                          id="reset-confirm"
                          value={resetConfirmationText}
                          onChange={(e) => setResetConfirmationText(e.target.value)}
                          placeholder="DELETE ALL"
                          className="rounded-xl"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsResetDialogOpen(false)} className="rounded-xl font-bold" disabled={isWiping}>
                        Cancel
                      </Button>
                      <Button 
                        variant="destructive" 
                        onClick={handleResetDatabase}
                        disabled={isWiping || resetConfirmationText.trim().toUpperCase() !== 'DELETE ALL'}
                        className="rounded-xl font-bold flex items-center justify-center gap-2"
                      >
                        {isWiping && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isWiping ? 'Wiping Database...' : 'Delete Everything'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    if (activeView === 'logs') {
      const filteredLogs = systemLogs.filter(log => {
        if (logSearchTerm && !log.message?.toLowerCase().includes(logSearchTerm.toLowerCase()) && !log.id.toLowerCase().includes(logSearchTerm.toLowerCase())) return false;
        if (logLevelFilter !== 'all' && log.level !== logLevelFilter) return false;
        return true;
      });

      return (
        <Card className="border-none shadow-sm rounded-3xl overflow-hidden bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-50 bg-white/50 backdrop-blur-md sticky top-0 z-10 px-6">
            <div>
              <CardTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Terminal className="text-primary" size={20} /> System Execution Logs
              </CardTitle>
              <CardDescription className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Real-time health monitoring & diagnostics</CardDescription>
            </div>
            <div className="flex items-center gap-2">
               <div className="relative group">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={14} />
                 <Input 
                   placeholder="Search message or ID..." 
                   className="pl-9 h-9 w-[240px] rounded-xl bg-slate-50/50 border-slate-100 focus:bg-white transition-all text-xs font-medium"
                   value={logSearchTerm}
                   onChange={(e) => setLogSearchTerm(e.target.value)}
                 />
               </div>
               <Select value={logLevelFilter} onValueChange={(v: any) => setLogLevelFilter(v)}>
                 <SelectTrigger className="h-9 w-[110px] rounded-xl bg-slate-50 border-slate-100 text-[10px] font-bold uppercase">
                   <SelectValue />
                 </SelectTrigger>
                 <SelectContent>
                    <SelectItem value="all">All Levels</SelectItem>
                    <SelectItem value="info">Info</SelectItem>
                    <SelectItem value="warn">Warning</SelectItem>
                    <SelectItem value="error">Error</SelectItem>
                 </SelectContent>
               </Select>
               <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl border-slate-100 hover:bg-slate-50" onClick={() => { setLogSearchTerm(''); setLogLevelFilter('all'); }}>
                 <RefreshCcw size={14} className="text-slate-500" />
               </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="hover:bg-transparent border-slate-100">
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-6">Level</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Timestamp</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Source / Library</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Action</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 w-full">Message</TableHead>
                    <TableHead className="text-right pr-6"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-32 text-center text-slate-400 italic text-xs">No matching logs found</TableCell>
                    </TableRow>
                  ) : (
                    filteredLogs.slice((logsPage - 1) * logsPageSize, logsPage * logsPageSize).map((log) => (
                      <TableRow key={log.id} className="group hover:bg-slate-50/80 transition-colors border-slate-50 cursor-pointer" onClick={() => setSelectedLog(log)}>
                        <TableCell className="pl-6">
                          <Badge className={cn(
                            "rounded-full px-2 py-0.5 text-[9px] font-black uppercase border-none shadow-sm",
                            log.level === 'error' ? "bg-red-500 text-white" : 
                            log.level === 'warn' ? "bg-amber-500 text-white" : "bg-blue-500 text-white"
                          )}>
                            {log.level}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="text-[11px] font-bold text-slate-600">{format(safeGetDate(log.timestamp) || new Date(), 'dd MMM HH:mm:ss')}</div>
                          <div className="text-[9px] text-slate-400 font-medium tracking-tighter">{log.id.slice(0, 8)}...</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                             <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                             <span className="text-[11px] font-bold text-slate-700">{log.libraryName || 'System'}</span>
                          </div>
                          <div className="text-[9px] text-slate-400 font-medium ml-3 italic">{log.module} / {log.page}</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant="outline" className="text-[9px] border-slate-200 text-slate-500 bg-white font-bold">{log.action || 'Unknown'}</Badge>
                        </TableCell>
                        <TableCell className="max-w-md">
                          <div className="text-xs font-medium text-slate-800 line-clamp-1 group-hover:line-clamp-none transition-all">{log.message}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {log.userName && <span className="text-[9px] text-slate-400">By: {log.userName}</span>}
                            {log.component && <span className="text-[9px] text-slate-400">• Component: {log.component}</span>}
                          </div>
                        </TableCell>
                        <TableCell className="text-right pr-6">
                           <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                             <ExternalLink size={12} className="text-slate-400" />
                           </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            
            <div className="p-4 border-t border-slate-50 bg-slate-50/30">
               <Pagination 
                 currentPage={logsPage} 
                 totalRecords={filteredLogs.length} 
                 pageSize={logsPageSize} 
                 onPageChange={setLogsPage}
                 onPageSizeChange={(sz) => {
                   setLogsPageSize(sz);
                   setLogsPage(1);
                 }}
               />
            </div>
          </CardContent>
        </Card>
      );
    }

    if (activeView === 'seats') {
      return (
        <div className="flex h-[400px] items-center justify-center rounded-3xl bg-white shadow-xl">
          <div className="text-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400">
              <Search size={24} />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Global Seats View</h3>
            <p className="text-slate-500">Detailed global seats management is coming in the next update.</p>
          </div>
        </div>
      );
    }

    if (activeView === 'students') {
      return (
        <Card className="border-none shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold">Global People Directory</CardTitle>
              <CardDescription>All registered members across all libraries</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
              {/* Desktop Table View */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Library</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.slice((studentsPage - 1) * studentsPageSize, studentsPage * studentsPageSize).map(s => (
                      <TableRow key={s.id}>
                        <TableCell className="font-bold">{s.name}</TableCell>
                        <TableCell>{getLibraryName(s.libraryId)}</TableCell>
                        <TableCell>{s.phone}</TableCell>
                        <TableCell>
                          <Badge variant={s.status === 'active' ? 'default' : 'secondary'}>{s.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Accordion Card View */}
              <div className="lg:hidden space-y-4">
                {students.slice((studentsPage - 1) * studentsPageSize, studentsPage * studentsPageSize).map(s => (
                  <div key={s.id} className="border border-slate-100 rounded-2xl p-4 bg-white shadow-sm">
                    <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleExpandLibrary(s.id)}>
                      <div>
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <Badge variant={s.status === 'active' ? 'default' : 'secondary'} className="rounded-full px-2 py-0 mt-1 text-[10px] font-bold uppercase">{s.status}</Badge>
                      </div>
                      {expandedLibraryIds.has(s.id) ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                    </div>

                    {expandedLibraryIds.has(s.id) && (
                      <div className="pt-4 border-t border-slate-100 mt-4 space-y-3">
                        <div className="text-xs text-slate-600">Library: {getLibraryName(s.libraryId)}</div>
                        <div className="text-xs text-slate-600">Phone: {s.phone}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {students.length > 0 && (
                <Pagination
                  currentPage={studentsPage}
                  totalRecords={students.length}
                  pageSize={studentsPageSize}
                  onPageChange={setStudentsPage}
                  onPageSizeChange={(sz) => {
                    setStudentsPageSize(sz);
                    setStudentsPage(1);
                  }}
                />
              )}
          </CardContent>
        </Card>
      );
    }

    if (activeView === 'attendance') {
      return (
        <Card className="border-none shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold">Global Attendance Logs</CardTitle>
              <CardDescription>Real-time check-ins across the ecosystem</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
              {/* Desktop Table View */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student ID</TableHead>
                      <TableHead>Library</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendance.slice((attendancePage - 1) * attendancePageSize, attendancePage * attendancePageSize).map(a => (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-xs">{a.studentId}</TableCell>
                        <TableCell>{getLibraryName(a.libraryId)}</TableCell>
                        <TableCell>
                          <Badge variant={a.type === 'check-in' ? 'default' : 'outline'}>{a.type}</Badge>
                        </TableCell>
                        <TableCell>{safeGetDate(a.timestamp)?.toLocaleString() || 'N/A'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Accordion Card View */}
              <div className="lg:hidden space-y-4">
                {attendance.slice((attendancePage - 1) * attendancePageSize, attendancePage * attendancePageSize).map(a => (
                  <div key={a.id} className="border border-slate-100 rounded-2xl p-4 bg-white shadow-sm">
                    <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleExpandLibrary(a.id)}>
                      <div>
                        <div className="font-mono text-xs text-slate-900">{a.studentId}</div>
                        <Badge variant={a.type === 'check-in' ? 'default' : 'outline'} className="rounded-full px-2 py-0 mt-1 text-[10px] font-bold uppercase">{a.type}</Badge>
                      </div>
                      {expandedLibraryIds.has(a.id) ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                    </div>

                    {expandedLibraryIds.has(a.id) && (
                      <div className="pt-4 border-t border-slate-100 mt-4 space-y-3">
                        <div className="text-xs text-slate-600">Library: {getLibraryName(a.libraryId)}</div>
                        <div className="text-xs text-slate-600">Time: {safeGetDate(a.timestamp)?.toLocaleString() || 'N/A'}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {attendance.length > 0 && (
                <Pagination
                  currentPage={attendancePage}
                  totalRecords={attendance.length}
                  pageSize={attendancePageSize}
                  onPageChange={setAttendancePage}
                  onPageSizeChange={(sz) => {
                    setAttendancePageSize(sz);
                    setAttendancePage(1);
                  }}
                />
              )}
          </CardContent>
        </Card>
      );
    }

    if (activeView === 'payments') {
      return (
        <Card className="border-none shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold">Global Revenue Stream</CardTitle>
              <CardDescription>Payment history across all tenants</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
              {/* Desktop Table View */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Library</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.slice((paymentsPage - 1) * paymentsPageSize, paymentsPage * paymentsPageSize).map(p => (
                      <TableRow key={p.id}>
                        <TableCell>{getLibraryName(p.libraryId)}</TableCell>
                        <TableCell className="font-bold">₹{p.amount}</TableCell>
                        <TableCell>
                          <Badge variant={p.status === 'paid' ? 'default' : 'destructive'}>{p.status}</Badge>
                        </TableCell>
                        <TableCell>{safeGetDate(p.date)?.toLocaleDateString() || 'N/A'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Accordion Card View */}
              <div className="lg:hidden space-y-4">
                {payments.slice((paymentsPage - 1) * paymentsPageSize, paymentsPage * paymentsPageSize).map(p => (
                  <div key={p.id} className="border border-slate-100 rounded-2xl p-4 bg-white shadow-sm">
                    <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleExpandLibrary(p.id)}>
                      <div>
                        <div className="font-bold text-slate-900">{getLibraryName(p.libraryId)}</div>
                        <div className="text-sm font-bold text-primary mt-1">₹{p.amount}</div>
                      </div>
                      {expandedLibraryIds.has(p.id) ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                    </div>

                    {expandedLibraryIds.has(p.id) && (
                      <div className="pt-4 border-t border-slate-100 mt-4 space-y-3">
                        <div className="text-xs text-slate-600">Status: <Badge variant={p.status === 'paid' ? 'default' : 'destructive'} className="rounded-full text-[10px]">{p.status}</Badge></div>
                        <div className="text-xs text-slate-600">Date: {safeGetDate(p.date)?.toLocaleDateString() || 'N/A'}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {payments.length > 0 && (
                <Pagination
                  currentPage={paymentsPage}
                  totalRecords={payments.length}
                  pageSize={paymentsPageSize}
                  onPageChange={setPaymentsPage}
                  onPageSizeChange={(sz) => {
                    setPaymentsPageSize(sz);
                    setPaymentsPage(1);
                  }}
                />
              )}
          </CardContent>
        </Card>
      );
    }

    // Default Dashboard View
    return (
      <div className="space-y-8">
        {pendingUsers.length > 0 && (
          <Card className="border-none shadow-xl bg-orange-50">
            <CardHeader>
              <CardTitle className="text-lg font-bold text-orange-900 flex items-center gap-2">
                <Clock className="w-5 h-5" /> Pending Admin Approvals ({pendingUsers.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Desktop Table View */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Requested At</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingUsers.slice((pendingUsersPage - 1) * pendingUsersPageSize, pendingUsersPage * pendingUsersPageSize).map(user => (
                      <TableRow key={user.uid}>
                        <TableCell className="font-semibold">{user.email}</TableCell>
                        <TableCell>
                          {user.registrationDetails?.createdAt
                            ? (typeof user.registrationDetails.createdAt === 'string'
                              ? new Date(user.registrationDetails.createdAt).toLocaleDateString()
                              : user.registrationDetails.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A')
                            : 'N/A'}
                        </TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button 
                            size="sm" 
                            onClick={() => handleApproveAdmin(user.uid, user)} 
                            className="rounded-xl font-bold bg-green-600 hover:bg-green-700"
                            disabled={processingAdminUid === user.uid}
                          >
                            {processingAdminUid === user.uid ? (
                              <>
                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                Approve
                              </>
                            ) : (
                              'Approve'
                            )}
                          </Button>
                          <Button 
                            size="sm" 
                            variant="destructive" 
                            onClick={() => setAdminToReject(user.uid)} 
                            className="rounded-xl font-bold"
                            disabled={processingAdminUid === user.uid}
                          >
                            Reject
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Accordion Card View */}
              <div className="lg:hidden space-y-4">
                {pendingUsers.slice((pendingUsersPage - 1) * pendingUsersPageSize, pendingUsersPage * pendingUsersPageSize).map(user => (
                  <div key={user.uid} className="border border-orange-100 rounded-2xl p-4 bg-white shadow-sm">
                    <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleExpandLibrary(user.uid)}>
                      <div className="font-bold text-slate-900">{user.email}</div>
                      {expandedLibraryIds.has(user.uid) ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                    </div>

                    {expandedLibraryIds.has(user.uid) && (
                      <div className="pt-4 border-t border-orange-100 mt-4 space-y-3">
                        <div className="text-xs text-slate-600">Requested at: {user.registrationDetails?.createdAt
                          ? (typeof user.registrationDetails.createdAt === 'string'
                            ? new Date(user.registrationDetails.createdAt).toLocaleDateString()
                            : user.registrationDetails.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A')
                          : 'N/A'}</div>
                        <div className="flex gap-2 pt-2">
                          <Button 
                            size="sm" 
                            onClick={() => handleApproveAdmin(user.uid, user)} 
                            className="rounded-xl font-bold bg-green-600 hover:bg-green-700"
                            disabled={processingAdminUid === user.uid}
                          >
                            {processingAdminUid === user.uid ? (
                              <>
                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                Approve
                              </>
                            ) : (
                              'Approve'
                            )}
                          </Button>
                          <Button 
                            size="sm" 
                            variant="destructive" 
                            onClick={() => setAdminToReject(user.uid)} 
                            className="rounded-xl font-bold"
                            disabled={processingAdminUid === user.uid}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {pendingUsers.length > 0 && (
                <Pagination
                  currentPage={pendingUsersPage}
                  totalRecords={pendingUsers.length}
                  pageSize={pendingUsersPageSize}
                  onPageChange={setPendingUsersPage}
                  onPageSizeChange={(sz) => {
                    setPendingUsersPageSize(sz);
                    setPendingUsersPage(1);
                  }}
                />
              )}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-none shadow-xl bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Active Libraries</CardTitle>
              <Building2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-extrabold text-card-foreground">{activeLibrariesCount}</div>
              <p className="mt-1 text-xs font-semibold text-primary">Total: {libraries.length}</p>
            </CardContent>
          </Card>
          <Card className="border-none shadow-xl bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Suspended</CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-extrabold text-card-foreground">{suspendedLibrariesCount}</div>
              <p className="mt-1 text-xs text-muted-foreground">Grace Period: {gracePeriodCount}</p>
            </CardContent>
          </Card>
          <Card className="border-none shadow-xl bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Revenue (This Month)</CardTitle>
              <IndianRupee className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-extrabold text-card-foreground">₹{revenueThisMonth.toLocaleString()}</div>
              <p className="mt-1 text-xs text-muted-foreground">Collection Rate: {collectionRate.toFixed(1)}%</p>
            </CardContent>
          </Card>
          <Card className="border-none shadow-xl bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Pending Payments</CardTitle>
              <CreditCard className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-extrabold text-card-foreground">₹{totalPendingRevenue.toLocaleString()}</div>
              <p className="mt-1 text-xs text-muted-foreground">{paymentDueCount} libraries due</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-3">
            <Card className="border-none shadow-xl bg-card">
              <CardHeader>
                <CardTitle className="text-lg font-bold">Revenue Growth</CardTitle>
                <CardDescription>Last 6 months collection trend</CardDescription>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      formatter={(val) => [`₹${val}`, 'Revenue']}
                    />
                    <Bar dataKey="revenue" fill={currentTheme.primary} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-none shadow-xl bg-card">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold">Top Libraries</CardTitle>
                  <CardDescription>By student capacity</CardDescription>
                </div>
                <Button variant="ghost" size="sm" className="text-primary font-bold" onClick={() => handleViewChange('libraries')}>View All</Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {libraries.sort((a, b) => (b.totalSeats || 0) - (a.totalSeats || 0)).slice(0, 5).map((lib, i) => (
                    <div key={lib.id} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                          {i + 1}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{lib.name}</p>
                          <p className="text-[10px] text-slate-400 uppercase font-bold tracking-tight">{lib.ownerName || 'N/A'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-slate-900">{lib.totalSeats || 0} Seats</p>
                        <Badge variant="outline" className="text-[9px] h-4 border-slate-200">ACTIVE</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  };
  return (
    <div className="space-y-8">
      {isPreloadingEdit && <FullScreenLoader />}
      {renderMainContent()}

      {libToDelete && (
        <Dialog open={!!libToDelete} onOpenChange={(open) => !open && setLibToDelete(null)}>
          <DialogContent className="rounded-3xl">
            <DialogHeader>
              <DialogTitle>Confirm Deletion</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-slate-500">
              Are you sure you want to delete <strong>{libToDelete.name}</strong>? This action will permanently remove all associated data, including students, logs, and billing. This cannot be undone.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setLibToDelete(null)} className="rounded-xl">Cancel</Button>
              <Button variant="destructive" isLoading={isDeleting} onClick={() => handleDeleteLibrary(libToDelete.id)} className="rounded-xl">Delete Library</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {invoiceToUpdate && (
        <Dialog open={!!invoiceToUpdate} onOpenChange={(open) => !open && setInvoiceToUpdate(null)}>
          <DialogContent className="rounded-3xl sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-primary">
                <CreditCard className="h-5 w-5" /> Confirm Payment
              </DialogTitle>
            </DialogHeader>
            <div className="py-4 space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                {invoiceToUpdate?.currentStatus === 'verifying' 
                  ? 'Please verify the transaction details below before approving.' 
                  : 'Are you sure you want to mark this invoice as Paid?'}
              </p>
              
              {invoiceToUpdate?.currentStatus === 'verifying' && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
                  {invoices.find(i => i.id === invoiceToUpdate.id)?.transactionId && (
                    <div>
                      <Label className="text-[10px] uppercase font-bold text-slate-400">Transaction ID</Label>
                      <p className="font-mono text-sm font-bold text-slate-700">
                        {invoices.find(i => i.id === invoiceToUpdate.id)?.transactionId}
                      </p>
                    </div>
                  )}
                  {invoices.find(i => i.id === invoiceToUpdate.id)?.screenshotUrl && (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <div>
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Proof</h4>
                        <Label className="text-xs font-bold text-slate-700">Payment Screenshot</Label>
                      </div>
                      <div className="relative group overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        <img 
                          src={invoices.find(i => i.id === invoiceToUpdate.id)?.screenshotUrl} 
                          alt="Payment screenshot" 
                          className="w-full h-auto object-contain max-h-[300px] cursor-pointer"
                          onClick={() => window.open(invoices.find(i => i.id === invoiceToUpdate.id)?.screenshotUrl!, '_blank')}
                        />
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/5 pointer-events-none">
                           <p className="text-[10px] font-bold text-slate-700 bg-white/80 backdrop-blur-sm px-2 py-1 rounded-full shadow-sm">
                             Click to expand
                           </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <p className="text-xs text-amber-600 font-medium">
                Note: Once marked as paid, this action cannot be undone.
              </p>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button 
                variant="outline" 
                onClick={async () => {
                  if (invoiceToUpdate?.currentStatus === 'verifying') {
                    setIsUpdatingStatus(true);
                    try {
                      await updateDoc(doc(db, 'invoices', invoiceToUpdate.id), { 
                        status: 'pending', 
                        transactionId: null, 
                        screenshotUrl: null 
                      });

                      // Send rejection notification to library admin/staff
                      try {
                        const invDoc = await getDoc(doc(db, 'invoices', invoiceToUpdate.id));
                        if (invDoc.exists()) {
                          const invData = invDoc.data();
                          const libraryId = invData.libraryId;
                          
                          const libDoc = await getDoc(doc(db, 'libraries', libraryId));
                          const libData = libDoc.exists() ? libDoc.data() : null;
                          
                          const staffQ = query(collection(db, 'users'), where('libraryId', '==', libraryId));
                          const staffSnap = await getDocs(staffQ);
                          
                          const notifyUids = new Set<string>();
                          staffSnap.docs.forEach(d => {
                            const uData = d.data();
                            if (uData.role === 'library-admin' || uData.role === 'library-staff') {
                              notifyUids.add(d.id);
                            }
                          });
                          if (libData && libData.ownerUid) {
                            notifyUids.add(libData.ownerUid);
                          }
                          
                          const notifPromises = Array.from(notifyUids).map(targetUid => 
                            addDoc(collection(db, 'notifications'), {
                              user_uid: targetUid,
                              title: 'Payment Rejected',
                              message: 'Your Platform Fee payment has been rejected. Please submit the payment again.',
                              type: 'platform_billing',
                              targetId: invoiceToUpdate.id,
                              read: false,
                              created_at: serverTimestamp(),
                              createdAt: serverTimestamp()
                            })
                          );
                          await Promise.all(notifPromises);
                        }
                      } catch (notifErr) {
                        console.error('Failed to send rejection notifications:', notifErr);
                      }

                      toast.success('Payment Rejected. Invoice moved back to pending.');
                    } catch (e) {
                      toast.error('Failed to reject payment');
                    } finally {
                      setIsUpdatingStatus(false);
                    }
                  }
                  setInvoiceToUpdate(null);
                }}
                className="rounded-xl flex-1 flex items-center justify-center gap-2"
                disabled={isUpdatingStatus}
              >
                {isUpdatingStatus ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Rejecting...
                  </>
                ) : (
                  invoiceToUpdate?.currentStatus === 'verifying' ? 'Reject Payment' : 'Cancel'
                )}
              </Button>
              <Button 
                onClick={handleConfirmStatusChange} 
                className="rounded-xl flex-1 font-bold"
                disabled={isUpdatingStatus}
              >
                {isUpdatingStatus ? 'Updating...' : 'Approve & Mark Paid'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {editingLib && (
        <Dialog open={!!editingLib} onOpenChange={(open) => !open && setEditingLib(null)}>
          <DialogContent className="rounded-3xl sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-primary" /> Edit Library Details
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-6 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Library Name</Label>
                  <Input 
                    value={editingLib.name} 
                    onChange={e => setEditingLib({...editingLib, name: e.target.value})} 
                    className={cn("rounded-xl", formErrors.name && "border-red-500")}
                  />
                  {formErrors.name && <p className="text-[10px] text-red-500 font-bold">{formErrors.name}</p>}
                </div>
                <div className="space-y-2">
                  <Label>Owner Name</Label>
                  <Input 
                    value={editingLib.ownerName} 
                    onChange={e => setEditingLib({...editingLib, ownerName: e.target.value})} 
                    className={cn("rounded-xl", formErrors.ownerName && "border-red-500")}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Address</Label>
                <Input 
                  value={editingLib.address} 
                  onChange={e => setEditingLib({...editingLib, address: e.target.value})} 
                  className={cn("rounded-xl", formErrors.address && "border-red-500")}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Owner Email</Label>
                  <Input 
                    value={editingLib.ownerEmail} 
                    onChange={e => setEditingLib({...editingLib, ownerEmail: e.target.value})} 
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Owner Phone</Label>
                  <Input 
                    value={editingLib.ownerPhone} 
                    onChange={e => setEditingLib({...editingLib, ownerPhone: e.target.value})} 
                    className={cn("rounded-xl", formErrors.ownerPhone && "border-red-500")}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>Standard Seats</Label>
                  <Input 
                    type="number"
                    value={editingLib.totalSeats === 0 ? '' : editingLib.totalSeats || ''} 
                    onFocus={e => e.target.select()}
                    onChange={e => setEditingLib({...editingLib, totalSeats: e.target.value === '' ? 0 : parseInt(e.target.value) || 0})} 
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Per Student (₹)</Label>
                  <Input 
                    type="number"
                    value={editingLib.perStudentMonthlyCharge} 
                    onFocus={e => e.target.select()}
                    onChange={e => setEditingLib({...editingLib, perStudentMonthlyCharge: parseInt(e.target.value) || 0})} 
                    className="rounded-xl font-bold"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Billing Mode</Label>
                  <Select value={editingLib.billingMode || 'paid'} onValueChange={v => setEditingLib({...editingLib, billingMode: v as 'free' | 'paid'})}>
                    <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="paid">Paid (Standard)</SelectItem>
                      <SelectItem value="free">Free Project</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Discount Type</Label>
                  <Select value={editingLib.discountType || 'flat'} onValueChange={v => setEditingLib({...editingLib, discountType: v as 'flat' | 'percent'})}>
                    <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="flat">Flat Cash</SelectItem>
                      <SelectItem value="percent">Percentage %</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Discount Value</Label>
                  <Input 
                    type="number"
                    value={editingLib.discountValue} 
                    onFocus={e => e.target.select()}
                    onChange={e => setEditingLib({...editingLib, discountValue: Number(e.target.value)})} 
                    className="rounded-xl"
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {editingLib.billingMode === 'paid' ? 'Estimated Monthly Billing' : 'Shadow Billing Estimate'}
                  </h4>
                  <Badge variant="outline" className={cn(
                    "font-bold",
                    editingLib.billingMode === 'paid' ? "bg-primary/5 text-primary border-primary/10" : "bg-slate-200 text-slate-500 border-slate-300 italic"
                  )}>
                    {editingLib.billingMode === 'paid' ? 'Real-time Calc' : 'Not Charged'}
                  </Badge>
                </div>
                
                {(() => {
                  const billingMonth = format(new Date(), 'MMMM yyyy');
                  const proportionalCount = calculateProportionalActiveCount(students, editingLib.id, billingMonth);
                  const baseRate = 2; // ₹2 per student
                  const baseTotal = proportionalCount * baseRate;
                  let discount = 0;
                  if (editingLib.discountType === 'percent') {
                    discount = (baseTotal * (editingLib.discountValue || 0)) / 100;
                  } else {
                    discount = editingLib.discountValue || 0;
                  }
                  const taxable = Math.max(0, baseTotal - discount);
                  const gst = (taxable * 18) / 100;
                  const final = taxable + gst;

                  return (
                    <div className={cn("grid grid-cols-2 gap-4", editingLib.billingMode === 'free' && "opacity-60")}>
                      <div className="space-y-1">
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Proportional Active Students</p>
                        <p className="font-bold text-slate-700">{proportionalCount.toFixed(2)}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] text-slate-400 font-bold uppercase">{editingLib.billingMode === 'paid' ? 'Base Amount (₹2/student)' : 'Shadow Base (₹2/student)'}</p>
                        <p className="font-bold text-slate-700">₹{baseTotal.toFixed(2)}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">Discount Applied</p>
                        <p className="font-bold text-red-500">-₹{discount.toFixed(2)}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">
                          {editingLib.billingMode === 'paid' ? 'Final Estimated Bill' : 'Calculated Shadow Bill'}
                        </p>
                        <p className={cn("text-lg font-black", editingLib.billingMode === 'paid' ? "text-primary" : "text-slate-500")}>₹{final.toFixed(2)}</p>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {editingLib.billingMode === 'free' && (
                <div className="bg-green-50 p-4 rounded-2xl border border-green-100 flex items-center gap-3">
                  <div className="p-2 bg-green-100 rounded-xl">
                    <ShieldCheck className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-green-800 uppercase tracking-wider">Free Project Mode Enabled</p>
                    <p className="text-[10px] text-green-600 font-medium">No actual platform charges will be generated.</p>
                  </div>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingLib(null)} className="rounded-xl">Cancel</Button>
              <Button onClick={handleUpdateLibrary} isLoading={isLoading} className="rounded-xl font-bold px-8">Update Details</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <AnimatePresence>
        {selectedLibraryForDetails && (
          <LibraryDetailsDrawer 
            lib={selectedLibraryForDetails} 
            onClose={() => setSelectedLibraryForDetails(null)} 
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {selectedLog && (
          <LogDetailsDrawer 
            log={selectedLog} 
            onClose={() => setSelectedLog(null)} 
            onCopy={copyToClipboard}
            onDownload={downloadLogAsJson}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function LogDetailsDrawer({ log, onClose, onCopy, onDownload }: { log: SystemLog, onClose: () => void, onCopy: (t: string) => void, onDownload: (l: SystemLog) => void }) {
  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-y-0 right-0 w-full md:w-[450px] bg-white shadow-2xl z-50 overflow-hidden border-l border-slate-100 flex flex-col"
    >
      <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
         <div className="flex items-center gap-3">
            <div className={cn(
              "h-10 w-10 rounded-2xl flex items-center justify-center shadow-sm",
              log.level === 'error' ? "bg-red-500 text-white" : 
              log.level === 'warn' ? "bg-amber-500 text-white" : "bg-primary text-white"
            )}>
              <Terminal size={20} />
            </div>
            <div>
              <h3 className="font-black text-slate-900 tracking-tight">Log Details</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Diagnostic information</p>
            </div>
         </div>
         <Button variant="ghost" size="icon" onClick={onClose} className="rounded-xl hover:bg-white transition-colors">
            <X size={20} className="text-slate-400" />
         </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
         {/* Summary Section */}
         <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
               <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Timestamp</p>
                  <p className="text-xs font-bold text-slate-700">{format(safeGetDate(log.timestamp) || new Date(), 'dd MMM yyyy, HH:mm:ss')}</p>
               </div>
               <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Level</p>
                  <Badge className={cn(
                    "rounded-full px-2 py-0.5 text-[9px] font-black uppercase border-none",
                    log.level === 'error' ? "bg-red-500 text-white" : 
                    log.level === 'warn' ? "bg-amber-500 text-white" : "bg-primary text-white"
                  )}>
                    {log.level}
                  </Badge>
               </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
               <p className="text-[10px] font-bold text-slate-400 uppercase">Message</p>
               <p className="text-sm font-medium text-slate-900 leading-relaxed">{log.message}</p>
            </div>
         </div>

         {/* Context Section */}
         <div className="space-y-3">
            <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Globe size={14} className="text-primary" /> Execution Context
            </h4>
            <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
               {[
                 { label: 'Module', value: log.module, icon: Cpu },
                 { label: 'Page', value: log.page, icon: Globe },
                 { label: 'Action', value: log.action, icon: Terminal },
                 { label: 'Component', value: log.component, icon: Laptop },
                 { label: 'Library', value: log.libraryName, icon: Building2 },
                 { label: 'User', value: log.userName, icon: User },
                 { label: 'User Role', value: log.userRole, icon: ShieldCheck },
               ].filter(i => i.value).map((item, idx) => (
                 <div key={idx} className="p-3 border-b border-slate-50 last:border-none flex items-center justify-between group hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-2.5">
                       <item.icon size={14} className="text-slate-400" />
                       <span className="text-[11px] font-bold text-slate-500 uppercase">{item.label}</span>
                    </div>
                    <span className="text-xs font-bold text-slate-800">{item.value}</span>
                 </div>
               ))}
            </div>
         </div>

         {/* Device info if available */}
         {(log.browser || log.os || log.device) && (
           <div className="space-y-3">
              <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Laptop size={14} className="text-primary" /> Environment Details
              </h4>
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm grid grid-cols-3 divide-x divide-slate-100">
                 {log.browser && (
                   <div className="p-3 text-center">
                      <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Browser</p>
                      <p className="text-[11px] font-bold text-slate-700">{log.browser}</p>
                   </div>
                 )}
                 {log.os && (
                   <div className="p-3 text-center">
                      <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">OS</p>
                      <p className="text-[11px] font-bold text-slate-700">{log.os}</p>
                   </div>
                 )}
                 {log.device && (
                   <div className="p-3 text-center">
                      <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Device</p>
                      <p className="text-[11px] font-bold text-slate-700">{log.device}</p>
                   </div>
                 )}
              </div>
           </div>
         )}

         {/* Stack Trace / Metadata */}
         {(log.stack || log.metadata || log.requestPayload || log.responsePayload) && (
           <div className="space-y-3">
              <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <FileJson size={14} className="text-primary" /> Technical Data
              </h4>
              <div className="space-y-2">
                {log.stack && (
                  <div className="p-4 rounded-2xl bg-slate-900 text-slate-300 font-mono text-[10px] leading-relaxed overflow-x-auto border border-slate-800">
                    <p className="text-red-400 font-bold mb-2">Stack Trace:</p>
                    {log.stack}
                  </div>
                )}
                {(log.metadata || log.requestPayload || log.responsePayload) && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 font-mono text-[10px] text-slate-700 overflow-x-auto relative group/code">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="absolute top-2 right-2 h-7 w-7 rounded-lg bg-white/50 backdrop-blur-sm opacity-0 group-hover/code:opacity-100 transition-opacity"
                      onClick={() => onCopy(JSON.stringify({ metadata: log.metadata, request: log.requestPayload, response: log.responsePayload }, null, 2))}
                    >
                      <Copy size={12} className="text-slate-400" />
                    </Button>
                    <pre>{JSON.stringify({ 
                      metadata: log.metadata, 
                      request: log.requestPayload, 
                      response: log.responsePayload 
                    }, null, 2)}</pre>
                  </div>
                )}
              </div>
           </div>
         )}
      </div>

      <div className="p-6 border-t border-slate-50 bg-white grid grid-cols-2 gap-3">
         <Button variant="outline" className="rounded-xl font-bold gap-2 text-slate-600" onClick={() => onDownload(log)}>
            <Download size={14} /> Download JSON
         </Button>
         <Button variant="outline" className="rounded-xl font-bold gap-2 text-slate-600" onClick={() => onCopy(`${log.level.toUpperCase()}: ${log.message}\nContext: ${log.module}/${log.page}\nAction: ${log.action}`)}>
            <Copy size={14} /> Copy Summary
         </Button>
      </div>
    </motion.div>
  );
}
