import React, { useState, useEffect, useContext } from 'react';
import { ThemeContext } from '../App';
import { themes } from '../constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, onSnapshot, query, doc, updateDoc, setDoc, addDoc, deleteDoc, serverTimestamp, getDocs, where, orderBy } from 'firebase/firestore';
import { Library, UserProfile, Student, Invoice, AttendanceLog, Bill, DiscountRequest } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from './ui/dialog';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { toast } from 'sonner';
import { Users, Building2, IndianRupee, TrendingUp, Plus, Search, Trash2, Edit2, FileText, Download, CheckCircle2, Clock, AlertTriangle, CreditCard, ShieldCheck, ChevronUp, ChevronDown, Loader2, ExternalLink } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, startOfMonth, subMonths, endOfMonth, getDaysInMonth } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cn, validatePhone, validateGST } from '../lib/utils';

export function SuperAdminDashboard({ user, activeView = 'dashboard' }: { user: UserProfile, activeView?: string }) {
  const { theme } = useContext(ThemeContext);
  const currentTheme = themes[theme];
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [payments, setPayments] = useState<Bill[]>([]);
  const [discountRequests, setDiscountRequests] = useState<DiscountRequest[]>([]);
  const [platformConfig, setPlatformConfig] = useState<{ upiId: string, name: string } | null>(null);
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingLib, setEditingLib] = useState<Library | null>(null);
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
    paymentMode: 'manual' as 'manual' | 'automatic' | 'both'
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [libToDelete, setLibToDelete] = useState<Library | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPreloadingEdit, setIsPreloadingEdit] = useState(false);
  const [invoiceToUpdate, setInvoiceToUpdate] = useState<{ id: string, currentStatus: string } | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [resetConfirmationText, setResetConfirmationText] = useState('');
  const [expandedLibraryIds, setExpandedLibraryIds] = useState<Set<string>>(new Set());

  const toggleExpandLibrary = (id: string) => {
    setExpandedLibraryIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  useEffect(() => {
    // Platform Config subscription
    const unsubConfig = onSnapshot(doc(db, 'platform_config', 'main'), (docSnap) => {
      if (docSnap.exists()) {
        setPlatformConfig(docSnap.data() as { upiId: string, name: string });
      }
    });

    // Libraries subscription
    const qLibs = query(collection(db, 'libraries'));
    const unsubLibs = onSnapshot(qLibs, (snapshot) => {
      setLibraries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Library)));
    });

    const qPending = query(collection(db, 'users'), where('approvalStatus', '==', 'pending'));
    const unsubPending = onSnapshot(qPending, (snapshot) => {
      setPendingUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
    });

    // Global Students subscription (for metrics)
    const qStudents = query(collection(db, 'students'));
    const unsubStudents = onSnapshot(qStudents, (snapshot) => {
      setStudents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
    });

    // Invoices subscription
    const qInvoices = query(collection(db, 'invoices'), orderBy('createdAt', 'desc'));
    const unsubInvoices = onSnapshot(qInvoices, (snapshot) => {
      setInvoices(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Invoice)));
    });

    const unsubDiscountReqs = onSnapshot(query(collection(db, 'discount_requests'), orderBy('requestAt', 'desc')), (snapshot) => {
      setDiscountRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DiscountRequest)));
    });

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
      });
    }
    if (activeView === 'attendance') {
      const q = query(collection(db, 'attendance_logs'));
      return onSnapshot(q, (snapshot) => {
        setAttendance(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceLog)));
      });
    }
    if (activeView === 'payments') {
      const q = query(collection(db, 'bills'));
      return onSnapshot(q, (snapshot) => {
        setPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bill)));
      });
    }
  }, [activeView]);

  const getLibraryName = (libId: string) => {
    return libraries.find(l => l.id === libId)?.name || 'Unknown Library';
  };

  const toggleLibraryStatus = async (libId: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, 'libraries', libId), { isActive: !currentStatus });
      toast.success(`Library ${!currentStatus ? 'activated' : 'deactivated'}`);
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
        paymentMode: 'manual'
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
        paymentMode: 'manual'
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
    try {
      // 1. Approve User
      await updateDoc(doc(db, 'users', uid), { approvalStatus: 'approved' });
      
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
        ownerUid: uid,
        createdAt: serverTimestamp(),
      };
      const libRef = await addDoc(collection(db, 'libraries'), libData);

      // 3. Link Library to User
      await updateDoc(doc(db, 'users', uid), { libraryId: libRef.id });

      toast.success('Admin approved and linked to a new library successfully.');
    } catch (error) {
      console.error(error);
      toast.error('Failed to approve admin and create library');
    }
  };

  const handleResetDatabase = async () => {
    if (resetConfirmationText.trim().toUpperCase() !== 'DELETE ALL') {
      toast.error('Action cancelled: Confirmation text did not match.');
      return;
    }

    try {
      setIsResetDialogOpen(false);
      setResetConfirmationText('');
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
    } catch (error: any) {
      console.error(error);
      toast.error('Failed to wipe database: ' + error.message);
    }
  };

  const handleRejectAdmin = async (uid: string) => {
    if (!window.confirm('Are you sure you want to reject this registration?')) return;
    try {
      await updateDoc(doc(db, 'users', uid), { approvalStatus: 'rejected' });
      toast.success('Admin registration rejected');
    } catch (error) {
      toast.error('Failed to reject admin');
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
        await generateInvoice(editingLib);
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

  const generateInvoice = async (library: Library) => {
    try {
      const billingMonth = format(new Date(), 'MMMM yyyy');
      const proportionalCount = calculateProportionalActiveCount(students, library.id, billingMonth);
      
      const costPerStudent = 2; // Updated to ₹2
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
      
      // Check if invoice already exists for this month
      const q = query(collection(db, 'invoices'), 
        where('libraryId', '==', library.id), 
        where('billingMonth', '==', billingMonth)
      );
      const snap = await getDocs(q);

        const sendNotifications = async (title: string, message: string) => {
          if (!library.id) return;
          
          // Fetch all staff and admins for this library to send notifications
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
          
          // Also try the explicit ownerUid if not in the staff list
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
          // Update existing invoice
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
              status: 'pending', // recalculate required
              updatedAt: serverTimestamp(),
              version: newVersion,
          });

          await sendNotifications(
            'Invoice Updated',
            `Your invoice for ${billingMonth} has been updated. Please review and pay.`
          );
          
          toast.success(`Invoice updated for ${library.name}`);
        } else {
          // Create new invoice
          await addDoc(collection(db, 'invoices'), {
            libraryId: library.id,
            billingMonth,
            activeStudentCount: proportionalCount,
            costPerStudent,
            totalAmount,
            discountAmount,
            gstPercentage,
            gstAmount,
            finalAmount,
            version: 1,
            status: 'pending',
            createdAt: serverTimestamp()
          });

          await sendNotifications(
            'New Bill Generated',
            `Platform invoice of ₹${finalAmount.toFixed(2)} for ${billingMonth} is due.`
          );
    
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
      
      // Top section: Two columns
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('INVOICE', 20, 20);

      // Left Column (Invoice)
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Invoice ID: ${invoice.id}`, 20, 30);
      doc.text(`Invoice Date: ${format(new Date(), 'dd MMM yyyy')}`, 20, 35);
      doc.text(`Due Date: ${format(new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), 'dd MMM yyyy')}`, 20, 40);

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
          ['Platform Fee (Proportional Active Students)', Number(invoice.activeStudentCount || 0).toFixed(2), `₹${Number(invoice.costPerStudent || 0)}`, `₹${Number(invoice.totalAmount || 0).toFixed(2)}`],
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

  const filteredLibraries = libraries.filter(l => 
    l.name.toLowerCase().includes(search.toLowerCase()) || 
    l.address.toLowerCase().includes(search.toLowerCase())
  );

  const totalActiveStudents = students.length;
  const activeLibrariesCount = libraries.filter(l => l.isActive).length;
  
  const totalCollectedRevenue = invoices
    .filter(i => i.status === 'paid')
    .reduce((acc, curr) => acc + (Number(curr.finalAmount) || 0), 0);

  const totalPendingRevenue = invoices
    .filter(i => i.status === 'pending')
    .reduce((acc, curr) => acc + (Number(curr.finalAmount) || 0), 0);

  const safeGetDate = (val: any) => {
    if (!val) return null;
    if (typeof val.toDate === 'function') return val.toDate();
    if (typeof val === 'string' || typeof val === 'number') return new Date(val);
    return null;
  };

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

  const handleGenerateMonthlyBills = async () => {
    setIsLoading(true);
    try {
      const activeLibs = libraries.filter(l => l.isActive && l.billingMode === 'paid');
      if (activeLibs.length === 0) {
        toast.info("No active paid libraries found to bill.");
        return;
      }
      
      let count = 0;
      for (const lib of activeLibs) {
        await generateInvoice(lib);
        count++;
      }
      
      toast.success(`Successfully generated/updated invoices for ${count} libraries.`);
    } catch (error) {
       toast.error("Failed to generate monthly bills for all libraries.");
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

  const [selectedLibId, setSelectedLibId] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(format(new Date(), 'MMMM yyyy'));

  // Calculate unique billing months available from invoices
  const handleEditLibrary = (lib: Library) => {
    setIsPreloadingEdit(true);
    setTimeout(() => {
      setEditingLib(lib);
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
                {filteredInvoices.map(inv => {
                  const lib = libraries.find(l => l.id === inv.libraryId);
                  return (
                    <TableRow key={inv.id} className="border-slate-100 hover:bg-slate-50/50">
                      <TableCell className="font-bold">{lib?.name || 'Unknown'}</TableCell>
                      <TableCell>{Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')}</TableCell>
                      <TableCell className="font-bold text-primary">₹{inv.finalAmount}</TableCell>
                      <TableCell>
                        <Badge 
                          variant={inv.status === 'paid' ? 'default' : inv.status === 'verifying' ? 'outline' : 'destructive'}
                          className={cn(
                            "rounded-full px-3 py-1 uppercase text-[10px] font-bold tracking-wider",
                            inv.status === 'verifying' && "bg-blue-50 text-blue-600 border-blue-100",
                            inv.status === 'pending' && "bg-orange-50 text-orange-600 border-orange-100",
                            (inv.status === 'pending' || inv.status === 'verifying') && "cursor-pointer hover:opacity-80"
                          )}
                          onClick={() => inv.status !== 'paid' && toggleInvoiceStatus(inv.id, inv.status)}
                        >
                          {inv.status}
                        </Badge>
                        {inv.status === 'verifying' && inv.transactionId && (
                           <div className="flex flex-col gap-1 mt-1">
                             <p className="text-[10px] font-mono text-slate-400">ID: {inv.transactionId}</p>
                           </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="rounded-xl h-8 gap-1.5 font-bold"
                          onClick={() => lib && downloadInvoicePDF(inv, lib)}
                        >
                          <Download size={14} /> PDF
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="lg:hidden grid gap-4">
            {filteredInvoices.map(inv => {
              const lib = libraries.find(l => l.id === inv.libraryId);
              return (
                <div key={inv.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-slate-900 border-b border-slate-50 pb-1 mb-1">{lib?.name || 'Unknown'}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')} STUDENTS</p>
                    </div>
                    <Badge 
                      variant={inv.status === 'paid' ? 'default' : inv.status === 'verifying' ? 'outline' : 'destructive'}
                      className={cn(
                        "rounded-full px-2 py-0.5 uppercase text-[9px] font-bold tracking-wider",
                        inv.status === 'verifying' && "bg-blue-50 text-blue-600 border-blue-100",
                        inv.status === 'pending' && "bg-orange-50 text-orange-600 border-orange-100"
                      )}
                      onClick={() => inv.status !== 'paid' && toggleInvoiceStatus(inv.id, inv.status)}
                    >
                      {inv.status}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Amount</span>
                      <span className="font-bold text-slate-700">₹{inv.finalAmount}</span>
                    </div>
                    <div className="flex flex-col text-right">
                       {inv.transactionId && (
                         <>
                           <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Tx ID</span>
                           <span className="font-mono text-xs text-slate-600">{inv.transactionId}</span>
                         </>
                       )}
                    </div>
                  </div>
                  <div className="flex justify-between items-center pt-1">
                    <span />
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="rounded-lg h-8 gap-1 font-bold text-xs"
                      onClick={() => lib && downloadInvoicePDF(inv, lib)}
                    >
                      <Download size={12} /> PDF
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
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
                  {students.map(s => (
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
              {students.map(s => (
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
                  {attendance.map(a => (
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
              {attendance.map(a => (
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
                  {payments.map(p => (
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
              {payments.map(p => (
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

  const handleSavePlatformConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const upiId = formData.get('upiId') as string;
    const name = formData.get('name') as string;
    
    if (!upiId || !name) {
      toast.error('Both UPI ID and Name are required');
      return;
    }

    try {
      await setDoc(doc(db, 'platform_config', 'main'), {
        upiId,
        name,
        updatedAt: serverTimestamp()
      });
      toast.success('Platform payment configuration saved');
    } catch (error) {
      toast.error('Failed to save configuration');
    }
  };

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
              <Button type="submit" className="rounded-xl font-bold" disabled={isLoading}>
                Save Configuration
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
                <DialogContent>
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
                    <Button variant="outline" onClick={() => setIsResetDialogOpen(false)} className="rounded-xl font-bold">
                      Cancel
                    </Button>
                    <Button 
                      variant="destructive" 
                      onClick={handleResetDatabase}
                      disabled={resetConfirmationText.trim().toUpperCase() !== 'DELETE ALL'}
                      className="rounded-xl font-bold"
                    >
                      Delete Everything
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

  if (activeView === 'libraries') {
    return (
      <Card className="border-none shadow-xl">
        <CardHeader className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg font-bold">Libraries Management</CardTitle>
            <CardDescription>Detailed management of all library tenants</CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Button 
              onClick={handleGenerateMonthlyBills} 
              disabled={isLoading} 
              className="gap-2 rounded-xl h-10 w-full sm:w-auto px-6 font-bold shadow-lg hover:shadow-xl transition-all"
            >
              <Clock className="h-5 w-5" />
              {isLoading ? 'Generating...' : 'Generate Monthly Bills'}
            </Button>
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
           {/* Desktop Table View */}
           <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-slate-100">
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Library Name</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Director / Owner</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Seats</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLibraries.map((lib) => (
                    <TableRow key={lib.id} className="border-slate-100 hover:bg-slate-50/50">
                      <TableCell>
                        <div className="font-bold text-slate-900">{lib.name}</div>
                        <div className="text-xs text-slate-500">{lib.address}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-700">{lib.ownerName || 'N/A'}</div>
                        <div className="text-xs text-slate-500">{lib.ownerEmail || 'No Email'}</div>
                        <div className="text-xs text-slate-400">{lib.ownerPhone || 'No Phone'}</div>
                      </TableCell>
                      <TableCell className="font-medium">{lib.totalSeats}</TableCell>
                      <TableCell>
                        <Badge variant={lib.isActive ? 'default' : 'secondary'} className="rounded-full px-3 py-0.5 text-[10px] font-bold uppercase">
                          {lib.isActive ? 'Active' : 'Disabled'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right flex items-center justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="rounded-xl h-8 text-primary hover:bg-primary/5"
                          onClick={() => handleEditLibrary(lib)}
                        >
                          <Edit2 size={14} className="mr-1" /> Edit
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="rounded-xl h-8 text-slate-500 hover:bg-slate-50"
                          onClick={() => generateInvoice(lib)}
                        >
                          <FileText size={14} className="mr-1" /> Bill
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="rounded-xl h-8 text-[10px] font-bold"
                          onClick={() => toggleLibraryStatus(lib.id, lib.isActive)}
                        >
                          {lib.isActive ? 'Disable' : 'Enable'}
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
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Accordion Card View */}
            <div className="lg:hidden space-y-4">
              {filteredLibraries.map((lib) => (
                <div key={lib.id} className="border border-slate-100 rounded-2xl p-4 bg-white shadow-sm">
                  <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleExpandLibrary(lib.id)}>
                    <div>
                      <div className="font-bold text-slate-900">{lib.name}</div>
                      <Badge variant={lib.isActive ? 'default' : 'secondary'} className="rounded-full px-2 py-0 mt-1 text-[10px] font-bold uppercase">
                        {lib.isActive ? 'Active' : 'Disabled'}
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
                        <Button variant="ghost" size="sm" className="rounded-xl h-8 text-primary hover:bg-primary/5" onClick={() => handleEditLibrary(lib)}><Edit2 size={14} className="mr-1" /> Edit</Button>
                        <Button variant="ghost" size="sm" className="rounded-xl h-8 text-slate-500 hover:bg-slate-50" onClick={() => generateInvoice(lib)}><FileText size={14} className="mr-1" /> Bill</Button>
                        <Button variant="outline" size="sm" className="rounded-xl h-8 text-[10px] font-bold" onClick={() => toggleLibraryStatus(lib.id, lib.isActive)}>{lib.isActive ? 'Disable' : 'Enable'}</Button>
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
        </CardContent>
      </Card>
    );
  }

  return (
    <>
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
                  {pendingUsers.map(user => (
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
                        <Button size="sm" onClick={() => handleApproveAdmin(user.uid, user)} className="rounded-xl font-bold bg-green-600 hover:bg-green-700">Approve</Button>
                        <Button size="sm" variant="destructive" onClick={() => handleRejectAdmin(user.uid)} className="rounded-xl font-bold">Reject</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Accordion Card View */}
            <div className="lg:hidden space-y-4">
              {pendingUsers.map(user => (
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
                        <Button size="sm" onClick={() => handleApproveAdmin(user.uid, user)} className="rounded-xl font-bold bg-green-600 hover:bg-green-700">Approve</Button>
                        <Button size="sm" variant="destructive" onClick={() => handleRejectAdmin(user.uid)} className="rounded-xl font-bold">Reject</Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-none shadow-xl bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Active Libraries</CardTitle>
            <Building2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-card-foreground">{activeLibrariesCount}</div>
            <p className="mt-1 text-xs font-semibold text-primary">Total: {libraries.length}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-xl bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Global Active Students</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-card-foreground">{totalActiveStudents.toLocaleString()}</div>
            <p className="mt-1 text-xs text-muted-foreground">Across all libraries</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-xl bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Total Revenue</CardTitle>
            <IndianRupee className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-card-foreground">₹{(totalCollectedRevenue + totalPendingRevenue).toLocaleString()}</div>
            <p className="mt-1 text-xs text-muted-foreground">Collected + Pending</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Student Growth</CardTitle>
            <TrendingUp className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold">{studentGrowth > 0 ? '+' : ''}{studentGrowth.toFixed(1)}%</div>
            <p className="mt-1 text-xs font-semibold text-slate-400">Month over month</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-3">
          <Card className="border-none shadow-xl bg-primary text-primary-foreground">
            <CardHeader>
              <CardTitle className="text-xs font-bold uppercase tracking-wider opacity-80">Projected Monthly Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-extrabold">₹{new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(totalCollectedRevenue + totalPendingRevenue)}</div>
              <p className="mt-4 text-sm opacity-80 leading-relaxed">
                Platform fee for {totalActiveStudents} total active members across {activeLibrariesCount} libraries.
              </p>
            </CardContent>
          </Card>

          <Card className="border-none shadow-xl bg-card">
            <CardHeader>
              <CardTitle className="text-lg font-bold text-card-foreground">Capacity Distribution</CardTitle>
              <CardDescription>Seats per library</CardDescription>
            </CardHeader>
            <CardContent className="h-[200px] min-h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} tick={{fill: "var(--muted-foreground)"}} />
                  <YAxis fontSize={10} axisLine={false} tickLine={false} tick={{fill: "var(--muted-foreground)"}} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                  />
                  <Bar dataKey="seats" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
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
                    try {
                      await updateDoc(doc(db, 'invoices', invoiceToUpdate.id), { 
                        status: 'pending', 
                        transactionId: null, 
                        screenshotUrl: null 
                      });
                      toast.success('Payment Rejected. Invoice moved back to pending.');
                    } catch (e) {
                      toast.error('Failed to reject payment');
                    }
                  }
                  setInvoiceToUpdate(null);
                }}
                className="rounded-xl flex-1"
                disabled={isUpdatingStatus}
              >
                {invoiceToUpdate?.currentStatus === 'verifying' ? 'Reject Payment' : 'Cancel'}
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

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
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
                  <Label>Billing Mode</Label>
                  <Select value={editingLib.billingMode} onValueChange={v => setEditingLib({...editingLib, billingMode: v as 'free' | 'paid'})}>
                    <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="paid">Paid (Standard)</SelectItem>
                      <SelectItem value="free">Free Project</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Discount Type</Label>
                  <Select value={editingLib.discountType} onValueChange={v => setEditingLib({...editingLib, discountType: v as 'flat' | 'percent'})}>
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
    </div>
  );
}
