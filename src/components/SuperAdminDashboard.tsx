import { DEFAULT_ROLE_PERMISSIONS } from '../lib/auth/authService';
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { ThemeContext } from '../App';
import { themes } from '../constants';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { logAudit } from '../lib/logger';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { 
  collection, 
  onSnapshot, 
  query, 
  doc, 
  updateDoc, 
  setDoc, 
  addDoc, 
  deleteDoc, 
  serverTimestamp, 
  getDocs, 
  getDoc, 
  where, 
  orderBy, 
  limit, 
  startAfter, 
  getCountFromServer, 
  getAggregateFromServer, 
  sum 
, writeBatch, Timestamp } from 'firebase/firestore';
import { Library, UserProfile, Student, Invoice, AttendanceLog, Bill, DiscountRequest, SystemLog, SubscriptionPlan, BillingDuration } from '../types';
import { InvoiceModernView } from './InvoiceModernView';
import { downloadInvoicePDF as downloadInvoicePDFUtil } from '../utils/invoiceDownload';
import { sendNotification, DEFAULT_SUBSCRIPTION_PLANS } from '../services/notificationService';
import { getSubscriptionPlans, getBillingDurations, getBillingSettings, BillingSettings, saveSubscriptionPlan, deleteSubscriptionPlan, saveBillingDuration, deleteBillingDuration, saveBillingSettings } from '../services/subscriptionService';
import { SubscriptionPlanSelector } from './forms/SubscriptionPlanSelector';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from './ui/dialog';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { toast } from './ui/sonner';
import { ConfirmationModal } from './ui/ConfirmationModal';
import { Users, Building2, IndianRupee, TrendingUp, Plus, Search, Trash2, Edit2, FileText, Download, CheckCircle2, Clock, AlertTriangle, CreditCard, ShieldCheck, ChevronUp, ChevronDown, Loader2, ExternalLink, Terminal, History, Filter, Copy, FileJson, RefreshCcw, X, User, Globe, Cpu, Laptop, Smartphone, Phone, Check, Eye as EyeIcon, UserPlus, ArrowRight, Wallet, TrendingDown, Calendar, Settings, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, startOfMonth, subMonths, endOfMonth, getDaysInMonth } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cn, validatePhone, normalizePhone, validateGST, validateEmail } from '../lib/utils';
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
  const [platformConfig, setPlatformConfig] = useState<{ upiId: string, name: string, razorpayKeyId?: string, razorpayKeySecret?: string } | null>(null);
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingLib, setEditingLib] = useState<Library | null>(null);
  const [addStep, setAddStep] = useState<1 | 2 | 3>(1);
  const [editStep, setEditStep] = useState<1 | 2 | 3>(1);
  const [newLibPlan, setNewLibPlan] = useState<SubscriptionPlan>(DEFAULT_SUBSCRIPTION_PLANS[1]);
  const [newLibCustomSeats, setNewLibCustomSeats] = useState(150);
  const [newLibCustomPrice, setNewLibCustomPrice] = useState(1200);
  const [editingCustomSeats, setEditingCustomSeats] = useState(150);
  const [editingCustomPrice, setEditingCustomPrice] = useState(1200);

  // Dynamic subscription database setup state
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [durations, setDurations] = useState<BillingDuration[]>([]);
  const [billingSettings, setBillingSettings] = useState<BillingSettings | null>(null);

  // Trigger reloading of dynamic lists
  const loadDynamicSubscriptionData = async () => {
    try {
      const fetchedPlans = await getSubscriptionPlans(true);
      const fetchedDurations = await getBillingDurations(true);
      const fetchedSettings = await getBillingSettings(true);
      setPlans(fetchedPlans);
      setDurations(fetchedDurations);
      setBillingSettings(fetchedSettings);
    } catch (err) {
      console.error("Failed to load dynamic subscription database setup:", err);
    }
  };

  useEffect(() => {
    loadDynamicSubscriptionData();
  }, []);

  // Subscription Setup manager states
  const [editingPlanItem, setEditingPlanItem] = useState<SubscriptionPlan | null>(null);
  const [editingDurationItem, setEditingDurationItem] = useState<BillingDuration | null>(null);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [isDurationModalOpen, setIsDurationModalOpen] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [savingDuration, setSavingDuration] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const [selectedLibraryForDetails, setSelectedLibraryForDetails] = useState<Library | null>(null);
  const [isGenModalOpen, setIsGenModalOpen] = useState(false);
  const [billingMonthToGen, setBillingMonthToGen] = useState(format(new Date(), 'MMMM yyyy'));
  const [isLoading, setIsLoading] = useState(false);
  const [newLib, setNewLib] = useState({ 
    name: '', 
    address: '', 
    ownerName: '', 
    ownerPhone: '', 
    ownerEmail: '',
    gstNumber: '',
    discountType: 'flat' as 'flat' | 'percent',
    discountValue: '' as string | number,
    paymentMode: 'manual' as 'manual' | 'both',
    strictMode: false,
    gracePeriodDays: 7,
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
    variant?: 'default' | 'destructive' | 'warning';
    isLoading?: boolean;
  }>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: () => {},
  });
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
  const [viewingInvoice, setViewingInvoice] = useState<{ invoice: Invoice, library: Library } | null>(null);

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

  // New Pagination States for Scalability
  const [lastVisibleStudent, setLastVisibleStudent] = useState<any>(null);
  const [lastVisibleLog, setLastVisibleLog] = useState<any>(null);
  const [lastVisiblePayment, setLastVisiblePayment] = useState<any>(null);
  const [lastVisibleAttendance, setLastVisibleAttendance] = useState<any>(null);
  const [hasMoreStudents, setHasMoreStudents] = useState(true);
  const [hasMoreLogs, setHasMoreLogs] = useState(true);
  const [hasMorePayments, setHasMorePayments] = useState(true);
  const [hasMoreAttendance, setHasMoreAttendance] = useState(true);
  const [lastVisibleLibrary, setLastVisibleLibrary] = useState<any>(null);
  const [hasMoreLibraries, setHasMoreLibraries] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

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

  const handleSavePlatformConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const upiId = (form.elements.namedItem('upiId') as HTMLInputElement)?.value;
    const name = (form.elements.namedItem('name') as HTMLInputElement)?.value;
    const razorpayKeyId = (form.elements.namedItem('razorpayKeyId') as HTMLInputElement)?.value;
    const razorpayKeySecret = (form.elements.namedItem('razorpayKeySecret') as HTMLInputElement)?.value;

    if (!upiId || !name) {
      toast.error('Please fill both UPI ID and Name');
      return;
    }
    setIsSavingConfig(true);
    try {
      const data = { upiId, name, razorpayKeyId: razorpayKeyId || '', razorpayKeySecret: razorpayKeySecret || '' };
      await setDoc(doc(db, 'platform_config', 'payment'), data, { merge: true });
      await setDoc(doc(db, 'platform_config', 'main'), data, { merge: true });
      const publicData = { upiId, name, razorpayKeyId: razorpayKeyId || '' };
      await setDoc(doc(db, 'public_settings', 'payment'), publicData, { merge: true });
      await setDoc(doc(db, 'public_settings', 'main'), publicData, { merge: true });
      setPlatformConfig(data);
      toast.success('Platform payment & Razorpay configuration saved successfully');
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
    setConfirmationModal({
      isOpen: true,
      title: 'Clear All System Logs',
      description: 'Are you sure you want to clear all system logs? This action cannot be undone.',
      confirmText: 'Clear All Logs',
      variant: 'destructive',
      onConfirm: async () => {
        setConfirmationModal(prev => ({ ...prev, isLoading: true }));
        try {
          const q = query(collection(db, 'system_logs'));
          const snap = await getDocs(q);
          const deletePromises = snap.docs.map(d => deleteDoc(doc(db, 'system_logs', d.id)));
          await Promise.all(deletePromises);
          toast.success('All logs cleared');
        } catch (err) {
          toast.error('Failed to clear logs');
        } finally {
          setConfirmationModal(prev => ({ ...prev, isOpen: false, isLoading: false }));
        }
      }
    });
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

  const [isExporting, setIsExporting] = useState(false);

  const handleExportLibraryData = async (libId: string) => {
    const lib = libraries.find(l => l.id === libId);
    if (!lib) {
      toast.error("Library not found");
      return;
    }

    setIsExporting(true);
    toast.info(`Preparing data export for ${lib.name}...`);

    try {
      const zip = new JSZip();
      const collectionsToExport = [
        'students', 
        'users', // Staff
        'seats', 
        'student_payments', 
        'invoices', 
        'attendance_logs', 
        'expenses', 
        'bills', 
        'inquiries', 
        'notifications', 
        'audit_logs'
      ];

      for (const colName of collectionsToExport) {
        const q = query(collection(db, colName), where('libraryId', '==', libId));
        const snap = await getDocs(q);
        const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        
        // Add to ZIP as JSON
        zip.file(`${colName}.json`, JSON.stringify(data, null, 2));
      }

      // Add library profile
      zip.file('library_profile.json', JSON.stringify(lib, null, 2));

      // Generate ZIP
      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(content, `LibStack_Export_${lib.name.replace(/\s+/g, '_')}_${format(new Date(), 'yyyyMMdd')}.zip`);

      // Audit Log for Export
      await logAudit('EXPORT_LIBRARY_DATA', { libraryId: libId, libraryName: lib.name }, 'library', libId);

      toast.success(`Export completed for ${lib.name}`);
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("Failed to export library data");
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    const runSystemMaintenance = async () => {
      if (user.role !== 'super-admin') return;
      
      try {
        const today = new Date();
        const librariesSnap = await getDocs(collection(db, "libraries"));
        let updatesCount = 0;

        for (const libDoc of librariesSnap.docs) {
          const lib = { id: libDoc.id, ...libDoc.data() } as any;
          
          const invoicesSnap = await getDocs(
            query(collection(db, "invoices"), where("libraryId", "==", lib.id), where("status", "not-in", ["paid", "cancelled"]))
          );
          
          const unpaidInvoices = invoicesSnap.docs.map(d => d.data());
          let newSubStatus = "active";

          if (unpaidInvoices.length > 0) {
            let hasSuspensionLevel = false;
            let hasGraceLevel = false;
            let hasDueLevel = false;

            for (const inv of unpaidInvoices) {
              const dueDate = inv.dueDate?.toDate ? inv.dueDate.toDate() : new Date(inv.dueDate);
              if (dueDate) {
                const gracePeriodEnd = new Date(dueDate);
                gracePeriodEnd.setDate(gracePeriodEnd.getDate() + 7);

                if (today > gracePeriodEnd) hasSuspensionLevel = true;
                else if (today > dueDate) hasGraceLevel = true;
                else hasDueLevel = true;
              }
            }

            if (hasSuspensionLevel) newSubStatus = "suspended";
            else if (hasGraceLevel) newSubStatus = "grace_period";
            else if (hasDueLevel) newSubStatus = "payment_due";
          }

          if (newSubStatus !== lib.subscriptionStatus && lib.subscriptionStatus !== "closed") {
            await updateDoc(doc(db, "libraries", lib.id), {
              subscriptionStatus: newSubStatus,
              accountStatus: newSubStatus === "suspended" ? "suspended" : (lib.accountStatus === "suspended" ? "active" : (lib.accountStatus || "active")),
              updatedAt: serverTimestamp()
            });

            if (newSubStatus === "suspended") {
            await logAudit(
              "AUTO_SUSPENSION", 
              { libraryId: lib.id, reason: "Payment overdue beyond grace period" },
              'library',
              lib.id
            );
            }
            updatesCount++;
          }
          
          // Check student expiry
          const studentsSnap = await getDocs(
            query(collection(db, "students"), where("libraryId", "==", lib.id), where("status", "in", ["active", "pending"]))
          );
          
          for (const studentDoc of studentsSnap.docs) {
            const student = studentDoc.data();
            if (student.expiryDate) {
              const expDate = student.expiryDate.toDate ? student.expiryDate.toDate() : new Date(student.expiryDate);
              if (today > expDate && student.status !== 'expired') {
                await updateDoc(doc(db, "students", studentDoc.id), {
                  status: 'expired',
                  updatedAt: serverTimestamp()
                });
                updatesCount++;
              }
            }
          }
        }
        
        if (updatesCount > 0) {
          console.log(`System maintenance: ${updatesCount} updates performed.`);
        }
      } catch (err) {
        console.error("Maintenance task error:", err);
      }
    };

    if (user.role === 'super-admin') {
      const timer = setTimeout(runSystemMaintenance, 5000); 
      return () => clearTimeout(timer);
    }
  }, [user.role]);

  const [stats, setStats] = useState({
    totalStudents: 0,
    activeLibraries: 0,
    totalRevenue: 0,
    pendingRevenue: 0,
    totalInquiries: 0,
    pendingUsers: 0
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const fetchCount = async (collName: string, q?: any) => {
          try {
            const snap = await getCountFromServer(q || collection(db, collName));
            return snap.data().count;
          } catch (e: any) {
            console.warn(`Server count failed for ${collName}, falling back to getDocs:`, e);
            try {
              const snap = await getDocs(q || collection(db, collName));
              return snap.size;
            } catch (fallbackErr: any) {
              console.error(`Fallback count failed for ${collName}:`, fallbackErr);
              return 0;
            }
          }
        };

        const fetchSum = async (collName: string, q: any, field: string) => {
          try {
            const snap = await getAggregateFromServer(q, { total: sum(field) });
            return snap.data().total || 0;
          } catch (e: any) {
            console.warn(`Server sum failed for ${field} in ${collName}, falling back to getDocs:`, e);
            try {
              const snap = await getDocs(q);
              return snap.docs.reduce((acc, doc) => acc + (Number((doc.data() as any)[field]) || 0), 0);
            } catch (fallbackErr: any) {
              console.error(`Fallback sum failed for ${field} in ${collName}:`, fallbackErr);
              return 0;
            }
          }
        };

        const [
          studentsCount,
          activeLibsCount,
          paidRev,
          pendingRev,
          inquiriesCount,
          pendingUsersCount
        ] = await Promise.all([
          fetchCount('students'),
          fetchCount('libraries', query(collection(db, 'libraries'), where('isActive', '==', true))),
          fetchSum('invoices', query(collection(db, 'invoices'), where('status', '==', 'paid')), 'finalAmount'),
          fetchSum('invoices', query(collection(db, 'invoices'), where('status', 'in', ['pending', 'overdue', 'verifying'])), 'finalAmount'),
          fetchCount('inquiries'),
          fetchCount('users', query(collection(db, 'users'), where('approvalStatus', '==', 'pending')))
        ]);

        setStats({
          totalStudents: studentsCount,
          activeLibraries: activeLibsCount,
          totalRevenue: paidRev,
          pendingRevenue: pendingRev,
          totalInquiries: inquiriesCount,
          pendingUsers: pendingUsersCount
        });
      } catch (err) {
        console.error("General error in fetchStats:", err);
      }
    };

    fetchStats();
    // Run cleanup duplicates on mount
    fetch('/api/admin/cleanup-duplicates', { method: 'POST' }).catch(() => {});

    // Refresh stats every 5 minutes in background
    const interval = setInterval(fetchStats, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Platform Config subscription
    const unsubConfig = onSnapshot(doc(db, 'platform_config', 'main'), (docSnap) => {
      if (docSnap.exists()) {
        setPlatformConfig(docSnap.data() as { upiId: string, name: string });
      }
    }, (err) => console.error("Config listener error:", err));

    const qLibraries = query(collection(db, 'libraries'), orderBy('createdAt', 'desc'));
    const unsubLibraries = onSnapshot(qLibraries, (snapshot) => {
      setLibraries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Library)));
    }, (err) => console.error("Libraries listener error:", err));

    const qInvoices = query(collection(db, 'invoices'), orderBy('createdAt', 'desc'), limit(50));
    const unsubInvoices = onSnapshot(qInvoices, (snapshot) => {
      setInvoices(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Invoice)));
    }, (err) => console.error("Invoices listener error:", err));

    const unsubDiscountReqs = onSnapshot(query(collection(db, 'discount_requests'), orderBy('requestAt', 'desc'), limit(20)), (snapshot) => {
      setDiscountRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DiscountRequest)));
    }, (err) => console.error("Discount requests listener error:", err));

    const qPendingUsers = query(collection(db, 'users'), where('approvalStatus', '==', 'pending'));
    const unsubPendingUsers = onSnapshot(qPendingUsers, (snapshot) => {
      const usersList = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      setPendingUsers(usersList);
    }, (err) => {
      console.error("Pending users listener error:", err);
      const qAll = query(collection(db, 'users'));
      getDocs(qAll).then(snap => {
        const filtered = snap.docs
          .map(d => ({ uid: d.id, ...d.data() } as UserProfile))
          .filter(u => u.approvalStatus === 'pending');
        setPendingUsers(filtered);
      }).catch(e => console.error("Fallback error:", e));
    });

    return () => {
      unsubConfig();
      unsubLibraries();
      unsubInvoices();
      unsubDiscountReqs();
      unsubPendingUsers();
    };
  }, []);

  // Paginated View Loaders
  useEffect(() => {
    if (activeView === 'students' && students.length === 0) {
      fetchMoreStudents(true);
    }
    if (activeView === 'attendance' && attendance.length === 0) {
      fetchMoreAttendance(true);
    }
    if (activeView === 'payments' && payments.length === 0) {
      fetchMorePayments(true);
    }
    if (activeView === 'logs' && systemLogs.length === 0) {
      fetchMoreLogs(true);
    }
    if (activeView === 'libraries' && libraries.length === 0) {
      fetchMoreLibraries(true);
    }
  }, [activeView]);

  const fetchMoreLibraries = async (isFirst = false) => {
    if (isFetchingMore || (!hasMoreLibraries && !isFirst)) return;
    setIsFetchingMore(true);
    try {
      let q = query(collection(db, 'libraries'), orderBy('createdAt', 'desc'), limit(50));
      if (!isFirst && lastVisibleLibrary) {
        q = query(collection(db, 'libraries'), orderBy('createdAt', 'desc'), startAfter(lastVisibleLibrary), limit(50));
      }
      const snap = await getDocs(q);
      const newItems = snap.docs.map(d => ({ id: d.id, ...d.data() } as Library));
      setLibraries(prev => isFirst ? newItems : [...prev, ...newItems.filter(n => !prev.some(p => p.id === n.id))]);
      setLastVisibleLibrary(snap.docs[snap.docs.length - 1]);
      setHasMoreLibraries(snap.docs.length === 50);
    } catch (err) {
      console.error("Error fetching libraries:", err);
    } finally {
      setIsFetchingMore(false);
    }
  };

  const fetchMoreStudents = async (isFirst = false) => {
    if (isFetchingMore || (!hasMoreStudents && !isFirst)) return;
    setIsFetchingMore(true);
    try {
      let q = query(collection(db, 'students'), orderBy('name'), limit(studentsPageSize));
      if (!isFirst && lastVisibleStudent) {
        q = query(collection(db, 'students'), orderBy('name'), startAfter(lastVisibleStudent), limit(studentsPageSize));
      }
      const snap = await getDocs(q);
      const newItems = snap.docs.map(d => ({ id: d.id, ...d.data() } as Student));
      setStudents(prev => isFirst ? newItems : [...prev, ...newItems.filter(n => !prev.some(p => p.id === n.id))]);
      setLastVisibleStudent(snap.docs[snap.docs.length - 1]);
      setHasMoreStudents(snap.docs.length === studentsPageSize);
    } catch (err) {
      console.error("Error fetching students:", err);
      toast.error("Failed to load students");
    } finally {
      setIsFetchingMore(false);
    }
  };

  const fetchMoreLogs = async (isFirst = false) => {
    if (isFetchingMore || (!hasMoreLogs && !isFirst)) return;
    setIsFetchingMore(true);
    try {
      let q = query(collection(db, 'system_logs'), orderBy('timestamp', 'desc'), limit(logsPageSize));
      if (!isFirst && lastVisibleLog) {
        q = query(collection(db, 'system_logs'), orderBy('timestamp', 'desc'), startAfter(lastVisibleLog), limit(logsPageSize));
      }
      const snap = await getDocs(q);
      const newItems = snap.docs.map(d => ({ id: d.id, ...d.data() } as SystemLog));
      setSystemLogs(prev => isFirst ? newItems : [...prev, ...newItems.filter(n => !prev.some(p => p.id === n.id))]);
      setLastVisibleLog(snap.docs[snap.docs.length - 1]);
      setHasMoreLogs(snap.docs.length === logsPageSize);
    } catch (err) {
      console.error("Error fetching logs:", err);
      toast.error("Failed to load logs");
    } finally {
      setIsFetchingMore(false);
    }
  };

  const fetchMorePayments = async (isFirst = false) => {
    if (isFetchingMore || (!hasMorePayments && !isFirst)) return;
    setIsFetchingMore(true);
    try {
      let q = query(collection(db, 'bills'), orderBy('createdAt', 'desc'), limit(paymentsPageSize));
      if (!isFirst && lastVisiblePayment) {
        q = query(collection(db, 'bills'), orderBy('createdAt', 'desc'), startAfter(lastVisiblePayment), limit(paymentsPageSize));
      }
      const snap = await getDocs(q);
      const newItems = snap.docs.map(d => ({ id: d.id, ...d.data() } as Bill));
      setPayments(prev => isFirst ? newItems : [...prev, ...newItems.filter(n => !prev.some(p => p.id === n.id))]);
      setLastVisiblePayment(snap.docs[snap.docs.length - 1]);
      setHasMorePayments(snap.docs.length === paymentsPageSize);
    } catch (err) {
      console.error("Error fetching payments:", err);
    } finally {
      setIsFetchingMore(false);
    }
  };

  const fetchMoreAttendance = async (isFirst = false) => {
    if (isFetchingMore || (!hasMoreAttendance && !isFirst)) return;
    setIsFetchingMore(true);
    try {
      let q = query(collection(db, 'attendance_logs'), orderBy('loginTime', 'desc'), limit(attendancePageSize));
      if (!isFirst && lastVisibleAttendance) {
        q = query(collection(db, 'attendance_logs'), orderBy('loginTime', 'desc'), startAfter(lastVisibleAttendance), limit(attendancePageSize));
      }
      const snap = await getDocs(q);
      const newItems = snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceLog));
      setAttendance(prev => isFirst ? newItems : [...prev, ...newItems.filter(n => !prev.some(p => p.id === n.id))]);
      setLastVisibleAttendance(snap.docs[snap.docs.length - 1]);
      setHasMoreAttendance(snap.docs.length === attendancePageSize);
    } catch (err) {
      console.error("Error fetching attendance:", err);
    } finally {
      setIsFetchingMore(false);
    }
  };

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

  const validateLibForm = (data: any, stepCheck?: number) => {
    const errors: Record<string, string> = {};
    
    // Step 1 or full validation
    if (!stepCheck || stepCheck === 1) {
      if (!data.name?.trim()) errors.name = 'Library name is required';
      if (!data.ownerName?.trim()) errors.ownerName = 'Owner name is required';
      
      if (!data.ownerEmail?.trim()) {
        errors.ownerEmail = 'Owner email is required';
      } else if (!validateEmail(data.ownerEmail.trim())) {
        errors.ownerEmail = 'Enter a valid email address';
      }
      
      if (!data.ownerPhone?.trim()) {
        errors.ownerPhone = 'Owner phone is required';
      } else if (!validatePhone(data.ownerPhone.trim())) {
        errors.ownerPhone = 'Enter a valid 10-digit phone number';
      }
      
      if (data.gstNumber && data.gstNumber.trim() && !validateGST(data.gstNumber.trim().toUpperCase())) {
        errors.gstNumber = 'Invalid GST Number format. Must be a valid 15-character GSTIN (e.g., 22AAAAA0000A1Z5)';
      }
    }
    
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      const errorMsgs = Object.values(errors).join(' • ');
      toast.error(`Please fix form errors: ${errorMsgs}`);
      return false;
    }
    return true;
  };

  const handleEditLibrary = (lib: Library) => {
    setEditStep(1);
    setFormErrors({});
    const existingPlanId = lib.subscriptionPlanId || lib.subscriptionPlan?.id || 'standard';
    const matchedPlan = DEFAULT_SUBSCRIPTION_PLANS.find(p => p.id === existingPlanId) || DEFAULT_SUBSCRIPTION_PLANS[1];
    
    const isCustom = existingPlanId === 'custom';
    const seatLimit = isCustom ? (lib.totalSeats || 150) : matchedPlan.seatLimit;
    const price = isCustom ? (lib.subscriptionPlan?.price || 1200) : matchedPlan.price;
    
    if (isCustom) {
      setEditingCustomSeats(seatLimit);
      setEditingCustomPrice(price);
    }

    setEditingLib({
      ...lib,
      subscriptionPlanId: matchedPlan.id,
      subscriptionPlanName: matchedPlan.name,
      subscriptionPlan: {
        ...matchedPlan,
        seatLimit,
        price,
      },
      totalSeats: seatLimit,
      discountType: lib.discountType || 'flat',
      discountValue: lib.discountValue || 0,
      strictMode: lib.strictMode || false,
      gracePeriodDays: lib.gracePeriodDays || 7,
    });
  };

  const handleAddLibrary = async () => {
    if (!validateLibForm(newLib)) return;
    setIsLoading(true);
    try {
      // Phone Uniqueness Check
      if (newLib.ownerPhone) {
        const qPhone = query(collection(db, 'users'), where('phone', '==', newLib.ownerPhone.trim()));
        const snapPhone = await getDocs(qPhone);
        if (!snapPhone.empty) {
          toast.error('This mobile number is already associated with another account.');
          logAudit('admin_creation_failed_duplicate_phone', { phone: newLib.ownerPhone });
          setIsLoading(false);
          return;
        }
      }

      // Manual addition - we don't have an ownerUid yet unless we find it by ownerEmail
      let targetOwnerUid = null;
      if (newLib.ownerEmail) {
        const userQ = query(collection(db, 'users'), where('email', '==', newLib.ownerEmail));
        const userSnap = await getDocs(userQ);
        if (!userSnap.empty) {
          targetOwnerUid = userSnap.docs[0].id;
        }
      }

      const baseName = newLib.name;
      const slug = baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const code = (baseName.replace(/[^a-zA-Z]/g, '').substring(0, 3).toUpperCase() || 'LIB') + Math.floor(100 + Math.random() * 900);

      const seatLimit = newLibPlan.id === 'custom' ? newLibCustomSeats : newLibPlan.seatLimit;
      const basePrice = newLibPlan.id === 'custom' ? newLibCustomPrice : newLibPlan.price;

      const activePlan = {
        ...newLibPlan,
        seatLimit,
        price: basePrice,
      };

      const libRef = await addDoc(collection(db, 'libraries'), {
        name: newLib.name,
        address: newLib.address || '',
        ownerName: newLib.ownerName,
        ownerPhone: newLib.ownerPhone,
        ownerEmail: newLib.ownerEmail,
        gstNumber: newLib.gstNumber || '',
        discountType: newLib.discountType,
        discountValue: Number(newLib.discountValue || 0),
        paymentMode: newLib.paymentMode || 'manual',
        strictMode: newLib.strictMode || false,
        gracePeriodDays: newLib.gracePeriodDays || 7,
        slug,
        code,
        subscriptionPlanId: activePlan.id,
        subscriptionPlanName: activePlan.name,
        subscriptionPlan: activePlan,
        totalSeats: seatLimit,
        perStudentMonthlyCharge: Math.round(basePrice / (seatLimit || 1)) || 10,
        billingMode: 'paid',
        isActive: true,
        ownerUid: targetOwnerUid,
        createdAt: serverTimestamp(),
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
        ownerName: '', 
        ownerPhone: '', 
        ownerEmail: '',
        gstNumber: '',
        discountType: 'flat',
        discountValue: '',
        paymentMode: 'manual',
        strictMode: false,
        gracePeriodDays: 7,
      });
      setNewLibPlan(DEFAULT_SUBSCRIPTION_PLANS[1]);
      setFormErrors({});
      toast.success(`Library onboarded successfully on ${activePlan.name} (${seatLimit} seats)!`);
    } catch (error) {
      console.error(error);
      toast.error('Failed to add library');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveAdmin = async (uid: string, targetUser: UserProfile) => {
    setProcessingAdminUid(uid);
    try {
      // Clean up any secondary duplicate accounts or phone clashes via consolidation API
      try {
        await fetch('/api/admin/consolidate-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            primaryUid: uid,
            phone: targetUser.phone,
            email: targetUser.email
          })
        });
      } catch (consolidationErr) {
        console.warn("Consolidation before approval error:", consolidationErr);
      }

      // 1. Clear existing memberships to enforce SINGLE LIBRARY rule for staff/admin
      const membershipsQ = query(collection(db, 'memberships'), where('userId', '==', uid));
      const membershipsSnap = await getDocs(membershipsQ);
      const batch = writeBatch(db);
      membershipsSnap.docs.forEach(mDoc => {
        batch.delete(mDoc.ref);
      });

      // 2. Approve User
      const userRef = doc(db, 'users', uid);
      batch.update(userRef, { 
        approvalStatus: 'approved',
        verificationStatus: 'approved',
        accountStatus: 'active'
      });

      // Also clean up or mark admin_requests as approved
      const qAdminReq = query(collection(db, 'admin_requests'), where('uid', '==', uid));
      const snapAdminReq = await getDocs(qAdminReq);
      for (const reqDoc of snapAdminReq.docs) {
        await deleteDoc(doc(db, 'admin_requests', reqDoc.id));
      }
      
      const baseName = targetUser.registrationDetails?.libraryName || 'New Library';
      const slug = baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const code = (baseName.replace(/[^a-zA-Z]/g, '').substring(0, 3).toUpperCase() || 'LIB') + Math.floor(100 + Math.random() * 900);

      // 2. Automatically Create Library with dynamic trial details from registration payload
      const regDetails = targetUser.registrationDetails || {};
      const pricing = regDetails.calculatedPricing || {
        monthlyPrice: 899,
        months: 1,
        subtotal: 899,
        discountAmount: 0,
        taxableAmount: 899,
        gstAmount: 161,
        finalAmount: 1060
      };

      const trialDays = billingSettings?.trialPeriodDays ?? 7;
      const trialEndDate = new Date();
      trialEndDate.setDate(trialEndDate.getDate() + trialDays);

      const libData = {
        name: baseName,
        slug,
        code,
        address: '',
        totalSeats: regDetails.totalSeats || 50,
        ownerName: targetUser.name || 'Admin',
        ownerEmail: targetUser.email,
        ownerPhone: regDetails.phone || '',
        gstNumber: regDetails.gstNumber || '',
        isActive: true,
        verificationStatus: 'approved',
        accountStatus: 'active',
        subscriptionStatus: 'trial', // Initial Trial Status (7-day trial period)
        billingMode: 'trial',
        subscriptionPlanId: regDetails.subscriptionPlanId || 'standard',
        subscriptionPlanName: regDetails.subscriptionPlanName || 'Standard',
        billingDurationId: regDetails.billingDurationId || 'monthly',
        billingDurationMonths: regDetails.billingDurationMonths || 1,
        billingDurationName: regDetails.billingDurationName || 'Monthly',
        discountAppliedPercent: regDetails.discountAppliedPercent || 0,
        gstPercentage: regDetails.gstPercentage || 18,
        trialEndDate: trialEndDate.toISOString(),
        perStudentMonthlyCharge: 10,
        nextBillingDate: endOfMonth(new Date()),
        ownerUid: uid,
        createdAt: serverTimestamp(),
      };
      const libRef = doc(collection(db, 'libraries'));
      batch.set(libRef, {
        ...libData,
        id: libRef.id,
        ownerUid: uid
      });

      // 3. Link Library to User
      batch.update(userRef, { 
        libraryId: libRef.id,
        role: 'library-admin',
        memberships: {
          [libRef.id]: {
            role: 'library-admin',
            status: 'active',
            libraryName: libData.name
          }
        }
      });

      // 4. Create NEW Membership
      const memRef = doc(db, 'memberships', `${uid}_${libRef.id}`);
      batch.set(memRef, {
        userId: uid,
        libraryId: libRef.id,
        libraryName: libData.name,
        role: 'library-admin',
        status: 'active',
        joinedAt: serverTimestamp(),
        permissions: DEFAULT_ROLE_PERMISSIONS['library-admin']
      });

      await batch.commit();

      // Audit Logging
      await logAudit(
        'LIBRARY_APPROVED', 
        { 
          libraryId: libRef.id, 
          libraryName: libData.name, 
          adminUid: uid 
        }, 
        'library', 
        libRef.id
      );

      // 4. Immediately Generate the First Invoice for this library corresponding to the chosen plan, duration, discount, and taxes
      const invoiceData = {
        libraryId: libRef.id,
        libraryName: baseName,
        billingMonth: new Date().toLocaleString('default', { month: 'long', year: 'numeric' }),
        subscriptionPlanId: regDetails.subscriptionPlanId || 'standard',
        subscriptionPlanName: regDetails.subscriptionPlanName || 'Standard',
        planPrice: pricing.monthlyPrice,
        seatLimit: regDetails.totalSeats || 50,
        billingCycle: regDetails.billingDurationId || 'monthly',
        billingDurationName: regDetails.billingDurationName || 'Monthly',
        totalAmount: pricing.subtotal,
        discountAmount: pricing.discountAmount,
        discountAppliedPercent: regDetails.discountAppliedPercent || 0,
        gstPercentage: regDetails.gstPercentage || 18,
        gstAmount: pricing.gstAmount,
        finalAmount: pricing.finalAmount,
        status: "pending",
        invoiceNumber: `INV-${new Date().toLocaleString('default', { month: 'short', year: 'numeric' }).replace(/\s+/g, '-')}-${libRef.id.substring(0, 5).toUpperCase()}`,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        version: 1
      };
      
      const invoiceRef = await addDoc(collection(db, 'invoices'), invoiceData);

      // Create notifications for the user
      await addDoc(collection(db, 'notifications'), {
        user_uid: uid,
        title: 'Library Approved!',
        message: `Your library "${libData.name}" has been approved. You can now access your dashboard in Trial mode.`,
        type: 'system',
        read: false,
        created_at: serverTimestamp(),
        libraryId: libRef.id
      });

      await addDoc(collection(db, 'notifications'), {
        user_uid: uid,
        title: "First Subscription Invoice Generated",
        message: `Invoice #${invoiceData.invoiceNumber} of ₹${invoiceData.finalAmount} for ${invoiceData.subscriptionPlanName} is now pending. Please clear it to fully activate your subscription.`,
        type: "platform_billing",
        targetId: invoiceRef.id,
        read: false,
        created_at: serverTimestamp(),
        libraryId: libRef.id
      });

      // Audit Log
      await logAudit(
        'APPROVE_LIBRARY', 
        { libraryId: libRef.id, libraryName: libData.name, adminUid: uid }, 
        'library', 
        libRef.id
      );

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
      
      const collections = ["libraries", "students", "attendance_logs", "student_payments", "invoices", "inquiries", "bills", "audit_logs", "system_logs"];
            
      for (const col of collections) {
        const snap = await getDocs(collection(db, col));
        let batch = writeBatch(db);
        let count = 0;
        for (const docSnapshot of snap.docs) {
          batch.delete(docSnapshot.ref);
          count++;
          if (count === 500) {
            await batch.commit();
            batch = writeBatch(db);
            count = 0;
          }
        }
        if (count > 0) {
          await batch.commit();
        }
      }

      // Delete users except current super admin
      const usersSnap = await getDocs(collection(db, "users"));
      let userBatch = writeBatch(db);
      let count = 0;
      for (const docSnapshot of usersSnap.docs) {
        if (docSnapshot.id !== user.uid) {
          userBatch.delete(docSnapshot.ref);
          count++;
          if (count === 500) {
            await userBatch.commit();
            userBatch = writeBatch(db);
            count = 0;
          }
        }
      }
      if (count > 0) {
        await userBatch.commit();
      }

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
      const libRef = doc(db, 'libraries', libId);
      const libSnap = await getDoc(libRef);
      const oldLibData = libSnap.exists() ? libSnap.data() : null;

      const collections = ["students", "attendance_logs", "student_payments", "inquiries", "bills", "invoices", "users", "expenses", "discount_requests"];
      
      for (const col of collections) {
        const snap = await getDocs(query(collection(db, col), where("libraryId", "==", libId)));
        let batch = writeBatch(db);
        let count = 0;
        for (const docSnapshot of snap.docs) {
          batch.delete(docSnapshot.ref);
          count++;
          if (count === 500) {
            await batch.commit();
            batch = writeBatch(db);
            count = 0;
          }
        }
        if (count > 0) {
          await batch.commit();
        }
      }

      // Delete invitations which use senderLibraryId
      const inviteSnap = await getDocs(query(collection(db, "invitations"), where("senderLibraryId", "==", libId)));
      let inviteBatch = writeBatch(db);
      let inviteCount = 0;
      for (const docSnapshot of inviteSnap.docs) {
        inviteBatch.delete(docSnapshot.ref);
        inviteCount++;
        if (inviteCount === 500) {
          await inviteBatch.commit();
          inviteBatch = writeBatch(db);
          inviteCount = 0;
        }
      }
      if (inviteCount > 0) {
        await inviteBatch.commit();
      }
      
      await deleteDoc(doc(db, "libraries", libId));
      
      await logAudit(
        "DELETE_LIBRARY", 
        { libraryId: libId },
        'library',
        libId,
        oldLibData,
        null
      );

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
      return;
    }
    
    setIsLoading(true);

    try {
      // Phone Uniqueness Check
      if (editingLib.ownerPhone) {
        const qPhone = query(collection(db, 'users'), where('phone', '==', editingLib.ownerPhone.trim()));
        const snapPhone = await getDocs(qPhone);
        if (!snapPhone.empty) {
          const conflict = snapPhone.docs[0].data();
          if (conflict.uid !== editingLib.ownerUid) {
            toast.error('This mobile number is already associated with another account.');
            logAudit('admin_update_failed_duplicate_phone', { phone: editingLib.ownerPhone, uid: editingLib.ownerUid });
            setIsLoading(false);
            return;
          }
        }
      }

      const { id, ...data } = editingLib;
      // Ensure address is captured as string
      data.address = data.address || '';
      await updateDoc(doc(db, 'libraries', id), data);
      
      // Synchronize owner details (Library Admin) to 'users' collection
      if (editingLib.ownerUid) {
        const userRef = doc(db, 'users', editingLib.ownerUid);
        const userUpdates: any = {};
        
        if (editingLib.ownerName) userUpdates.name = editingLib.ownerName;
        if (editingLib.ownerEmail) userUpdates.email = editingLib.ownerEmail;
        if (editingLib.ownerPhone) userUpdates.phone = editingLib.ownerPhone;
        
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data() as UserProfile;
          const memberships = userData.memberships || {};
          if (memberships[id]) {
            memberships[id] = {
              ...memberships[id],
              libraryName: editingLib.name
            };
            userUpdates.memberships = memberships;
          }
          await updateDoc(userRef, userUpdates);
        }
      }
      
      // Sync pending invoice if billing mode is paid
      if (data.billingMode === 'paid') {
        await generateInvoice(editingLib, format(new Date(), 'MMMM yyyy'));
      }
      
      setEditingLib(null);
      setFormErrors({});
      toast.success('Library and Admin details updated successfully');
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
      const idToken = await auth.currentUser?.getIdToken();
      const response = await fetch('/api/admin/generate-invoice', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          libraryId: library.id, 
          targetMonth, 
          force: forceRegenerate 
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Invoice generation failed');
      }

      toast.success(`Invoice generated for ${targetMonth}`);
    } catch (error: any) {
      console.error(error);
      toast.error('Failed to generate invoice: ' + error.message);
    }
  };
  const downloadInvoicePDF = (invoice: Invoice, library: Library) => {
    try {
      downloadInvoicePDFUtil(invoice, library);
    } catch (err) {
      console.error(err);
      toast.error('Could not generate PDF');
    }
  };

  const handleDownloadDummyBill = () => {
    const dummyInvoice = {
      id: 'dummy-invoice-id',
      billingMonth: format(new Date(), 'MMMM yyyy'),
      activeStudentCount: 150,
      costPerStudent: 2,
      totalAmount: 300, // 150 students * Rs 2
      discountAmount: 50,
      finalAmount: 250,
      status: 'paid',
      invoiceNumber: 'DUMMY-IN',
      createdAt: new Date(),
      dueDate: new Date(),
    };
    
    const dummyLibrary = {
      id: 'dummy-library-id',
      name: 'Sample Royal Library',
      ownerName: 'Jane Doe',
      ownerEmail: 'jane@samplelibrary.com',
      ownerPhone: '+919876543210',
      address: '123 Elite Knowledge Street, Jaipur, Rajasthan',
      accountStatus: 'active',
      billingMode: 'paid',
      gstNumber: 'N/A'
    };
    
    downloadInvoicePDF(dummyInvoice as any, dummyLibrary as any);
  };

  const filteredLibraries = libraries.filter(l => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    const nameMatch = l.name && l.name.toLowerCase().includes(q);
    const addressMatch = l.address && l.address.toLowerCase().includes(q);
    const ownerNameMatch = l.ownerName && l.ownerName.toLowerCase().includes(q);
    const ownerEmailMatch = l.ownerEmail && l.ownerEmail.toLowerCase().includes(q);
    const ownerPhoneMatch = l.ownerPhone && l.ownerPhone.includes(q);
    return !!(nameMatch || addressMatch || ownerNameMatch || ownerEmailMatch || ownerPhoneMatch);
  });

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
      const invRef = doc(db, 'invoices', invoiceToUpdate.id);
      const invSnap = await getDoc(invRef);
      const oldInvoiceData = invSnap.exists() ? invSnap.data() : null;

      const invoiceUpdates = { 
        status: 'paid',
        paidAt: serverTimestamp()
      };

      await updateDoc(invRef, invoiceUpdates);

      // Audit Log for invoice update
      await logAudit(
        'VERIFY_PLATFORM_INVOICE', 
        { invoiceId: invoiceToUpdate.id }, 
        'invoice', 
        invoiceToUpdate.id, 
        oldInvoiceData, 
        invoiceUpdates
      );

      // Send verification success notification to library admin/staff
      try {
        const invData = oldInvoiceData; // Use captured data
        if (invData) {
          const libraryId = invData.libraryId;
          
          const libRef = doc(db, 'libraries', libraryId);
          const libSnap = await getDoc(libRef);
          const oldLibData = libSnap.exists() ? libSnap.data() : null;

          // Transition the library subscription status to Active and billingMode to paid
          const libUpdates = {
            subscriptionStatus: 'active',
            billingMode: 'paid',
            lastPaidInvoiceId: invoiceToUpdate.id,
            lastPaymentDate: serverTimestamp()
          };

          await updateDoc(libRef, libUpdates);
          
          // Audit Log for library status update
          await logAudit(
            'ACTIVATE_LIBRARY_SUBSCRIPTION', 
            { libraryId }, 
            'library', 
            libraryId, 
            oldLibData, 
            libUpdates
          );

          const libData = oldLibData;
          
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
              message: 'Your Platform Fee payment has been verified successfully. Your library subscription is now Active.',
              type: 'platform_billing',
              targetId: invoiceToUpdate.id,
              read: false,
              created_at: serverTimestamp(),
              createdAt: serverTimestamp(),
              libraryId: libraryId
            })
          );
          await Promise.all(notifPromises);
        }
      } catch (notifErr) {
        console.error('Failed to send verification notifications:', notifErr);
      }

      toast.success('Invoice marked as paid and library subscription activated!');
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

      const invoiceRef = doc(db, 'invoices', inv.id);
      const invUpdates = {
        discountAmount: discAmt,
        gstAmount: gst,
        finalAmount: final,
        version: (inv.version || 1) + 1,
        updatedAt: serverTimestamp()
      };

      await updateDoc(invoiceRef, invUpdates);

      await logAudit('UPDATE_INVOICE_DISCOUNT', { invoiceId: inv.id, discount: discAmt }, 'invoice', inv.id, inv, invUpdates);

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
            created_at: serverTimestamp(),
            libraryId: inv.libraryId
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
              created_at: serverTimestamp(),
              libraryId: inv.libraryId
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
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-normal mb-1">Current Subscription</p>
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
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-normal mb-1">Outstanding</p>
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
                <div className="space-y-3 bg-slate-50 p-4 rounded-1xl border border-slate-100">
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
                <div className="space-y-3 bg-slate-50 p-4 rounded-1xl border border-slate-100">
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
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="h-8 rounded-xl font-bold gap-2 border-dashed border-primary text-primary hover:bg-primary/5" onClick={handleDownloadDummyBill}>
                    <FileText size={14} /> Dummy Bill Sample
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 rounded-xl font-bold gap-2" onClick={() => generateInvoice(lib, format(new Date(), 'MMMM yyyy'), true)}>
                    <RefreshCcw size={14} /> Force Gen
                  </Button>
                </div>
              </div>
              
              <div className="border border-slate-100 rounded-1xl overflow-hidden shadow-sm">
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
                               <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={() => setViewingInvoice({ invoice: inv, library: lib })}>
                                 <EyeIcon size={12} />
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

  const FullScreenLoader = () => (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-white/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-12 w-12 text-primary animate-spin" />
        <p className="text-sm font-bold text-slate-600 animate-pulse uppercase tracking-normal">Loading Settings...</p>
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

  const handleSavePlan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingPlanItem) return;
    if (!editingPlanItem.name || !editingPlanItem.name.trim()) {
      toast.error("Plan Name is required");
      return;
    }
    setSavingPlan(true);
    try {
      await saveSubscriptionPlan(editingPlanItem);
      toast.success("Subscription Plan saved successfully!");
      setIsPlanModalOpen(false);
      setEditingPlanItem(null);
      await loadDynamicSubscriptionData();
    } catch (err: any) {
      toast.error("Failed to save plan: " + err.message);
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = (planId: string) => {
    const planToDelete = plans.find(p => p.id === planId);
    setConfirmationModal({
      isOpen: true,
      title: 'Delete Subscription Plan',
      description: `Are you sure you want to delete the subscription plan "${planToDelete?.name || planId}"? Existing libraries on this plan will retain their current status.`,
      confirmText: 'Delete Plan',
      cancelText: 'Cancel',
      variant: 'destructive',
      onConfirm: async () => {
        setConfirmationModal(prev => ({ ...prev, isLoading: true }));
        try {
          await deleteSubscriptionPlan(planId);
          toast.success("Subscription Plan deleted successfully!");
          await loadDynamicSubscriptionData();
        } catch (err: any) {
          toast.error("Failed to delete plan: " + err.message);
        } finally {
          setConfirmationModal(prev => ({ ...prev, isOpen: false, isLoading: false }));
        }
      }
    });
  };

  const handleSaveDuration = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingDurationItem) return;
    if (!editingDurationItem.name || !editingDurationItem.name.trim()) {
      toast.error("Duration Name is required");
      return;
    }
    if (typeof editingDurationItem.months !== 'number' || editingDurationItem.months < 1) {
      toast.error("Months must be at least 1");
      return;
    }
    setSavingDuration(true);
    try {
      await saveBillingDuration(editingDurationItem);
      toast.success("Billing Duration saved successfully!");
      setIsDurationModalOpen(false);
      setEditingDurationItem(null);
      await loadDynamicSubscriptionData();
    } catch (err: any) {
      toast.error("Failed to save duration: " + err.message);
    } finally {
      setSavingDuration(false);
    }
  };

  const handleDeleteDuration = (durationId: string) => {
    const durToDelete = durations.find(d => d.id === durationId);
    setConfirmationModal({
      isOpen: true,
      title: 'Delete Billing Duration',
      description: `Are you sure you want to delete the billing duration "${durToDelete?.name || durationId}"?`,
      confirmText: 'Delete Duration',
      cancelText: 'Cancel',
      variant: 'destructive',
      onConfirm: async () => {
        setConfirmationModal(prev => ({ ...prev, isLoading: true }));
        try {
          await deleteBillingDuration(durationId);
          toast.success("Billing Duration deleted!");
          await loadDynamicSubscriptionData();
        } catch (err: any) {
          toast.error("Failed to delete duration: " + err.message);
        } finally {
          setConfirmationModal(prev => ({ ...prev, isOpen: false, isLoading: false }));
        }
      }
    });
  };

  const handleUpdateBillingSettings = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!billingSettings) return;
    setSavingSettings(true);
    try {
      await saveBillingSettings(billingSettings);
      toast.success("Billing settings updated successfully!");
      await loadDynamicSubscriptionData();
    } catch (err: any) {
      toast.error("Failed to save billing settings: " + err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const renderMainContent = () => {
    if (activeView === 'approvals') {
      const filteredPending = pendingUsers.filter(u => {
        const queryStr = search.toLowerCase().trim();
        if (!queryStr) return true;
        const libName = u.registrationDetails?.libraryName || '';
        const phone = u.registrationDetails?.phone || '';
        const email = u.email || '';
        const name = u.name || '';
        return (
          email.toLowerCase().includes(queryStr) ||
          libName.toLowerCase().includes(queryStr) ||
          phone.toLowerCase().includes(queryStr) ||
          name.toLowerCase().includes(queryStr)
        );
      });

      return (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-1xl border border-slate-100 shadow-sm">
            <div>
              <h2 className="text-2xl font-black tracking-tight text-slate-900 flex items-center gap-2">
                <Clock className="h-6 w-6 text-amber-500" /> New Registrations & Admin Approvals
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Review, accept, or reject new library registration requests submitted by library owners.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-bold px-3 py-1.5 text-xs rounded-full">
                {pendingUsers.length} Pending Approval{pendingUsers.length === 1 ? '' : 's'}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                placeholder="Search by library name, owner, email, or phone..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-11 rounded-xl border-slate-200 focus:border-primary focus:ring-primary/20 bg-white"
              />
            </div>
          </div>

          {filteredPending.length === 0 ? (
            <Card className="border-none shadow-md bg-white p-12 text-center rounded-1xl">
              <div className="max-w-md mx-auto space-y-3">
                <div className="h-16 w-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">No Pending Registration Requests</h3>
                <p className="text-sm text-slate-500">
                  {search ? 'No pending registration request matches your search query.' : 'All new library admin registration requests have been reviewed and accepted or processed.'}
                </p>
                {search && (
                  <Button variant="outline" size="sm" onClick={() => setSearch('')} className="rounded-xl font-semibold cursor-pointer">
                    Clear Search
                  </Button>
                )}
              </div>
            </Card>
          ) : (
            <Card className="border-none shadow-xl bg-white overflow-hidden rounded-1xl">
              <CardHeader className="bg-slate-50/50 border-b border-slate-100 px-6 py-4">
                <CardTitle className="text-base font-bold text-slate-900 flex items-center justify-between">
                  <span>Pending Requests ({filteredPending.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-slate-50/80">
                      <TableRow>
                        <TableHead className="font-bold">Library & Owner</TableHead>
                        <TableHead className="font-bold">Contact Details</TableHead>
                        <TableHead className="font-bold">GST Number</TableHead>
                        <TableHead className="font-bold">Requested Date</TableHead>
                        <TableHead className="font-bold text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPending.map(u => (
                        <TableRow key={u.uid} className="hover:bg-amber-50/30 transition-colors">
                          <TableCell>
                            <div className="font-bold text-slate-900 text-base">{u.registrationDetails?.libraryName || 'New Library'}</div>
                            <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <User className="h-3 w-3 text-slate-400" /> Owner: <span className="font-medium text-slate-700">{u.name || 'Admin'}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-semibold text-slate-800 text-sm">{u.email}</div>
                            {u.registrationDetails?.phone && (
                              <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                <Phone className="h-3 w-3 text-slate-400" /> {u.registrationDetails.phone}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs font-mono text-slate-600">
                            {u.registrationDetails?.gstNumber || 'N/A'}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {u.registrationDetails?.createdAt
                              ? (typeof u.registrationDetails.createdAt === 'string'
                                ? new Date(u.registrationDetails.createdAt).toLocaleDateString()
                                : u.registrationDetails.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A')
                              : 'N/A'}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button 
                                size="sm" 
                                onClick={() => handleApproveAdmin(u.uid, u)} 
                                className="rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm gap-1 cursor-pointer"
                                disabled={processingAdminUid === u.uid}
                              >
                                {processingAdminUid === u.uid ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Approving...
                                  </>
                                ) : (
                                  <>
                                    <Check className="h-3.5 w-3.5" /> Accept & Create Library
                                  </>
                                )}
                              </Button>
                              <Button 
                                size="sm" 
                                variant="destructive" 
                                onClick={() => setAdminToReject(u.uid)} 
                                className="rounded-xl font-bold gap-1 cursor-pointer"
                                disabled={processingAdminUid === u.uid}
                              >
                                <X className="h-3.5 w-3.5" /> Reject
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Cards View */}
                <div className="lg:hidden p-4 space-y-4">
                  {filteredPending.map(u => (
                    <div key={u.uid} className="border border-slate-200 rounded-1xl p-4 bg-white shadow-sm space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-bold text-slate-900 text-base">{u.registrationDetails?.libraryName || 'New Library'}</h4>
                          <p className="text-xs text-slate-600 font-medium mt-0.5">Owner: {u.name || 'Admin'}</p>
                        </div>
                        <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-bold text-[10px]">
                          Pending
                        </Badge>
                      </div>

                      <div className="text-xs space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <div className="flex items-center justify-between text-slate-600">
                          <span>Email:</span> <span className="font-semibold text-slate-900">{u.email}</span>
                        </div>
                        {u.registrationDetails?.phone && (
                          <div className="flex items-center justify-between text-slate-600">
                            <span>Phone:</span> <span className="font-semibold text-slate-900">{u.registrationDetails.phone}</span>
                          </div>
                        )}
                        {u.registrationDetails?.gstNumber && (
                          <div className="flex items-center justify-between text-slate-600">
                            <span>GST No:</span> <span className="font-mono text-slate-900">{u.registrationDetails.gstNumber}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-slate-500 pt-1 border-t border-slate-200/60">
                          <span>Requested At:</span> 
                          <span>
                            {u.registrationDetails?.createdAt
                              ? (typeof u.registrationDetails.createdAt === 'string'
                                ? new Date(u.registrationDetails.createdAt).toLocaleDateString()
                                : u.registrationDetails.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A')
                              : 'N/A'}
                          </span>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-1">
                        <Button 
                          size="sm" 
                          onClick={() => handleApproveAdmin(u.uid, u)} 
                          className="flex-1 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 cursor-pointer"
                          disabled={processingAdminUid === u.uid}
                        >
                          {processingAdminUid === u.uid ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Check className="h-4 w-4" /> Accept
                            </>
                          )}
                        </Button>
                        <Button 
                          size="sm" 
                          variant="destructive" 
                          onClick={() => setAdminToReject(u.uid)} 
                          className="flex-1 rounded-xl font-bold gap-1 cursor-pointer"
                          disabled={processingAdminUid === u.uid}
                        >
                          <X className="h-4 w-4" /> Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      );
    }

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
                      <div key={req.id} className="bg-white p-4 rounded-1xl border border-amber-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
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
                <Select value={selectedLibId} onValueChange={(v: any) => setSelectedLibId(v)}>
                  <SelectTrigger className="w-[180px] rounded-xl">
                    <SelectValue placeholder="Select Library">
                      {selectedLibId === 'all' ? 'All Libraries' : (libraries.find(l => l.id === selectedLibId)?.name || 'Select Library')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Libraries</SelectItem>
                    {libraries.map(lib => (
                      <SelectItem key={lib.id} value={lib.id}>{lib.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={selectedMonth} onValueChange={(v: any) => setSelectedMonth(v)}>
                  <SelectTrigger className="w-[180px] rounded-xl">
                    <SelectValue placeholder="Select Month" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableMonths.map(month => (
                      <SelectItem key={month} value={month}>{month}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button 
                  variant="outline" 
                  className="gap-2 rounded-xl h-10 px-4 font-bold border-dashed border-primary text-primary hover:bg-primary/5 flex items-center"
                  onClick={handleDownloadDummyBill}
                >
                  <FileText size={16} /> Dummy Bill Sample
                </Button>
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
                    <TableHead>Library Admin</TableHead>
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
                        <TableCell>
                          <div className="font-bold text-slate-900">{lib?.ownerName || 'N/A'}</div>
                          <div className="text-xs text-slate-500">{lib?.ownerPhone || 'No Phone'}</div>
                        </TableCell>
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
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl" onClick={() => lib && setViewingInvoice({ invoice: inv, library: lib })} title="View Invoice">
                            <EyeIcon size={14} />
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
                  <div key={inv.id} className="p-4 border border-slate-100 rounded-xl space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-slate-900">{lib?.name || 'Unknown'}</p>
                        <p className="text-xs text-slate-600 font-medium">Admin: {lib?.ownerName || 'N/A'} ({lib?.ownerPhone || 'No Phone'})</p>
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
                        <Button variant="ghost" size="sm" className="h-8 rounded-xl px-3 text-[10px] font-bold" onClick={() => lib && setViewingInvoice({ invoice: inv, library: lib })}>
                          <EyeIcon size={12} className="mr-1" /> View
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
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
              <div className="relative w-full sm:w-[240px]">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input 
                  placeholder="Search libraries..." 
                  className="pl-9 h-10 rounded-xl" 
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setLibsPage(1);
                  }}
                />
              </div>
              <Dialog open={isGenModalOpen} onOpenChange={setIsGenModalOpen}>
                <DialogTrigger render={<Button className="gap-2 rounded-[15px] h-10 w-full sm:w-auto px-6 font-bold shadow-lg hover:shadow-xl transition-all"><Clock size={20} /> Generate Monthly Bills</Button>} />
                <DialogContent className="rounded-[15px] sm:max-w-[400px]">
                  <DialogHeader>
                    <DialogTitle>Generate Monthly Bills</DialogTitle>
                    <DialogDescription>
                      Select the billing month to generate invoices for all active libraries.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Select Billing Month</Label>
                      <Select value={billingMonthToGen} onValueChange={(v: any) => setBillingMonthToGen(v)}>
                        <SelectTrigger className="rounded-[15px]">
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
                    <div className="p-3 bg-amber-50 border border-amber-100 rounded-[15px] flex gap-3">
                      <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                      <p className="text-xs text-amber-700">Bills can only be generated once per month. Duplicate generation will be skipped for existing invoices.</p>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsGenModalOpen(false)} className="rounded-[15px]">Cancel</Button>
                    <Button onClick={() => handleGenerateMonthlyBills(billingMonthToGen)} isLoading={isLoading} className="rounded-[15px] font-bold">Generate Bills</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Dialog open={isAdding} onOpenChange={(open) => { setIsAdding(open); if (open) { setAddStep(1); setFormErrors({}); } }}>
                <DialogTrigger render={<Button className="gap-2 rounded-[15px] h-10 w-full sm:w-auto px-6 font-bold shadow-lg hover:shadow-xl transition-all"><Plus size={20} /> Add Library</Button>} />
                <DialogContent className="rounded-[15px] sm:max-w-[650px] max-h-[90vh] flex flex-col">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-bold">Onboard New Library</DialogTitle>
                    <DialogDescription>Add a new library tenant and select their subscription plan</DialogDescription>
                  </DialogHeader>

                  {/* Step Wizard Header */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setAddStep(1)}
                      className={cn(
                        "flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-all cursor-pointer",
                        addStep === 1 ? "bg-primary text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-black">1</span>
                      Library & Owner
                    </button>
                    <div className="h-[2px] flex-1 bg-slate-100 mx-2" />
                    <button
                      type="button"
                      onClick={() => {
                        if (validateLibForm(newLib, 1)) setAddStep(2);
                      }}
                      className={cn(
                        "flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-all cursor-pointer",
                        addStep === 2 ? "bg-primary text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-black">2</span>
                      Plan & Capacity
                    </button>
                    <div className="h-[2px] flex-1 bg-slate-100 mx-2" />
                    <button
                      type="button"
                      onClick={() => {
                        if (validateLibForm(newLib, 1)) setAddStep(3);
                      }}
                      className={cn(
                        "flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-all cursor-pointer",
                        addStep === 3 ? "bg-primary text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-black">3</span>
                      Discounts & Summary
                    </button>
                  </div>

                  <div className="py-3 flex-1 overflow-y-auto">
                    {/* STEP 1: Tenant & Owner Details */}
                    {addStep === 1 && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold flex items-center gap-1">
                              Library Name <span className="text-red-500 font-black">*</span>
                            </Label>
                            <Input 
                              value={newLib.name} 
                              onChange={e => {
                                setNewLib({...newLib, name: e.target.value});
                                if (formErrors.name) setFormErrors(prev => ({...prev, name: ''}));
                              }} 
                              className={cn("rounded-[15px]", formErrors.name && "border-red-500 focus-visible:ring-red-500 bg-red-50/20")}
                              placeholder="e.g. Imperial Study Library"
                            />
                            {formErrors.name && <p className="text-[10px] text-red-500 font-bold">{formErrors.name}</p>}
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold flex items-center gap-1">
                              Owner Name <span className="text-red-500 font-black">*</span>
                            </Label>
                            <Input 
                              value={newLib.ownerName} 
                              onChange={e => {
                                setNewLib({...newLib, ownerName: e.target.value});
                                if (formErrors.ownerName) setFormErrors(prev => ({...prev, ownerName: ''}));
                              }} 
                              className={cn("rounded-[15px]", formErrors.ownerName && "border-red-500 focus-visible:ring-red-500 bg-red-50/20")}
                              placeholder="Owner full name"
                            />
                            {formErrors.ownerName && <p className="text-[10px] text-red-500 font-bold">{formErrors.ownerName}</p>}
                          </div>
                        </div>
                        
                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold">Address</Label>
                          <textarea 
                            rows={2}
                            value={newLib.address || ''} 
                            onChange={e => setNewLib({...newLib, address: e.target.value})} 
                            className="flex w-full rounded-[15px] border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-xs placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                            placeholder="Library complete location address"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold flex items-center gap-1">
                              Owner Email <span className="text-red-500 font-black">*</span>
                            </Label>
                            <Input 
                              value={newLib.ownerEmail} 
                              onChange={e => {
                                setNewLib({...newLib, ownerEmail: e.target.value});
                                if (formErrors.ownerEmail) setFormErrors(prev => ({...prev, ownerEmail: ''}));
                              }} 
                              className={cn("rounded-[15px]", formErrors.ownerEmail && "border-red-500 focus-visible:ring-red-500 bg-red-50/20")}
                              placeholder="owner@library.com"
                            />
                            {formErrors.ownerEmail && <p className="text-[10px] text-red-500 font-bold">{formErrors.ownerEmail}</p>}
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold flex items-center gap-1">
                              Owner Phone <span className="text-red-500 font-black">*</span>
                            </Label>
                            <Input 
                              value={newLib.ownerPhone} 
                              onChange={e => {
                                setNewLib({...newLib, ownerPhone: normalizePhone(e.target.value)});
                                if (formErrors.ownerPhone) setFormErrors(prev => ({...prev, ownerPhone: ''}));
                              }} 
                              className={cn("rounded-[15px]", formErrors.ownerPhone && "border-red-500 focus-visible:ring-red-500 bg-red-50/20")}
                              placeholder="10-digit mobile"
                            />
                            {formErrors.ownerPhone && <p className="text-[10px] text-red-500 font-bold">{formErrors.ownerPhone}</p>}
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold flex items-center gap-1">GST Number</Label>
                            <Input 
                              value={newLib.gstNumber} 
                              onChange={e => {
                                const val = e.target.value.toUpperCase().replace(/\s+/g, '');
                                setNewLib({...newLib, gstNumber: val});
                                if (formErrors.gstNumber) setFormErrors(prev => ({...prev, gstNumber: ''}));
                              }} 
                              className={cn("rounded-[15px]", formErrors.gstNumber && "border-red-500 focus-visible:ring-red-500 bg-red-50/30 text-red-900")}
                              placeholder="Optional 15-digit GSTIN"
                            />
                            {formErrors.gstNumber && <p className="text-[10px] text-red-500 font-bold flex items-center gap-1"><AlertTriangle className="w-3 h-3 shrink-0" /> {formErrors.gstNumber}</p>}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* STEP 2: Subscription Plan Selection */}
                    {addStep === 2 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-bold text-slate-800 flex items-center gap-1">
                            Select Subscription Plan <span className="text-red-500 font-black">*</span>
                          </Label>
                          <span className="text-[11px] text-slate-500 font-medium">Choose starting tenant plan</span>
                        </div>
                        <SubscriptionPlanSelector
                          selectedPlanId={newLibPlan.id}
                          onSelectPlan={(plan) => setNewLibPlan(plan)}
                          customSeats={newLibCustomSeats}
                          customPrice={newLibCustomPrice}
                          onCustomSeatsChange={setNewLibCustomSeats}
                          onCustomPriceChange={setNewLibCustomPrice}
                        />
                      </div>
                    )}

                    {/* STEP 3: Discount & Billing Section */}
                    {addStep === 3 && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-[15px] border border-slate-100">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">Discount Type</Label>
                            <Select value={newLib.discountType} onValueChange={(v: any) => setNewLib({...newLib, discountType: v as 'flat' | 'percent'})}>
                              <SelectTrigger className="rounded-[15px] bg-white"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="flat">Flat Cash (₹)</SelectItem>
                                <SelectItem value="percent">Percentage (%)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">Discount Value</Label>
                            <Input 
                              type="number"
                              value={newLib.discountValue} 
                              onFocus={e => e.target.select()}
                              onChange={e => setNewLib({...newLib, discountValue: e.target.value})} 
                              className="rounded-[15px] bg-white font-bold"
                              placeholder="0"
                            />
                          </div>
                          <div className="space-y-1 bg-white p-3 rounded-[15px] border border-slate-200 flex flex-col justify-center">
                            <span className="text-[10px] uppercase font-bold text-slate-400">Net Monthly Bill</span>
                            {(() => {
                              const basePrice = newLibPlan.id === 'custom' ? newLibCustomPrice : newLibPlan.price;
                              const seats = newLibPlan.id === 'custom' ? newLibCustomSeats : newLibPlan.seatLimit;
                              const discVal = Number(newLib.discountValue || 0);
                              const discountAmount = newLib.discountType === 'percent' ? (basePrice * discVal) / 100 : discVal;
                              const netBill = Math.max(0, basePrice - discountAmount);
                              return (
                                <div>
                                  <div className="text-xl font-black text-primary leading-none">₹{netBill.toFixed(0)}<span className="text-[10px] font-normal text-slate-500">/mo</span></div>
                                  <span className="text-[10px] text-slate-500 font-semibold">{seats} Active Seats Included</span>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <DialogFooter className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    {addStep === 1 && (
                      <>
                        <Button variant="outline" onClick={() => setIsAdding(false)} className="rounded-[15px]">Cancel</Button>
                        <Button 
                          type="button" 
                          onClick={() => {
                            if (validateLibForm(newLib, 1)) setAddStep(2);
                          }} 
                          className="rounded-[15px] font-bold px-6 gap-1"
                        >
                          Next: Plan Selection <ArrowRight className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                    {addStep === 2 && (
                      <>
                        <Button type="button" variant="outline" onClick={() => setAddStep(1)} className="rounded-[15px]">← Back</Button>
                        <Button 
                          type="button" 
                          onClick={() => setAddStep(3)} 
                          className="rounded-[15px] font-bold px-6 gap-1"
                        >
                          Next: Discounts & Summary <ArrowRight className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                    {addStep === 3 && (
                      <>
                        <Button type="button" variant="outline" onClick={() => setAddStep(2)} className="rounded-[15px]">← Back</Button>
                        <Button onClick={handleAddLibrary} isLoading={isLoading} className="rounded-[15px] font-bold px-8">Onboard Library</Button>
                      </>
                    )}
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
                              className="rounded-xl h-8 w-8 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50"
                              onClick={() => handleExportLibraryData(lib.id)}
                              disabled={isExporting}
                              title="Export All Data (ZIP)"
                            >
                              {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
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
                  <div key={lib.id} className="border border-slate-100 rounded-1xl p-4 bg-white shadow-sm">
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
                           <Button 
                              variant="ghost" 
                              size="sm" 
                              className="rounded-xl h-8 text-emerald-600 hover:bg-emerald-50" 
                              onClick={() => handleExportLibraryData(lib.id)}
                              disabled={isExporting}
                            >
                              <Download size={14} className="mr-1" /> Export
                            </Button>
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

              {libraries.length > 0 && (
                <div className="mt-8 flex flex-col items-center gap-4">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-normal">
                    Showing {libraries.length} libraries
                  </p>
                  {hasMoreLibraries && (
                    <Button 
                      variant="outline" 
                      className="rounded-xl font-bold h-10 px-8 border-slate-200 hover:bg-white hover:border-primary hover:text-primary transition-all shadow-sm"
                      onClick={() => fetchMoreLibraries()}
                      disabled={isFetchingMore}
                    >
                      {isFetchingMore ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
                      Load More Libraries
                    </Button>
                  )}
                </div>
              )}
          </CardContent>
        </Card>
      );
    }

    if (activeView === 'subscription_setup') {
      return (
        <div className="space-y-8 max-w-5xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <div>
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">Subscription Setup & Pricing Engine</h2>
              <p className="text-slate-500 text-sm mt-1">Configure real-time pricing plans, billing durations, discounts, and global parameters.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button 
                onClick={() => {
                  setEditingPlanItem({
                    id: '',
                    name: '',
                    description: '',
                    price: 0,
                    seatLimit: 0,
                    isActive: true,
                    billingCycle: 'monthly',
                    features: []
                  });
                  setIsPlanModalOpen(true);
                }}
                className="bg-primary hover:bg-primary/90 font-bold rounded-xl gap-2 h-11 px-5 shadow-sm shadow-primary/10"
              >
                <Plus size={16} /> New Plan
              </Button>
              <Button 
                onClick={() => {
                  setEditingDurationItem({
                    id: '',
                    name: '',
                    months: 1,
                    discountPercent: 0,
                    isActive: true
                  });
                  setIsDurationModalOpen(true);
                }}
                variant="outline"
                className="rounded-xl font-bold gap-2 h-11 px-5 border-slate-200 hover:bg-slate-50"
              >
                <Plus size={16} /> New Duration
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Global Settings */}
            <div className="lg:col-span-1 space-y-6">
              <Card className="border-none shadow-xl bg-white">
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-800">
                    <Settings className="w-5 h-5 text-primary" /> Global Parameters
                  </CardTitle>
                  <CardDescription>
                    These parameters apply to all registered libraries globally.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleUpdateBillingSettings} className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="trialPeriodDays" className="text-sm font-semibold text-slate-700">Trial Period (Days)</Label>
                      <Input 
                        id="trialPeriodDays"
                        type="number"
                        min="0"
                        value={billingSettings?.trialPeriodDays ?? 7}
                        onChange={(e) => setBillingSettings(prev => prev ? { ...prev, trialPeriodDays: parseInt(e.target.value) || 0 } : null)}
                        className="rounded-xl"
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="gstPercent" className="text-sm font-semibold text-slate-700">Global GST (%)</Label>
                      <Input 
                        id="gstPercent"
                        type="number"
                        min="0"
                        max="100"
                        value={billingSettings?.gstPercentage ?? 18}
                        onChange={(e) => setBillingSettings(prev => prev ? { ...prev, gstPercentage: parseFloat(e.target.value) || 0 } : null)}
                        className="rounded-xl"
                        required
                      />
                    </div>
                    <Button type="submit" className="w-full rounded-xl font-bold gap-2 mt-2" disabled={savingSettings}>
                      {savingSettings && <Loader2 className="h-4 w-4 animate-spin" />}
                      Save Parameters
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Quick instructions Card */}
              <Card className="border border-slate-100 bg-slate-50/50 rounded-2xl">
                <CardContent className="p-5 space-y-3">
                  <h4 className="font-bold text-slate-800 text-sm">How Pricing Works:</h4>
                  <ul className="text-xs text-slate-600 space-y-2 list-disc list-inside">
                    <li>Libraries choose a <strong>Plan</strong> (determines max seats).</li>
                    <li>Libraries choose a <strong>Duration</strong> (Quarterly, Yearly, etc.).</li>
                    <li>Discounts from the selected duration are automatically applied to the base rate.</li>
                    <li>Tax is added on top of the discounted rate based on the global GST parameter.</li>
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* Plans and Durations */}
            <div className="lg:col-span-2 space-y-8">
              {/* Subscription Plans Section */}
              <Card className="border-none shadow-xl bg-white">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-800">
                    <Cpu className="w-5 h-5 text-primary" /> Active Pricing Plans
                  </CardTitle>
                  <CardDescription>
                    Base pricing rates and student boundaries configured in the platform.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0 sm:p-6">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="font-bold text-slate-700">Plan Name</TableHead>
                          <TableHead className="font-bold text-slate-700">Max Seats</TableHead>
                          <TableHead className="font-bold text-slate-700 text-right">Monthly Rate</TableHead>
                          <TableHead className="font-bold text-slate-700 text-center">Status</TableHead>
                          <TableHead className="font-bold text-slate-700 text-center">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {plans.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-8 text-slate-400 font-medium">
                              No subscription plans found. Add one to get started.
                            </TableCell>
                          </TableRow>
                        ) : (
                          plans.map(p => (
                            <TableRow key={p.id} className="border-slate-50 hover:bg-slate-50/40">
                              <TableCell className="font-bold text-slate-900">
                                <div>
                                  <p>{p.name}</p>
                                  <span className="text-[10px] text-slate-400 font-normal block max-w-xs truncate">{p.description}</span>
                                </div>
                              </TableCell>
                              <TableCell className="font-semibold text-slate-600">{p.seatLimit} seats</TableCell>
                              <TableCell className="font-bold text-slate-900 text-right">₹{p.price}/mo</TableCell>
                              <TableCell className="text-center">
                                <Badge className={p.isActive ? "bg-green-50 text-green-700 hover:bg-green-100/80 border-none px-2.5 py-0.5 rounded-full font-bold" : "bg-slate-100 text-slate-500 border-none px-2.5 py-0.5 rounded-full font-bold"}>
                                  {p.isActive ? 'Active' : 'Disabled'}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-center gap-1.5">
                                  <Button 
                                    size="icon" 
                                    variant="ghost" 
                                    className="h-8 w-8 text-slate-500 hover:text-primary rounded-lg"
                                    onClick={() => {
                                      setEditingPlanItem(p);
                                      setIsPlanModalOpen(true);
                                    }}
                                  >
                                    <Edit2 size={14} />
                                  </Button>
                                  <Button 
                                    size="icon" 
                                    variant="ghost" 
                                    className="h-8 w-8 text-slate-400 hover:text-red-600 rounded-lg"
                                    onClick={() => handleDeletePlan(p.id)}
                                  >
                                    <Trash2 size={14} />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              {/* Billing Durations Section */}
              <Card className="border-none shadow-xl bg-white">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-800">
                    <Calendar className="w-5 h-5 text-primary" /> Billing Durations & Discount Incentives
                  </CardTitle>
                  <CardDescription>
                    Configure durations (e.g. quarterly, yearly) and discounts automatically computed during registration.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0 sm:p-6">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="font-bold text-slate-700">Duration Name</TableHead>
                          <TableHead className="font-bold text-slate-700">Months</TableHead>
                          <TableHead className="font-bold text-slate-700 text-right">Discount Applied</TableHead>
                          <TableHead className="font-bold text-slate-700 text-center">Status</TableHead>
                          <TableHead className="font-bold text-slate-700 text-center">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {durations.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-8 text-slate-400 font-medium">
                              No billing durations found. Add one to get started.
                            </TableCell>
                          </TableRow>
                        ) : (
                          durations.sort((a,b) => a.months - b.months).map(d => (
                            <TableRow key={d.id} className="border-slate-50 hover:bg-slate-50/40">
                              <TableCell className="font-bold text-slate-900">{d.name}</TableCell>
                              <TableCell className="font-semibold text-slate-600">{d.months} Month(s)</TableCell>
                              <TableCell className="font-extrabold text-green-600 text-right">{d.discountPercent}% Off</TableCell>
                              <TableCell className="text-center">
                                <Badge className={d.isActive ? "bg-green-50 text-green-700 hover:bg-green-100/80 border-none px-2.5 py-0.5 rounded-full font-bold" : "bg-slate-100 text-slate-500 border-none px-2.5 py-0.5 rounded-full font-bold"}>
                                  {d.isActive ? 'Active' : 'Disabled'}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-center gap-1.5">
                                  <Button 
                                    size="icon" 
                                    variant="ghost" 
                                    className="h-8 w-8 text-slate-500 hover:text-primary rounded-lg"
                                    onClick={() => {
                                      setEditingDurationItem(d);
                                      setIsDurationModalOpen(true);
                                    }}
                                  >
                                    <Edit2 size={14} />
                                  </Button>
                                  <Button 
                                    size="icon" 
                                    variant="ghost" 
                                    className="h-8 w-8 text-slate-400 hover:text-red-600 rounded-lg"
                                    onClick={() => handleDeleteDuration(d.id)}
                                  >
                                    <Trash2 size={14} />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Plan Form Modal */}
          {isPlanModalOpen && editingPlanItem && (
            <Dialog open={isPlanModalOpen} onOpenChange={(open) => !open && setIsPlanModalOpen(false)}>
              <DialogContent className="rounded-2xl max-w-md bg-white border border-slate-100 shadow-2xl p-6">
                <DialogHeader className="pb-4 border-b border-slate-50">
                  <DialogTitle className="text-xl font-bold text-slate-800">
                    {editingPlanItem.id ? 'Edit Pricing Plan' : 'Create Pricing Plan'}
                  </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSavePlan} className="space-y-4 pt-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="plan-name" className="text-sm font-semibold text-slate-700">Plan Name</Label>
                    <Input 
                      id="plan-name"
                      value={editingPlanItem.name}
                      onChange={(e) => setEditingPlanItem(prev => prev ? { ...prev, name: e.target.value } : null)}
                      placeholder="e.g. Standard Growth"
                      className="rounded-xl"
                      required
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="plan-desc" className="text-sm font-semibold text-slate-700">Short Description</Label>
                    <Input 
                      id="plan-desc"
                      value={editingPlanItem.description || ''}
                      onChange={(e) => setEditingPlanItem(prev => prev ? { ...prev, description: e.target.value } : null)}
                      placeholder="e.g. For medium sized local libraries"
                      className="rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-1.5">
                      <Label htmlFor="plan-price" className="text-sm font-semibold text-slate-700">Monthly Price (INR)</Label>
                      <Input 
                        id="plan-price"
                        type="number"
                        min="0"
                        value={editingPlanItem.price}
                        onChange={(e) => setEditingPlanItem(prev => prev ? { ...prev, price: parseInt(e.target.value) || 0 } : null)}
                        placeholder="e.g. 500"
                        className="rounded-xl"
                        required
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="plan-limit" className="text-sm font-semibold text-slate-700">Seat Limit (Students)</Label>
                      <Input 
                        id="plan-limit"
                        type="number"
                        min="1"
                        value={editingPlanItem.seatLimit}
                        onChange={(e) => setEditingPlanItem(prev => prev ? { ...prev, seatLimit: parseInt(e.target.value) || 0 } : null)}
                        placeholder="e.g. 100"
                        className="rounded-xl"
                        required
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 py-2">
                    <input 
                      id="plan-active"
                      type="checkbox"
                      checked={editingPlanItem.isActive}
                      onChange={(e) => setEditingPlanItem(prev => prev ? { ...prev, isActive: e.target.checked } : null)}
                      className="rounded border-slate-300 text-primary focus:ring-primary h-4 w-4"
                    />
                    <Label htmlFor="plan-active" className="text-sm font-semibold text-slate-700">Enable this plan for selection</Label>
                  </div>
                  <DialogFooter className="pt-4 border-t border-slate-50 flex gap-2 justify-end">
                    <Button type="button" variant="outline" onClick={() => setIsPlanModalOpen(false)} className="rounded-xl">Cancel</Button>
                    <Button type="submit" className="rounded-xl font-bold px-6" disabled={savingPlan}>
                      {savingPlan && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                      Save Plan
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}

          {/* Duration Form Modal */}
          {isDurationModalOpen && editingDurationItem && (
            <Dialog open={isDurationModalOpen} onOpenChange={(open) => !open && setIsDurationModalOpen(false)}>
              <DialogContent className="rounded-2xl max-w-md bg-white border border-slate-100 shadow-2xl p-6">
                <DialogHeader className="pb-4 border-b border-slate-50">
                  <DialogTitle className="text-xl font-bold text-slate-800">
                    {editingDurationItem.id ? 'Edit Billing Duration' : 'Create Billing Duration'}
                  </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSaveDuration} className="space-y-4 pt-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="dur-name" className="text-sm font-semibold text-slate-700">Duration Name</Label>
                    <Input 
                      id="dur-name"
                      value={editingDurationItem.name}
                      onChange={(e) => setEditingDurationItem(prev => prev ? { ...prev, name: e.target.value } : null)}
                      placeholder="e.g. Quarterly"
                      className="rounded-xl"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-1.5">
                      <Label htmlFor="dur-months" className="text-sm font-semibold text-slate-700">Months</Label>
                      <Input 
                        id="dur-months"
                        type="number"
                        min="1"
                        value={editingDurationItem.months}
                        onChange={(e) => setEditingDurationItem(prev => prev ? { ...prev, months: parseInt(e.target.value) || 0 } : null)}
                        placeholder="e.g. 3"
                        className="rounded-xl"
                        required
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="dur-discount" className="text-sm font-semibold text-slate-700">Discount (%)</Label>
                      <Input 
                        id="dur-discount"
                        type="number"
                        min="0"
                        max="100"
                        value={editingDurationItem.discountPercent}
                        onChange={(e) => setEditingDurationItem(prev => prev ? { ...prev, discountPercent: parseInt(e.target.value) || 0 } : null)}
                        placeholder="e.g. 5"
                        className="rounded-xl"
                        required
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 py-2">
                    <input 
                      id="dur-active"
                      type="checkbox"
                      checked={editingDurationItem.isActive}
                      onChange={(e) => setEditingDurationItem(prev => prev ? { ...prev, isActive: e.target.checked } : null)}
                      className="rounded border-slate-300 text-primary focus:ring-primary h-4 w-4"
                    />
                    <Label htmlFor="dur-active" className="text-sm font-semibold text-slate-700">Enable this duration option</Label>
                  </div>
                  <DialogFooter className="pt-4 border-t border-slate-50 flex gap-2 justify-end">
                    <Button type="button" variant="outline" onClick={() => setIsDurationModalOpen(false)} className="rounded-xl">Cancel</Button>
                    <Button type="submit" className="rounded-xl font-bold px-6" disabled={savingDuration}>
                      {savingDuration && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                      Save Duration
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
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
                <div className="grid gap-2">
                  <Label htmlFor="razorpayKeyId">Super Admin Razorpay Key ID</Label>
                  <Input 
                    id="razorpayKeyId" 
                    name="razorpayKeyId" 
                    placeholder="rzp_live_..." 
                    defaultValue={platformConfig?.razorpayKeyId}
                    className="rounded-xl font-mono text-xs"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="razorpayKeySecret">Super Admin Razorpay Key Secret</Label>
                  <Input 
                    id="razorpayKeySecret" 
                    name="razorpayKeySecret" 
                    type="password"
                    placeholder="••••••••••••" 
                    defaultValue={platformConfig?.razorpayKeySecret}
                    className="rounded-xl font-mono text-xs"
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
                  <DialogTrigger render={<Button variant="destructive" className="font-bold rounded-[15px] whitespace-nowrap">Reset Database</Button>} />
                  <DialogContent className="rounded-[15px]">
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
                          className="rounded-[15px]"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsResetDialogOpen(false)} className="rounded-[15px] font-bold" disabled={isWiping}>
                        Cancel
                      </Button>
                      <Button 
                        variant="destructive" 
                        onClick={handleResetDatabase}
                        disabled={isWiping || resetConfirmationText.trim().toUpperCase() !== 'DELETE ALL'}
                        className="rounded-[15px] font-bold flex items-center justify-center gap-2"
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
        <Card className="border-none shadow-sm rounded-[15px] overflow-hidden bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-50 bg-white/50 backdrop-blur-md sticky top-0 z-10 px-6">
            <div>
              <CardTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Terminal className="text-primary" size={20} /> System Execution Logs
              </CardTitle>
              <CardDescription className="text-[10px] uppercase font-bold text-slate-400 tracking-normal">Real-time health monitoring & diagnostics</CardDescription>
            </div>
            <div className="flex items-center gap-2">
               <div className="relative group">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={14} />
                 <Input 
                   placeholder="Search message or ID..." 
                   className="pl-9 h-9 w-[240px] rounded-[15px] bg-slate-50/50 border-slate-100 focus:bg-white transition-all text-xs font-medium"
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
                    <TableHead className="text-[10px] font-bold uppercase tracking-normal text-slate-400 pl-6">Level</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-normal text-slate-400">Timestamp</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-normal text-slate-400">Source / Library</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-normal text-slate-400">Action</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-normal text-slate-400 w-full">Message</TableHead>
                    <TableHead className="text-right pr-6"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {systemLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-32 text-center text-slate-400 italic text-xs">No logs found</TableCell>
                    </TableRow>
                  ) : (
                    systemLogs.map((log) => (
                      <TableRow key={log.id} className="group hover:bg-slate-50/80 transition-colors border-slate-50 cursor-pointer" onClick={() => setSelectedLog(log)}>
                        <TableCell className="pl-6">
                          <Badge className={cn(
                            "rounded-full px-2 py-0.5 text-[9px] font-black uppercase border-none shadow-sm",
                            log.level === 'error' ? "bg-red-500 text-white" : 
                            log.level === 'warn' ? "bg-amber-500 text-white" : 
                            log.level === 'success' ? "bg-green-500 text-white" : "bg-blue-500 text-white"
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
            
            <div className="p-6 border-t border-slate-50 bg-slate-50/30 flex flex-col items-center gap-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-normal">
                  Showing {systemLogs.length} logs
                </p>
                {lastVisibleLog && (
                  <Button 
                    variant="outline" 
                    className="rounded-xl font-bold h-10 px-8 border-slate-200 hover:bg-white hover:border-primary hover:text-primary transition-all shadow-sm"
                    onClick={() => fetchMoreLogs()}
                    disabled={isFetchingMore}
                  >
                    {isFetchingMore ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
                    Load More Logs
                  </Button>
                )}
            </div>
          </CardContent>
        </Card>
      );
    }

    if (activeView === 'seats') {
      return (
        <div className="flex h-[400px] items-center justify-center rounded-[15px] bg-white shadow-xl">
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
      const filteredStudents = students.filter(s => {
        const q = search.toLowerCase().trim();
        if (!q) return true;
        const nameMatch = s.name && s.name.toLowerCase().includes(q);
        const phoneMatch = s.phone && s.phone.includes(q);
        const emailMatch = s.email && s.email.toLowerCase().includes(q);
        const libName = getLibraryName(s.libraryId);
        const libMatch = libName && libName.toLowerCase().includes(q);
        return !!(nameMatch || phoneMatch || emailMatch || libMatch);
      });

      return (
        <Card className="border-none shadow-xl">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-bold">Global People Directory</CardTitle>
              <CardDescription>All registered members across all libraries</CardDescription>
            </div>
            <div className="relative w-full sm:w-[240px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input 
                placeholder="Search students..." 
                className="pl-9 h-10 rounded-xl" 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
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
                    {filteredStudents.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="h-32 text-center text-slate-400 italic">No students found</TableCell>
                      </TableRow>
                    ) : (
                      filteredStudents.map(s => (
                        <TableRow key={s.id}>
                          <TableCell className="font-bold">{s.name}</TableCell>
                          <TableCell>{getLibraryName(s.libraryId)}</TableCell>
                          <TableCell>{s.phone}</TableCell>
                          <TableCell>
                            <Badge variant={s.status === 'active' ? 'default' : 'secondary'}>{s.status}</Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Accordion Card View */}
              <div className="lg:hidden space-y-4">
                {filteredStudents.map(s => (
                  <div key={s.id} className="border border-slate-100 rounded-1xl p-4 bg-white shadow-sm">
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

              <div className="mt-8 flex flex-col items-center gap-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-normal">
                  Showing {filteredStudents.length} students
                </p>
                {lastVisibleStudent && (
                  <Button 
                    variant="outline" 
                    className="rounded-xl font-bold h-10 px-8 border-slate-200 hover:bg-white hover:border-primary hover:text-primary transition-all shadow-sm"
                    onClick={() => fetchMoreStudents()}
                    disabled={isFetchingMore}
                  >
                    {isFetchingMore ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
                    Load More Students
                  </Button>
                )}
              </div>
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
                    {attendance.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="h-32 text-center text-slate-400 italic">No attendance records found</TableCell>
                      </TableRow>
                    ) : (
                      attendance.map(a => (
                        <TableRow key={a.id}>
                          <TableCell className="font-mono text-xs">{a.studentId}</TableCell>
                          <TableCell>{getLibraryName(a.libraryId)}</TableCell>
                          <TableCell>
                            <Badge variant={a.type === 'check-in' ? 'default' : 'outline'}>{a.type}</Badge>
                          </TableCell>
                          <TableCell>{safeGetDate(a.timestamp)?.toLocaleString() || 'N/A'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Accordion Card View */}
              <div className="lg:hidden space-y-4">
                {attendance.map(a => (
                  <div key={a.id} className="border border-slate-100 rounded-1xl p-4 bg-white shadow-sm">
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

              <div className="mt-8 flex flex-col items-center gap-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-normal">
                  Showing {attendance.length} records
                </p>
                {lastVisibleAttendance && (
                  <Button 
                    variant="outline" 
                    className="rounded-xl font-bold h-10 px-8 border-slate-200 hover:bg-white hover:border-primary hover:text-primary transition-all shadow-sm"
                    onClick={() => fetchMoreAttendance()}
                    disabled={isFetchingMore}
                  >
                    {isFetchingMore ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
                    Load More Records
                  </Button>
                )}
              </div>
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
                    {payments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="h-32 text-center text-slate-400 italic">No payments found</TableCell>
                      </TableRow>
                    ) : (
                      payments.map(p => (
                        <TableRow key={p.id}>
                          <TableCell>{getLibraryName(p.libraryId)}</TableCell>
                          <TableCell className="font-bold">₹{p.amount}</TableCell>
                          <TableCell>
                            <Badge variant={p.status === 'paid' ? 'default' : 'destructive'}>{p.status}</Badge>
                          </TableCell>
                          <TableCell>{safeGetDate(p.date)?.toLocaleDateString() || 'N/A'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Accordion Card View */}
              <div className="lg:hidden space-y-4">
                {payments.map(p => (
                  <div key={p.id} className="border border-slate-100 rounded-1xl p-4 bg-white shadow-sm">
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

              <div className="mt-8 flex flex-col items-center gap-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-normal">
                  Showing {payments.length} payments
                </p>
                {lastVisiblePayment && (
                  <Button 
                    variant="outline" 
                    className="rounded-xl font-bold h-10 px-8 border-slate-200 hover:bg-white hover:border-primary hover:text-primary transition-all shadow-sm"
                    onClick={() => fetchMorePayments()}
                    disabled={isFetchingMore}
                  >
                    {isFetchingMore ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
                    Load More Payments
                  </Button>
                )}
              </div>
          </CardContent>
        </Card>
      );
    }

    // Default Dashboard View
    return (
      <div className="space-y-10 animate-in fade-in duration-1000">
        {/* Registration Alerts - Premium Highlight */}
        {pendingUsers.length > 0 && (
          <Card className="border-none shadow-2xl bg-slate-900 text-white overflow-hidden relative">
            <div className="absolute top-0 right-0 p-8 opacity-10 rotate-12">
              <UserPlus size={160} />
            </div>
            <CardHeader className="pb-4 relative z-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <Badge className="bg-amber-500 text-slate-900 border-none font-black text-[10px] uppercase tracking-normal mb-3 px-3">Action Required</Badge>
                  <CardTitle className="text-3xl font-black tracking-tighter">New Library Requests</CardTitle>
                  <CardDescription className="text-slate-400 font-bold mt-1">There are {pendingUsers.length} library owners waiting for your approval to start their campus.</CardDescription>
                </div>
                <Button 
                  onClick={() => handleViewChange('approvals')} 
                  className="bg-white text-slate-900 hover:bg-slate-200 font-black rounded-1xl h-12 px-8 shadow-xl transition-all hover:scale-105 active:scale-95 gap-2"
                >
                  Review Approvals <ArrowRight size={18} />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="relative z-10">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pendingUsers.slice(0, 3).map(user => (
                  <div key={user.uid} className="bg-white/5 backdrop-blur-md p-5 rounded-1xl border border-white/10 hover:bg-white/10 transition-colors">
                    <p className="font-black text-white text-lg truncate">{user.registrationDetails?.libraryName || 'New Library'}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-normal mt-1 mb-4">Owner: {user.name || 'Admin'}</p>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Clock size={12} />
                      {user.registrationDetails?.createdAt
                        ? (typeof user.registrationDetails.createdAt === 'string'
                          ? format(new Date(user.registrationDetails.createdAt), 'MMM dd, yyyy')
                          : format(user.registrationDetails.createdAt?.toDate?.() || new Date(), 'MMM dd, yyyy'))
                        : 'N/A'}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {pendingUsers.length === 0 && (
          <div className="bg-white border border-slate-100 p-8 rounded-[32px] shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="h-20 w-20 rounded-[28px] bg-emerald-50 text-emerald-600 grid place-items-center shadow-inner">
                <CheckCircle2 size={40} />
              </div>
              <div>
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">System All Clear</h2>
                <p className="text-slate-500 font-medium mt-1">All library registration requests have been processed successfully.</p>
              </div>
            </div>
            <Button 
              variant="outline" 
              onClick={() => handleViewChange('approvals')}
              className="rounded-1xl h-12 px-8 font-black text-slate-900 border-slate-200 hover:bg-slate-50 transition-all gap-2"
            >
              History <History size={18} />
            </Button>
          </div>
        )}

        {/* Global Statistics Grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-none shadow-xl bg-white hover:shadow-2xl transition-all duration-300 group">
            <CardContent className="p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="p-4 bg-emerald-50 text-emerald-600 rounded-[24px] group-hover:bg-emerald-600 group-hover:text-white transition-all duration-500">
                  <Building2 size={24} />
                </div>
                <Badge className="bg-emerald-50 text-emerald-600 border-none font-black text-[10px]">LIVE</Badge>
              </div>
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-normal mb-2">Active Libraries</h3>
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-black text-slate-900 tracking-tighter">{stats.activeLibraries}</p>
                <span className="text-[10px] font-bold text-emerald-600">+2 this month</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-xl bg-white hover:shadow-2xl transition-all duration-300 group">
            <CardContent className="p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="p-4 bg-primary/5 text-primary rounded-[24px] group-hover:bg-primary group-hover:text-white transition-all duration-500">
                  <Users size={24} />
                </div>
                <Badge className="bg-primary/5 text-primary border-none font-black text-[10px]">USERS</Badge>
              </div>
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-normal mb-2">Total Students</h3>
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-black text-slate-900 tracking-tighter">{stats.totalStudents}</p>
                <span className="text-[10px] font-bold text-slate-400">Total Capacity</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-xl bg-slate-900 text-white hover:shadow-2xl transition-all duration-300 group overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5 translate-x-1/4 -translate-y-1/4">
              <IndianRupee size={120} />
            </div>
            <CardContent className="p-8 relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="p-4 bg-white/10 text-white rounded-[24px] group-hover:bg-primary group-hover:text-white transition-all duration-500">
                  <IndianRupee size={24} />
                </div>
              </div>
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-normal mb-2">Total Revenue</h3>
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-black text-white tracking-tighter">₹{stats.totalRevenue.toLocaleString()}</p>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <div className="h-1 flex-1 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${collectionRate}%` }} />
                </div>
                <span className="text-[10px] font-black text-slate-400">{collectionRate.toFixed(0)}% Collected</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-xl bg-white hover:shadow-2xl transition-all duration-300 group">
            <CardContent className="p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="p-4 bg-orange-50 text-orange-600 rounded-[24px] group-hover:bg-orange-600 group-hover:text-white transition-all duration-500">
                  <Wallet size={24} />
                </div>
              </div>
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-normal mb-2">Pending Collection</h3>
              <p className="text-4xl font-black text-slate-900 tracking-tighter">₹{stats.pendingRevenue.toLocaleString()}</p>
              <p className="text-[10px] font-bold text-orange-600 uppercase tracking-wider mt-2 flex items-center gap-1">
                <AlertTriangle size={12} /> {stats.pendingUsers} Unpaid Invoices
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Dashboard Layout */}
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Revenue Chart */}
          <div className="lg:col-span-2">
            <Card className="border-none shadow-2xl bg-white overflow-hidden rounded-[32px]">
              <CardHeader className="p-8 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-2xl font-black text-slate-900 tracking-tight">Revenue Growth</CardTitle>
                    <CardDescription className="text-slate-500 font-medium">Platform fee collection trend over 6 months</CardDescription>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-1xl border border-slate-100">
                    <TrendingDown size={20} className="text-slate-400" />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-8 pt-0">
                <div className="h-[320px] w-full mt-8">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueData}>
                      <defs>
                        <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0f172a" stopOpacity={1} />
                          <stop offset="100%" stopColor="#0f172a" stopOpacity={0.8} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis 
                        dataKey="month" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }}
                        dy={10}
                      />
                      <YAxis 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          borderRadius: '24px', 
                          border: 'none', 
                          boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                          padding: '16px'
                        }}
                        cursor={{ fill: '#f8fafc' }}
                        formatter={(val) => [`₹${val}`, 'Revenue']}
                      />
                      <Bar dataKey="revenue" fill="url(#barGradient)" radius={[12, 12, 4, 4]} barSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Top Libraries List */}
          <div className="lg:col-span-1">
            <Card className="border-none shadow-2xl bg-white overflow-hidden rounded-[32px] h-full flex flex-col">
              <CardHeader className="p-8 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-black text-slate-900 tracking-tight">Top Campus</CardTitle>
                    <CardDescription className="text-slate-500 font-medium">By student capacity</CardDescription>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="rounded-full hover:bg-slate-100"
                    onClick={() => handleViewChange('libraries')}
                  >
                    <ArrowRight size={20} className="text-slate-400" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-8 pt-4 flex-1">
                <div className="space-y-4">
                  {libraries.sort((a, b) => (b.totalSeats || 0) - (a.totalSeats || 0)).slice(0, 6).map((lib, i) => (
                    <div 
                      key={lib.id} 
                      className="group flex items-center justify-between p-4 rounded-1xl bg-slate-50 border border-slate-100 hover:bg-slate-900 hover:text-white hover:border-slate-800 transition-all duration-300 cursor-pointer"
                      onClick={() => handleViewChange('libraries')}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-900 font-black text-sm group-hover:bg-primary group-hover:text-white group-hover:border-primary transition-all shadow-sm">
                          {i + 1}
                        </div>
                        <div>
                          <p className="font-black text-sm leading-tight">{lib.name}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-0.5 group-hover:text-slate-500">
                            {lib.ownerName || 'Admin'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-sm">{lib.totalSeats || 0}</p>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-normal group-hover:text-slate-500">Seats</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
              <div className="p-8 pt-0 mt-auto">
                <Button 
                  className="w-full rounded-1xl h-12 font-black text-slate-900 bg-slate-100 hover:bg-slate-200 border-none shadow-none"
                  onClick={() => handleViewChange('libraries')}
                >
                  Manage All Libraries
                </Button>
              </div>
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
          <DialogContent className="rounded-[15px]">
            <DialogHeader>
              <DialogTitle>Confirm Deletion</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-slate-500">
              Are you sure you want to delete <strong>{libToDelete.name}</strong>? This action will permanently remove all associated data, including students, logs, and billing. This cannot be undone.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setLibToDelete(null)} className="rounded-[15px]">Cancel</Button>
              <Button variant="destructive" isLoading={isDeleting} onClick={() => handleDeleteLibrary(libToDelete.id)} className="rounded-[15px]">Delete Library</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {invoiceToUpdate && (
        <Dialog open={!!invoiceToUpdate} onOpenChange={(open) => !open && setInvoiceToUpdate(null)}>
          <DialogContent className="rounded-[15px] sm:max-w-[400px]">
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
                <div className="bg-slate-50 p-4 rounded-[15px] border border-slate-100 space-y-2">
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
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-normal mb-1">Proof</h4>
                        <Label className="text-xs font-bold text-slate-700">Payment Screenshot</Label>
                      </div>
                      <div className="relative group overflow-hidden rounded-[15px] border border-slate-200 bg-slate-50">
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
                      const invoiceRef = doc(db, 'invoices', invoiceToUpdate.id);
                      const invSnap = await getDoc(invoiceRef);
                      const oldInv = invSnap.exists() ? invSnap.data() : null;
                      
                      const invUpdates = { 
                        status: 'pending', 
                        transactionId: null, 
                        screenshotUrl: null 
                      };
                      await updateDoc(invoiceRef, invUpdates);
                      
                      // Send rejection notification to library admin/staff
                      try {
                        const invDoc = await getDoc(doc(db, 'invoices', invoiceToUpdate.id));
                        if (invDoc.exists()) {
                          const invData = invDoc.data();
                          const libraryId = invData.libraryId;

                          await logAudit(
                            'REJECT_INVOICE_PAYMENT', 
                            { invoiceId: invoiceToUpdate.id, libraryId: libraryId },
                            'invoice',
                            invoiceToUpdate.id,
                            oldInv,
                            invUpdates
                          );
                          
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
                              createdAt: serverTimestamp(),
                              libraryId: libraryId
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
                className="rounded-[15px] flex-1 flex items-center justify-center gap-2"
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
                className="rounded-[15px] flex-1 font-bold"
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
          <DialogContent className="rounded-[15px] sm:max-w-[650px] max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl font-bold">
                <Edit2 className="w-5 h-5 text-primary" /> Edit Library & Subscription Plan
              </DialogTitle>
              <DialogDescription>
                Update tenant details, switch subscription plan, or adjust discounts & strict mode
              </DialogDescription>
            </DialogHeader>

            {/* Step Wizard Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 pt-1">
              <button
                type="button"
                onClick={() => setEditStep(1)}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-all cursor-pointer",
                  editStep === 1 ? "bg-primary text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-black">1</span>
                Library & Owner
              </button>
              <div className="h-[2px] flex-1 bg-slate-100 mx-2" />
              <button
                type="button"
                onClick={() => {
                  if (validateLibForm(editingLib, 1)) setEditStep(2);
                }}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-all cursor-pointer",
                  editStep === 2 ? "bg-primary text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-black">2</span>
                Plan & Capacity
              </button>
              <div className="h-[2px] flex-1 bg-slate-100 mx-2" />
              <button
                type="button"
                onClick={() => {
                  if (validateLibForm(editingLib, 1)) setEditStep(3);
                }}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-all cursor-pointer",
                  editStep === 3 ? "bg-primary text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-black">3</span>
                Billing & Discounts
              </button>
            </div>

            <div className="py-3 flex-1 overflow-y-auto">
              {/* STEP 1: Tenant & Owner Details */}
              {editStep === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold flex items-center gap-1">
                        Library Name <span className="text-red-500 font-black">*</span>
                      </Label>
                      <Input 
                        value={editingLib.name} 
                        onChange={e => {
                          setEditingLib({...editingLib, name: e.target.value});
                          if (formErrors.name) setFormErrors(prev => ({...prev, name: ''}));
                        }} 
                        className={cn("rounded-[15px]", formErrors.name && "border-red-500 focus-visible:ring-red-500 bg-red-50/20")}
                        placeholder="e.g. Central Library"
                      />
                      {formErrors.name && <p className="text-[10px] text-red-500 font-bold">{formErrors.name}</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold flex items-center gap-1">
                        Owner Name <span className="text-red-500 font-black">*</span>
                      </Label>
                      <Input 
                        value={editingLib.ownerName} 
                        onChange={e => {
                          setEditingLib({...editingLib, ownerName: e.target.value});
                          if (formErrors.ownerName) setFormErrors(prev => ({...prev, ownerName: ''}));
                        }} 
                        className={cn("rounded-[15px]", formErrors.ownerName && "border-red-500 focus-visible:ring-red-500 bg-red-50/20")}
                        placeholder="e.g. John Doe"
                      />
                      {formErrors.ownerName && <p className="text-[10px] text-red-500 font-bold">{formErrors.ownerName}</p>}
                    </div>
                  </div>
                  
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">Address</Label>
                    <textarea 
                      rows={2}
                      value={editingLib.address || ''} 
                      onChange={e => setEditingLib({...editingLib, address: e.target.value})} 
                      className={cn("flex w-full rounded-[15px] border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-xs placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none")}
                      placeholder="Enter complete street address, area, city & pin code"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold flex items-center justify-between text-slate-700">
                        <span>Owner Email <span className="text-red-500 font-black">*</span></span>
                        <span className="flex items-center gap-1 text-[10px] text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/60">
                          <Lock className="w-3 h-3 text-amber-600" /> Locked
                        </span>
                      </Label>
                      <Input 
                        value={editingLib.ownerEmail} 
                        disabled
                        readOnly
                        className="rounded-[15px] bg-slate-100 text-slate-600 font-semibold cursor-not-allowed border-slate-200"
                      />
                      {formErrors.ownerEmail && <p className="text-[10px] text-red-500 font-bold">{formErrors.ownerEmail}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold flex items-center justify-between text-slate-700">
                        <span>Owner Phone <span className="text-red-500 font-black">*</span></span>
                        <span className="flex items-center gap-1 text-[10px] text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/60">
                          <Lock className="w-3 h-3 text-amber-600" /> Locked
                        </span>
                      </Label>
                      <Input 
                        value={editingLib.ownerPhone} 
                        disabled
                        readOnly
                        className="rounded-[15px] bg-slate-100 text-slate-600 font-semibold cursor-not-allowed border-slate-200"
                      />
                      {formErrors.ownerPhone && <p className="text-[10px] text-red-500 font-bold">{formErrors.ownerPhone}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold flex items-center gap-1">GST Number</Label>
                      <Input 
                        value={editingLib.gstNumber || ''} 
                        onChange={e => {
                          const val = e.target.value.toUpperCase().replace(/\s+/g, '');
                          setEditingLib({...editingLib, gstNumber: val});
                          if (formErrors.gstNumber) setFormErrors(prev => ({...prev, gstNumber: ''}));
                        }} 
                        className={cn("rounded-[15px]", formErrors.gstNumber && "border-red-500 focus-visible:ring-red-500 bg-red-50/30 text-red-900")}
                        placeholder="Optional 15-digit GSTIN"
                      />
                      {formErrors.gstNumber && <p className="text-[10px] text-red-500 font-bold flex items-center gap-1"><AlertTriangle className="w-3 h-3 shrink-0" /> {formErrors.gstNumber}</p>}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-[12px] border border-slate-100 flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    Owner Email and Phone are locked permanent tenant identifiers to prevent accidental modification.
                  </p>
                </div>
              )}

              {/* STEP 2: Subscription Plan Selector */}
              {editStep === 2 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-slate-800 flex items-center gap-1">
                      Select Subscription Plan <span className="text-red-500 font-black">*</span>
                    </Label>
                    <span className="text-[11px] text-slate-500 font-medium">Active seat limits and monthly billing rates</span>
                  </div>
                  <SubscriptionPlanSelector
                    selectedPlanId={editingLib.subscriptionPlanId || 'standard'}
                    customSeats={editingCustomSeats}
                    customPrice={editingCustomPrice}
                    onCustomSeatsChange={(s) => {
                      setEditingCustomSeats(s);
                      if (editingLib.subscriptionPlanId === 'custom') {
                        setEditingLib({
                          ...editingLib,
                          totalSeats: s,
                          subscriptionPlan: {
                            id: 'custom',
                            name: 'Custom Plan',
                            seatLimit: s,
                            price: editingCustomPrice,
                            billingCycle: 'monthly',
                            description: 'Tailored capacity and custom pricing'
                          }
                        });
                      }
                    }}
                    onCustomPriceChange={(p) => {
                      setEditingCustomPrice(p);
                      if (editingLib.subscriptionPlanId === 'custom') {
                        setEditingLib({
                          ...editingLib,
                          subscriptionPlan: {
                            id: 'custom',
                            name: 'Custom Plan',
                            seatLimit: editingCustomSeats,
                            price: p,
                            billingCycle: 'monthly',
                            description: 'Tailored capacity and custom pricing'
                          }
                        });
                      }
                    }}
                    onSelectPlan={(plan) => {
                      const isCustom = plan.id === 'custom';
                      const seatLimit = isCustom ? editingCustomSeats : plan.seatLimit;
                      const price = isCustom ? editingCustomPrice : plan.price;
                      setEditingLib({
                        ...editingLib,
                        subscriptionPlanId: plan.id,
                        subscriptionPlanName: plan.name,
                        subscriptionPlan: {
                          ...plan,
                          seatLimit,
                          price,
                        },
                        totalSeats: seatLimit,
                      });
                    }}
                  />
                </div>
              )}

              {/* STEP 3: Billing, Grace Period & Discounts */}
              {editStep === 3 && (
                <div className="space-y-4">
                  {/* Strict Mode & Grace Period Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-[15px] border border-slate-100">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                        Strict Seat Limit Mode <span className="text-red-500 font-black">*</span>
                      </Label>
                      <Select 
                        value={editingLib.strictMode ? 'strict' : 'grace'} 
                        onValueChange={(v) => setEditingLib({...editingLib, strictMode: v === 'strict'})}
                      >
                        <SelectTrigger className="rounded-[15px] bg-white"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="strict">Strict (Block additions when full)</SelectItem>
                          <SelectItem value="grace">Grace Mode (Allow overbooking & notify)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                        Payment Grace Period (Days) <span className="text-red-500 font-black">*</span>
                      </Label>
                      <Input 
                        type="number"
                        value={editingLib.gracePeriodDays ?? 7} 
                        onFocus={e => e.target.select()}
                        onChange={e => setEditingLib({...editingLib, gracePeriodDays: parseInt(e.target.value) || 0})} 
                        className="rounded-[15px] bg-white font-bold"
                      />
                    </div>
                  </div>

                  {/* Discount & Net Bill Calculator */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-[15px] border border-slate-100">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700">Discount Type</Label>
                      <Select value={editingLib.discountType || 'flat'} onValueChange={(v: any) => setEditingLib({...editingLib, discountType: v as 'flat' | 'percent'})}>
                        <SelectTrigger className="rounded-[15px] bg-white"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="flat">Flat Cash (₹)</SelectItem>
                          <SelectItem value="percent">Percentage (%)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700">Discount Value</Label>
                      <Input 
                        type="number"
                        value={editingLib.discountValue ?? ''} 
                        onFocus={e => e.target.select()}
                        onChange={e => setEditingLib({...editingLib, discountValue: Number(e.target.value)})} 
                        className="rounded-[15px] bg-white font-bold"
                        placeholder="0"
                      />
                    </div>

                    <div className="space-y-1 bg-white p-3 rounded-[15px] border border-slate-200 flex flex-col justify-center">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Net Monthly Bill</span>
                      {(() => {
                        const planPrice = editingLib.subscriptionPlan?.price || 899;
                        const discVal = Number(editingLib.discountValue || 0);
                        const discountAmount = editingLib.discountType === 'percent' ? (planPrice * discVal) / 100 : discVal;
                        const netBill = Math.max(0, planPrice - discountAmount);
                        return (
                          <div>
                            <div className="text-xl font-black text-primary leading-none">₹{netBill.toFixed(0)}<span className="text-[10px] font-normal text-slate-500">/mo</span></div>
                            <span className="text-[10px] text-slate-500 font-semibold">{editingLib.totalSeats} Active Seats Limit</span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="pt-2 border-t border-slate-100 flex items-center justify-between">
              {editStep === 1 && (
                <>
                  <Button variant="outline" onClick={() => setEditingLib(null)} className="rounded-[15px]">Cancel</Button>
                  <Button 
                    type="button" 
                    onClick={() => {
                      if (validateLibForm(editingLib, 1)) setEditStep(2);
                    }} 
                    className="rounded-[15px] font-bold px-6 gap-1"
                  >
                    Next: Plan Selection <ArrowRight className="w-4 h-4" />
                  </Button>
                </>
              )}
              {editStep === 2 && (
                <>
                  <Button type="button" variant="outline" onClick={() => setEditStep(1)} className="rounded-[15px]">← Back</Button>
                  <Button 
                    type="button" 
                    onClick={() => setEditStep(3)} 
                    className="rounded-[15px] font-bold px-6 gap-1"
                  >
                    Next: Billing & Discounts <ArrowRight className="w-4 h-4" />
                  </Button>
                </>
              )}
              {editStep === 3 && (
                <>
                  <Button type="button" variant="outline" onClick={() => setEditStep(2)} className="rounded-[15px]">← Back</Button>
                  <Button onClick={handleUpdateLibrary} isLoading={isLoading} className="rounded-[15px] font-bold px-8">Save Changes</Button>
                </>
              )}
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
      <Dialog open={!!viewingInvoice} onOpenChange={(open) => !open && setViewingInvoice(null)}>
        <DialogContent className="p-0 border-none bg-transparent max-w-2xl shadow-none">
          {viewingInvoice && (
            <InvoiceModernView 
              invoice={viewingInvoice.invoice} 
              library={viewingInvoice.library} 
              onDownload={() => downloadInvoicePDF(viewingInvoice.invoice, viewingInvoice.library)}
              onClose={() => setViewingInvoice(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!adminToReject} onOpenChange={(open) => !open && setAdminToReject(null)}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-white border-slate-100 rounded-[15px]">
          <div className="p-6">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-[15px] flex items-center justify-center mb-4">
              <X className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-black text-slate-900 tracking-tight">Reject Registration</h3>
            <p className="text-sm text-slate-500 mt-2 mb-4 leading-relaxed">
              Please provide a reason for rejecting this library admin registration. This will be visible to the user.
            </p>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="rejection-reason" className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Rejection Reason
                </Label>
                <textarea
                  id="rejection-reason"
                  className="w-full h-24 px-4 py-3 bg-slate-50 border border-slate-200 rounded-[15px] text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 resize-none transition-all placeholder:text-slate-400"
                  placeholder="e.g. Document mismatch, incomplete details..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdminToReject(null)}
              className="flex-1 rounded-[15px] font-bold bg-white"
              disabled={!!processingAdminUid}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleRejectAdmin}
              className="flex-1 rounded-[15px] font-bold shadow-none"
              disabled={!!processingAdminUid}
            >
              {processingAdminUid ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Rejecting...
                </>
              ) : (
                'Reject Registration'
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onOpenChange={(open) => setConfirmationModal(prev => ({ ...prev, isOpen: open }))}
        title={confirmationModal.title}
        description={confirmationModal.description}
        onConfirm={confirmationModal.onConfirm}
        confirmText={confirmationModal.confirmText}
        cancelText={confirmationModal.cancelText}
        variant={confirmationModal.variant}
        isLoading={confirmationModal.isLoading}
      />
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
              "h-10 w-10 rounded-1xl flex items-center justify-center shadow-sm",
              log.level === 'error' ? "bg-red-500 text-white" : 
              log.level === 'warn' ? "bg-amber-500 text-white" : "bg-primary text-white"
            )}>
              <Terminal size={20} />
            </div>
            <div>
              <h3 className="font-black text-slate-900 tracking-tight">Log Details</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-normal">Diagnostic information</p>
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
               <div className="p-3 rounded-1xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Timestamp</p>
                  <p className="text-xs font-bold text-slate-700">{format(safeGetDate(log.timestamp) || new Date(), 'dd MMM yyyy, HH:mm:ss')}</p>
               </div>
               <div className="p-3 rounded-1xl bg-slate-50 border border-slate-100">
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

            <div className="p-4 rounded-1xl bg-slate-50 border border-slate-100 space-y-2">
               <p className="text-[10px] font-bold text-slate-400 uppercase">Message</p>
               <p className="text-sm font-medium text-slate-900 leading-relaxed">{log.message}</p>
            </div>
         </div>

         {/* Context Section */}
         <div className="space-y-3">
            <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Globe size={14} className="text-primary" /> Execution Context
            </h4>
            <div className="bg-white rounded-1xl border border-slate-100 overflow-hidden shadow-sm">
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
              <div className="bg-white rounded-1xl border border-slate-100 overflow-hidden shadow-sm grid grid-cols-3 divide-x divide-slate-100">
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
                  <div className="p-4 rounded-1xl bg-slate-900 text-slate-300 font-mono text-[10px] leading-relaxed overflow-x-auto border border-slate-800">
                    <p className="text-red-400 font-bold mb-2">Stack Trace:</p>
                    {log.stack}
                  </div>
                )}
                {(log.metadata || log.requestPayload || log.responsePayload) && (
                  <div className="p-4 rounded-1xl bg-slate-50 border border-slate-100 font-mono text-[10px] text-slate-700 overflow-x-auto relative group/code">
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
