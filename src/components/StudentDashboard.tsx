import { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, onSnapshot, query, where, doc, getDoc, updateDoc, serverTimestamp, addDoc, getDocs, writeBatch } from 'firebase/firestore';
import { Student, UserProfile, AttendanceLog, Library, Bill, PaymentRecord } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { format, differenceInMinutes } from 'date-fns';
import QRCode from 'react-qr-code';
import { QrCode as QrIcon, Armchair, CalendarCheck, Building2, CreditCard, IndianRupee, AlertCircle, CheckCircle2, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from './ui/dialog';
import { toast } from 'sonner';
import { copyToClipboard } from '../lib/utils';

export function StudentDashboard({ user }: { user: UserProfile }) {
  const [student, setStudent] = useState<Student | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [payingBill, setPayingBill] = useState<Bill | null>(null);
  const [transactionId, setTransactionId] = useState('');
  const [screenshot, setScreenshot] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'manual' | 'automatic' | null>(null);
  const [isPaymentSimulating, setIsPaymentSimulating] = useState(false);

  useEffect(() => {
    let unsubs: (() => void)[] = [];

    const fetchStudent = async () => {
      try {
        const studentDoc = await getDoc(doc(db, 'students', user.uid));
        if (studentDoc.exists()) {
          const sData = { id: studentDoc.id, ...studentDoc.data() } as Student;
          setStudent(sData);
          
          // Fetch library info (realtime) to detect payment mode changes
          if (sData.libraryId) {
            const unsubLib = onSnapshot(doc(db, 'libraries', sData.libraryId), (lSnap) => {
              if (lSnap.exists()) {
                setLibrary({ id: lSnap.id, ...lSnap.data() } as Library);
              }
            }, (err) => console.error("Library listener error:", err));
            unsubs.push(unsubLib);
          }

          // Fetch attendance logs (realtime)
          const qA = query(collection(db, 'attendance_logs'), where('studentId', '==', sData.id));
          const unsubA = onSnapshot(qA, (aSnap) => {
            setAttendance(aSnap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceLog)));
          }, (err) => console.error("Attendance listener error:", err));
          unsubs.push(unsubA);

          // Fetch bills (realtime)
          const qB = query(collection(db, 'bills'), where('studentUid', '==', sData.id));
          const unsubB = onSnapshot(qB, (bSnap) => {
            setBills(bSnap.docs.map(d => ({ id: d.id, ...d.data() } as Bill)));
          }, (err) => console.error("Bills listener error:", err));
          unsubs.push(unsubB);

          // Fetch payments (realtime)
          const qP = query(collection(db, 'student_payments'), where('studentUid', '==', sData.id));
          const unsubP = onSnapshot(qP, (pSnap) => {
            setPayments(pSnap.docs.map(d => ({ id: d.id, ...d.data() } as PaymentRecord)));
          }, (err) => console.error("Payments listener error:", err));
          unsubs.push(unsubP);
        }
      } catch (error) {
        console.error("Error fetching student profile", error);
      }
    };
    fetchStudent().catch(err => console.error("fetchStudent error in useEffect:", err));

    return () => {
      unsubs.forEach(unsub => unsub());
    };
  }, [user.uid]);

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <QrIcon className="mb-4 h-12 w-12 text-slate-300" />
        <h2 className="text-xl font-semibold">Contact admin (not registered properly)</h2>
        <p className="max-w-xs text-slate-500 mt-2">No active record found attached strictly to this User UID.</p>
      </div>
    );
  }

  const getExpiryDate = () => {
    if (!student.expiryDate) return null;
    if (typeof student.expiryDate.toDate === 'function') return student.expiryDate.toDate();
    return new Date(student.expiryDate);
  };

  const expiryDate = getExpiryDate();
  const daysRemaining = expiryDate ? Math.ceil((expiryDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24)) : 0;
  const pendingBills = bills.filter(b => b.status === 'pending' || b.status === 'rejected');
  const verifyingBills = bills.filter(b => b.status === 'verifying');

  const handleSubmitManualPayment = async () => {
    if (!payingBill) return;
    
    if (!transactionId.trim() && !screenshot) {
      toast.error('Please provide at least one proof: Transaction ID or Screenshot');
      return;
    }
    
    setIsPaymentSimulating(true);
    
    try {
      // 1. Fetch student_payments first to see if document exists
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

      // 2. Mark bill as verifying
      const billRef = doc(db, 'bills', payingBill.id);
      batch.update(billRef, {
        status: 'verifying',
        transactionId: transactionId.trim() || null,
        screenshotUrl: screenshot || null,
        updatedAt: serverTimestamp()
      });

      // 3. Mark student's paymentStatus as verifying
      const studentDocRef = doc(db, 'students', student.id);
      batch.update(studentDocRef, {
        paymentStatus: 'verifying'
      });

      // 4. Update or create student_payments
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

      // Commit the batch atomically
      await batch.commit();
      
      // 5. Notify library owner, admin and staff
      const notifyUuids = new Set<string>();
      
      // Add owner explicitly
      if (library?.ownerUid) {
        notifyUuids.add(library.ownerUid);
      }
      
      // Fetch all admins and staff for this library (filtering by role to satisfy security rules)
      if (library?.id) {
        try {
          const qAdmins = query(
            collection(db, 'users'), 
            where('libraryId', '==', library.id),
            where('role', 'in', ['library-admin', 'library-staff'])
          );
          const adminSnaps = await getDocs(qAdmins);
          adminSnaps.docs.forEach(d => {
            notifyUuids.add(d.id);
          });
        } catch (adminErr) {
          console.warn("Could not fetch admin list for notifications:", adminErr);
        }
      }
      
      // Notification details
      const notifData = {
        title: 'New Payment Verification',
        message: `${student.name} submitted ₹${payingBill.amount} for verification.`,
        type: 'bill',
        created_at: serverTimestamp(),
        read: false,
        billId: payingBill.id,
        targetId: payingBill.id,
        paymentId: finalPaymentRef.id
      };

      // Send notifications to collected UIDs
      const notifPromises = Array.from(notifyUuids).map(targetUid => 
        addDoc(collection(db, 'notifications'), {
          ...notifData,
          user_uid: targetUid
        })
      );

      // Also notify the student themselves for confirmation
      notifPromises.push(addDoc(collection(db, 'notifications'), {
        user_uid: student.id,
        title: 'Payment Submitted',
        message: `Your payment of ₹${payingBill.amount} is now under verification.`,
        type: 'bill',
        created_at: serverTimestamp(),
        read: false
      }));

      await Promise.allSettled(notifPromises);

      toast.success('Payment submitted successfully! Review pending with admin.');
      setPayingBill(null);
      setPaymentMethod(null);
      setTransactionId('');
      setScreenshot(null);
    } catch (error: any) {
      console.error("Submission error:", error);
      toast.error('Submission failed. ' + (error.message?.includes('permission') ? 'Insufficient permissions' : 'Try again.'));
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
      amount: payingBill.amount * 100, // in paise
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

          // Create or update payment record in student_payments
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
          
          await updateDoc(doc(db, 'students', student.id), {
            lastPayment: serverTimestamp(),
            paymentStatus: 'paid',
            status: 'active'
          });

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
        email: student.email,
        contact: student.phone
      },
      theme: {
        color: "#0f172a"
      }
    };

    const rzp = new (window as any).Razorpay(options);
    rzp.open();
  };

  return (
    <div className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-1">
          <Card className="overflow-hidden border-none shadow-2xl">
            <CardHeader className="bg-primary p-8 text-center text-white">
              <CardTitle className="text-xl font-bold">Your Entry Pass</CardTitle>
              <CardDescription className="text-white/80">Scan this at the library entrance</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center p-10">
              <div className="rounded-3xl bg-white p-6 shadow-xl ring-4 ring-slate-50">
                <QRCode value={user.uid} size={200} />
              </div>
              <div className="mt-8 text-center">
                <p className="text-sm font-bold uppercase tracking-widest text-slate-400">Student ID</p>
                <p className="text-lg font-mono font-bold text-slate-900">{user.uid.slice(0, 8).toUpperCase()}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-xl bg-gradient-to-br from-slate-900 to-slate-800 text-white">
            <CardHeader>
              <CardTitle className="text-xs font-bold uppercase tracking-wider opacity-60">Membership Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-3xl font-extrabold">{student.status === 'active' ? 'Active' : 'Expired'}</p>
                  <p className="mt-1 text-sm opacity-60">Valid until {format(student.expiryDate.toDate(), 'MMM dd, yyyy')}</p>
                </div>
                <div className={`grid h-12 w-12 place-items-center rounded-2xl ${student.status === 'active' ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'}`}>
                  {student.status === 'active' ? <CalendarCheck size={24} /> : <AlertCircle size={24} />}
                </div>
              </div>
              {student.status === 'active' && (
                <div className="mt-6">
                  <div className="flex justify-between text-xs font-bold uppercase tracking-wider opacity-60 mb-2">
                    <span>Days Remaining</span>
                    <span>{daysRemaining} Days</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div 
                      className="h-full bg-primary transition-all" 
                      style={{ width: `${Math.min(100, (daysRemaining / 30) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-8 lg:col-span-2">
          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Last Payment</CardTitle>
                <CreditCard className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-slate-900">
                  {student.lastPayment ? format(student.lastPayment.toDate(), 'MMM dd, yyyy') : 'No Record'}
                </div>
                <p className="mt-1 text-sm font-medium text-slate-500">Most recent transaction</p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Assigned Seat</CardTitle>
                <Armchair className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-4xl font-extrabold">#{student.seatNumber}</div>
                <p className="mt-1 text-sm font-medium text-slate-500">Fixed seat allocation</p>
              </CardContent>
            </Card>
            {library && (
              <Card className="border-none shadow-xl">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Library</CardTitle>
                  <Building2 className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold text-slate-900 truncate">{library.name}</div>
                  <p className="mt-1 text-sm font-medium text-slate-500 truncate">{library.address}</p>
                </CardContent>
              </Card>
            )}
          </div>

          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold">Recent Attendance</CardTitle>
                <CardDescription>Your check-in/out history</CardDescription>
              </div>
              <CalendarCheck className="h-5 w-5 text-slate-300" />
            </CardHeader>
            <CardContent>
              {/* Desktop Table View */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Date</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Login</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Logout</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Duration</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendance.sort((a, b) => {
                      const timeA = a.loginTime?.toDate?.()?.getTime() || (typeof a.loginTime === 'string' ? new Date(a.loginTime).getTime() : 0);
                      const timeB = b.loginTime?.toDate?.()?.getTime() || (typeof b.loginTime === 'string' ? new Date(b.loginTime).getTime() : 0);
                      return timeB - timeA;
                    }).map((log) => {
                      const loginDate = log.loginTime?.toDate?.() || (typeof log.loginTime === 'string' ? new Date(log.loginTime) : null);
                      const logoutDate = log.logoutTime?.toDate?.() || (typeof log.logoutTime === 'string' ? new Date(log.logoutTime) : null);
                      
                      return (
                      <TableRow key={log.id} className="border-slate-100 hover:bg-slate-50/50">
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
                          <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                            log.status === 'active' ? 'bg-primary-light text-primary border-primary/10' : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}>
                            {log.status === 'active' ? 'Active' : 'Completed'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                      );
                    })}
                    {attendance.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="h-32 text-center text-slate-400">
                          No attendance records found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="lg:hidden space-y-4">
                {attendance.sort((a, b) => {
                  const timeA = a.loginTime?.toDate?.()?.getTime() || 0;
                  const timeB = b.loginTime?.toDate?.()?.getTime() || 0;
                  return timeB - timeA;
                }).map((log) => {
                  const loginDate = log.loginTime?.toDate?.() || null;
                  const logoutDate = log.logoutTime?.toDate?.() || null;
                  return (
                    <div key={log.id} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex justify-between items-center mb-2">
                        <p className="font-bold">{loginDate ? format(loginDate, 'MMM dd, yyyy') : '...'}</p>
                        <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                            log.status === 'active' ? 'bg-primary-light text-primary border-primary/10' : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}>
                            {log.status === 'active' ? 'Active' : 'Completed'}
                        </Badge>
                      </div>
                      <div className="flex gap-4 text-xs text-slate-600">
                        <span>Login: <span className="font-medium text-slate-900">{loginDate ? format(loginDate, 'hh:mm a') : '...'}</span></span>
                        <span>Logout: <span className="font-medium text-slate-900">{logoutDate ? format(logoutDate, 'hh:mm a') : '--'}</span></span>
                      </div>
                      {log.durationMinutes ? (
                        <p className="text-xs text-slate-600 mt-1">Duration: <span className="font-medium text-slate-900">{log.durationMinutes} mins</span></p>
                      ) : loginDate ? (
                        <p className="text-xs text-slate-600 mt-1">Duration: <span className="font-medium text-primary font-bold">{differenceInMinutes(new Date(), loginDate)} mins (Live)</span></p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {verifyingBills.length > 0 && (
            <div className="space-y-4">
              {verifyingBills.map(bill => (
                <Card key={bill.id} className="border-none shadow-xl bg-blue-50 border border-blue-100 overflow-hidden">
                  <div className="bg-blue-500 h-1 w-full" />
                  <CardContent className="flex items-center gap-6 p-8">
                    <div className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-100 text-blue-600 shadow-sm border border-blue-200">
                      <ShieldCheck size={28} />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-slate-900">Waiting for Verification</h3>
                      <p className="text-sm font-medium text-slate-600">
                        Amount: ₹{bill.amount} <br />
                        Reference ID: <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-1 py-0.5 rounded">{bill.id.substring(0, 8)}</span> <br />
                        Transaction ID: {bill.transactionId || '--'}
                      </p>
                    </div>
                    <Badge className="bg-blue-500/10 text-blue-600 border-none px-4 py-2 rounded-xl font-bold uppercase tracking-wider">
                      Pending Admin Review
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {pendingBills.length > 0 ? (
            <div className="space-y-4">
              {pendingBills.map(bill => (
                <Card key={bill.id} className="border-none shadow-xl bg-orange-50 border border-orange-100 overflow-hidden">
                  <div className="bg-orange-500 h-1 w-full" />
                  <CardContent className="flex items-center gap-6 p-8">
                    <div className="grid h-14 w-14 place-items-center rounded-2xl bg-orange-100 text-orange-600 shadow-sm border border-orange-200">
                      <IndianRupee size={28} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-900">{bill.status === 'rejected' ? 'Payment Rejected' : 'Pending Bill'}</h3>
                        {bill.status === 'rejected' && <Badge className="bg-red-500 text-white border-none">Action Required</Badge>}
                      </div>
                      <p className="text-sm font-medium text-slate-600">
                        Amount Due: ₹{bill.amount} <br />
                        Reference ID: <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-1 py-0.5 rounded">{bill.id.substring(0, 8)}</span> <br />
                        {bill.status === 'rejected' ? (
                          <div className="mt-1 space-y-1">
                            <span className="text-red-500 font-bold block">Payment Rejected</span>
                            {bill.rejectionReason && (
                              <p className="text-xs font-medium text-red-600 bg-red-50 p-2 rounded-lg border border-red-100">
                                <span className="font-bold">Reason:</span> {bill.rejectionReason}
                              </p>
                            )}
                            <p className="text-[10px] text-slate-500 italic">Please re-verify your transaction or pay again.</p>
                          </div>
                        ) : (
                          `Date Generated: ${bill.createdAt ? format(bill.createdAt.toDate(), 'MMM dd, yyyy') : '...'}`
                        )}
                      </p>
                    </div>
                    
                    <Dialog open={payingBill?.id === bill.id} onOpenChange={(open) => { if(!open) { setPayingBill(null); setPaymentMethod(null); } }}>
                      <DialogTrigger render={
                         <Button onClick={() => setPayingBill(bill)} className={`rounded-xl px-6 font-bold shadow-md ${bill.status === 'rejected' ? 'bg-red-500 hover:bg-red-600' : 'bg-orange-500 hover:bg-orange-600'} text-white`}>
                           {bill.status === 'rejected' ? 'Pay / Re-verify' : 'Pay Now'}
                         </Button>
                       } />
                       <DialogContent className="sm:max-w-md rounded-3xl p-0 overflow-hidden">
                         <div className="max-h-[85vh] overflow-y-auto p-6">
                          <DialogHeader className="text-center pb-4">
                            <DialogTitle className="text-2xl font-bold">{payingBill?.status === 'rejected' ? 'Retry Payment' : 'Select Payment Method'}</DialogTitle>
                            <DialogDescription>
                              {payingBill?.status === 'rejected' ? 
                                (
                                  <div className="space-y-2">
                                    <p className="text-red-500 font-bold uppercase text-[10px] tracking-widest">Action Required</p>
                                    <p>Your previous proof was rejected. Please re-submit correctly.</p>
                                    {payingBill.rejectionReason && (
                                      <p className="text-xs p-2 bg-red-50 text-red-700 rounded-lg border border-red-100 italic">
                                        Admin Reason: "{payingBill.rejectionReason}"
                                      </p>
                                    )}
                                  </div>
                                ) : 
                                `Choose how you would like to pay ₹${payingBill?.amount}`
                              }
                            </DialogDescription>
                            {payingBill?.status === 'rejected' && (
                              <div className="mt-4 p-4 bg-red-50 rounded-2xl border border-red-100 text-left">
                                <p className="text-xs font-bold text-red-700 uppercase tracking-wider mb-2">Options Available:</p>
                                <ul className="text-xs text-red-600 space-y-1 list-disc pl-4 font-medium">
                                  <li>Re-submit Transaction ID / Screenshot</li>
                                  <li>Contact admin for manual walk-in verification</li>
                                  <li>Retry payment via Online / UPI</li>
                                </ul>
                              </div>
                            )}
                          </DialogHeader>

                          {!paymentMethod ? (
                           <div className="grid gap-4 p-4">
                             {/* Manual UPI selection */}
                             {library?.paymentMode !== 'automatic' && (
                                <Button 
                                  variant="outline"
                                  onClick={() => setPaymentMethod('manual')}
                                  className="h-auto p-6 rounded-2xl flex flex-col items-center gap-2 border-2 hover:border-primary hover:bg-primary/5 transition-all w-full"
                                >
                                  <QrIcon className="h-8 w-8 text-primary" />
                                  <div className="text-center">
                                    <div className="font-bold text-slate-800">Scanner / UPI ID</div>
                                    <div className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Manual Confirmation</div>
                                  </div>
                                </Button>
                             )}

                             {/* Automatic Razorpay selection: Show if keys are set OR mode is automatic/both */}
                             {(library?.razorpayKeyId || library?.paymentMode === 'automatic' || library?.paymentMode === 'both') && (
                                <Button 
                                  variant="outline"
                                  onClick={() => {
                                    if (!library?.razorpayKeyId) {
                                      toast.error('Automatic payment keys not configured by admin');
                                      return;
                                    }
                                    if (typeof (window as any).Razorpay === 'undefined') {
                                      toast.error('Razorpay SDK still loading... Please wait.');
                                      return;
                                    }
                                    handleRazorpayPayment();
                                  }}
                                  className="h-auto p-6 rounded-2xl flex flex-col items-center gap-2 border-2 border-primary/20 hover:border-primary hover:bg-primary/5 transition-all text-primary w-full"
                                >
                                  <ShieldCheck className="h-8 w-8 text-primary" />
                                  <div className="text-center">
                                    <div className="font-bold">Pay Online (Razorpay)</div>
                                    <div className="text-[10px] uppercase tracking-wider font-bold">Instant Confirmation</div>
                                  </div>
                                </Button>
                             )}
                           </div>
                         ) : (
                           paymentMethod === 'manual' ? (
                           <>
                             <div className="flex flex-col items-center justify-center p-6 space-y-6">
                               <div className="w-full space-y-4">
                                 {library?.upiId ? (
                                   <>
                                     <Button 
                                       onClick={() => {
                                         const cleanName = (library.paymentAccountName || library.name).replace(/[^a-zA-Z0-9 ]/g, '').trim();
                                         const upiLink = `upi://pay?pa=${library.upiId}&pn=${encodeURIComponent(cleanName)}&am=${payingBill?.amount || bill.amount}&cu=INR`;
                                         window.location.href = upiLink;
                                         toast.info('Opening UPI app...');
                                       }}
                                       className="w-full flex items-center justify-center gap-3 p-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-bold transition-all shadow-lg shadow-primary/20 group h-auto py-4"
                                     >
                                       <ExternalLink className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                       Pay Now (Open UPI App)
                                     </Button>

                                     <div className="relative py-2">
                                       <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-100" /></div>
                                       <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-4 text-slate-400 font-bold tracking-widest">or scan QR</span></div>
                                     </div>

                                     <div className="flex justify-center">
                                       <div className="bg-white p-4 rounded-3xl shadow-xl ring-8 ring-slate-50 border border-slate-100">
                                         <QRCode 
                                           value={`upi://pay?pa=${library.upiId}&pn=${encodeURIComponent((library.paymentAccountName || library.name).replace(/[^a-zA-Z0-9 ]/g, '').trim())}&am=${payingBill?.amount || bill.amount}&cu=INR`} 
                                           size={180} 
                                         />
                                       </div>
                                     </div>

                                     <div className="w-full bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center justify-between group">
                                       <div className="overflow-hidden">
                                         <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">UPI ID</p>
                                         <p className="font-mono text-sm font-bold text-slate-600 truncate">{library.upiId}</p>
                                       </div>
                                       <Button 
                                         variant="ghost" 
                                         size="icon" 
                                         className="rounded-xl hover:bg-white hover:shadow-sm h-8 w-8"
                                         onClick={async () => {
                                           try {
                                             const success = await copyToClipboard(library.upiId);
                                             if (success) toast.success('UPI ID copied to clipboard');
                                           } catch (err) {
                                             console.error("Copy error:", err);
                                           }
                                         }}
                                       >
                                         <Copy className="w-4 h-4 text-slate-400" />
                                       </Button>
                                     </div>
                                   </>
                                 ) : (
                                   <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                                     <p className="text-xs font-medium text-slate-600">Please pay ₹{payingBill?.amount || bill.amount} manually and submit the transaction reference details below for verification.</p>
                                   </div>
                                 )}
                               </div>
                               <Button variant="link" size="sm" onClick={() => setPaymentMethod(null)} className="text-slate-400 text-[10px] uppercase font-bold">← Back to methods</Button>
                               
                                 <div className="w-full space-y-4 px-2 pt-4">
                                   <div className="space-y-2">
                                     <Label htmlFor="transactionId" className="text-sm font-bold text-slate-700">Transaction ID / UTR Number</Label>
                                     <Input 
                                       id="transactionId"
                                       placeholder="e.g. 123456789012"
                                       value={transactionId}
                                       onChange={(e) => setTransactionId(e.target.value)}
                                       className="rounded-xl border-slate-200"
                                     />
                                   </div>
                                   <div className="space-y-2">
                                     <Label htmlFor="screenshot" className="text-sm font-bold text-slate-700">Payment Screenshot (Optional if ID provided)</Label>
                                     <Input 
                                       id="screenshot"
                                       type="file"
                                       accept="image/*"
                                       onChange={(e) => {
                                         const file = e.target.files?.[0];
                                         if (file) {
                                           const reader = new FileReader();
                                           reader.onloadend = () => {
                                             const img = new Image();
                                             img.onload = () => {
                                                const canvas = document.createElement('canvas');
                                                const MAX_WIDTH = 800;
                                                const MAX_HEIGHT = 800;
                                                let width = img.width;
                                                let height = img.height;

                                                if (width > height) {
                                                  if (width > MAX_WIDTH) {
                                                    height *= MAX_WIDTH / width;
                                                    width = MAX_WIDTH;
                                                  }
                                                } else {
                                                  if (height > MAX_HEIGHT) {
                                                    width *= MAX_HEIGHT / height;
                                                    height = MAX_HEIGHT;
                                                  }
                                                }
                                                canvas.width = width;
                                                canvas.height = height;
                                                const ctx = canvas.getContext('2d');
                                                if (ctx) {
                                                  ctx.drawImage(img, 0, 0, width, height);
                                                  setScreenshot(canvas.toDataURL('image/jpeg', 0.6));
                                                }
                                             };
                                             img.src = reader.result as string;
                                           };
                                           reader.readAsDataURL(file);
                                         }
                                       }}
                                       className="rounded-xl border-slate-200 cursor-pointer"
                                     />
                                     {screenshot && (
                                       <p className="text-[10px] text-success font-bold mt-1">Image selected successfully!</p>
                                     )}
                                   </div>
                                 </div>
                               </div>

                             <DialogFooter className="bg-slate-50 rounded-b-3xl -mx-6 -mb-6 p-6 mt-2 flex-col sm:flex-col gap-3">
                                 <p className="text-center text-[11px] text-slate-500 font-medium leading-relaxed">
                                   Once you provide the transaction details, the admin will verify and mark your payment as completed.
                                 </p>
                                 <Button 
                                   onClick={handleSubmitManualPayment} 
                                   disabled={isPaymentSimulating}
                                   className="w-full rounded-2xl h-14 font-extrabold text-base shadow-xl bg-slate-900 hover:bg-slate-800 text-white"
                                 >
                                   {isPaymentSimulating ? (
                                     <span className="flex items-center gap-2">Submitting...</span>
                                   ) : (
                                     <span className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-success" /> Confirm and Submit</span>
                                   )}
                                 </Button>
                             </DialogFooter>
                           </>
                           ) : (
                            <div className="flex flex-col items-center p-10 gap-4">
                              <AlertCircle className="w-12 h-12 text-orange-500" />
                              <p className="text-center font-medium text-slate-600">Online payments are currently disabled. Please contact the library administrator to pay your dues directly at the desk.</p>
                              <Button variant="link" size="sm" onClick={() => setPaymentMethod(null)}>Back</Button>
                            </div>
                           )
                         )}
                       </div>
                      </DialogContent>
                    </Dialog>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border-none shadow-xl bg-success/5 border 2 border-success/10">
              <CardContent className="flex items-center gap-6 p-8">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-success text-white shadow-lg">
                  <CheckCircle2 size={28} />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-slate-900">All caught up!</h3>
                  <p className="text-sm font-medium text-slate-600">You have no pending bills. Your next renewal is on {student.expiryDate ? format(student.expiryDate.toDate(), 'MMM dd') : '...'}.</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-3">
          <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/10 rounded-xl">
                  <CalendarCheck className="h-5 w-5 text-indigo-500" />
                </div>
                <div>
                  <CardTitle className="text-lg">Payment History</CardTitle>
                  <CardDescription>Records of your previous transactions</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 sm:p-6">
              <div className="hidden lg:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="font-bold text-slate-500 uppercase text-[10px] tracking-wider pl-6">Date</TableHead>
                      <TableHead className="font-bold text-slate-500 uppercase text-[10px] tracking-wider">Amount</TableHead>
                      <TableHead className="font-bold text-slate-500 uppercase text-[10px] tracking-wider">Method</TableHead>
                      <TableHead className="font-bold text-slate-500 uppercase text-[10px] tracking-wider">Status</TableHead>
                      <TableHead className="font-bold text-slate-500 uppercase text-[10px] tracking-wider pr-6">Ref ID</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)).map((payment) => (
                      <TableRow key={payment.id} className="hover:bg-slate-50/50 transition-colors border-slate-50">
                        <TableCell className="font-medium text-slate-600 pl-6">
                          {payment.createdAt ? format(payment.createdAt.toDate(), 'MMM dd, yyyy') : '--'}
                        </TableCell>
                        <TableCell className="font-bold text-slate-900">₹{payment.amount}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="rounded-lg text-[10px] uppercase border-slate-200">
                            {payment.method}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge className={`border-none text-[10px] uppercase font-bold ${
                            payment.status === 'paid' ? 'bg-success/10 text-success' : 
                            payment.status === 'verifying' ? 'bg-blue-500/10 text-blue-600' : 
                            'bg-orange-500/10 text-orange-600'
                          }`}>
                            {payment.status === 'verifying' ? 'Waiting for Verification' : payment.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-slate-400 font-mono text-[10px] pr-6">
                          {payment.billId?.substring(0, 8) || payment.id.substring(0, 8)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {payments.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-slate-400 font-medium">
                          No payment records found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="lg:hidden grid gap-3 p-4">
                {payments.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)).map((payment) => (
                  <div key={payment.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">
                          ₹{payment.amount}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {payment.createdAt ? format(payment.createdAt.toDate(), 'MMM dd, yyyy') : '--'}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge variant="outline" className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider border-none ${
                          payment.status === 'paid' ? 'bg-success/10 text-success' :
                          payment.status === 'verifying' ? 'bg-blue-100 text-blue-700' :
                          'bg-orange-100 text-orange-700'
                        }`}>
                          {payment.status === 'verifying' ? 'Waiting for Verification' : payment.status}
                        </Badge>
                        <Badge variant="outline" className="capitalize text-[8px] bg-slate-50 text-slate-500 border-none font-bold">
                          {payment.method}
                        </Badge>
                      </div>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 text-[10px] font-mono text-slate-500 break-all">
                      <span className="font-bold uppercase tracking-wider text-[8px] mr-1 block text-slate-400">Ref ID</span>
                      {payment.billId?.substring(0, 8) || payment.id.substring(0, 8)}
                    </div>
                  </div>
                ))}
                {payments.length === 0 && (
                  <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-100">
                    <p className="text-sm">No payment records found.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
