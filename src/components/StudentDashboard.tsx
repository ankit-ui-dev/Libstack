import { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, onSnapshot, query, where, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Student, UserProfile, AttendanceLog, Library, Bill } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { format } from 'date-fns';
import QRCode from 'react-qr-code';
import { QrCode as QrIcon, Armchair, CalendarCheck, Building2, CreditCard, IndianRupee, AlertCircle, CheckCircle2, Copy, ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from './ui/dialog';
import { toast } from 'sonner';
import { copyToClipboard } from '../lib/utils';

export function StudentDashboard({ user }: { user: UserProfile }) {
  const [student, setStudent] = useState<Student | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [payingBill, setPayingBill] = useState<Bill | null>(null);
  const [isPaymentSimulating, setIsPaymentSimulating] = useState(false);

  useEffect(() => {
    // Fetch student record specifically by checking their UID document match in the 'students' table
    const fetchStudent = async () => {
      try {
        const studentDoc = await getDoc(doc(db, 'students', user.uid));
        if (studentDoc.exists()) {
          const sData = { id: studentDoc.id, ...studentDoc.data() } as Student;
          setStudent(sData);
          
          // Fetch library info
          const lSnap = await getDoc(doc(db, 'libraries', sData.libraryId));
          if (lSnap.exists()) {
            setLibrary({ id: lSnap.id, ...lSnap.data() } as Library);
          }

          // Fetch attendance logs (realtime)
          const qA = query(collection(db, 'attendance_logs'), where('studentId', '==', sData.id));
          onSnapshot(qA, (aSnap) => {
            setAttendance(aSnap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceLog)));
          });

          // Fetch bills (realtime)
          const qB = query(collection(db, 'bills'), where('studentUid', '==', sData.id));
          onSnapshot(qB, (bSnap) => {
            setBills(bSnap.docs.map(d => ({ id: d.id, ...d.data() } as Bill)));
          });
        }
      } catch (error) {
        console.error("Error fetching student profile", error);
      }
    };
    fetchStudent();
  }, [user]);

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <QrIcon className="mb-4 h-12 w-12 text-slate-300" />
        <h2 className="text-xl font-semibold">Contact admin (not registered properly)</h2>
        <p className="max-w-xs text-slate-500 mt-2">No active record found attached strictly to this User UID.</p>
      </div>
    );
  }

  const daysRemaining = Math.ceil((student.expiryDate.toDate().getTime() - new Date().getTime()) / (1000 * 3600 * 24));
  const pendingBills = bills.filter(b => b.status === 'pending');

  const handleSimulatePayment = async () => {
    if (!payingBill) return;
    setIsPaymentSimulating(true);
    
    // Simulate payment delay
    setTimeout(async () => {
      try {
        // 1. Mark bill as paid
        await updateDoc(doc(db, 'bills', payingBill.id), {
          status: 'paid',
          paidAt: serverTimestamp()
        });
        
        // 2. Update student last payment
        await updateDoc(doc(db, 'students', student.id), {
          lastPayment: serverTimestamp()
        });

        toast.success(`Payment of ₹${payingBill.amount} successful!`);
        setPayingBill(null);
      } catch (error) {
        toast.error('Payment confirmation failed. Try again.');
      } finally {
        setIsPaymentSimulating(false);
      }
    }, 1500);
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
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-slate-100">
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Date</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Login</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Logout</TableHead>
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
                      <TableCell colSpan={4} className="h-32 text-center text-slate-400">
                        No attendance records found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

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
                      <h3 className="text-lg font-bold text-slate-900">Pending Bill</h3>
                      <p className="text-sm font-medium text-slate-600">
                        Amount Due: ₹{bill.amount} <br />
                        Date Generated: {bill.createdAt ? format(bill.createdAt.toDate(), 'MMM dd, yyyy') : '...'}
                      </p>
                    </div>
                    
                    <Dialog open={payingBill?.id === bill.id} onOpenChange={(open) => !open && setPayingBill(null)}>
                      <DialogTrigger asChild>
                        <Button onClick={() => setPayingBill(bill)} className="rounded-xl px-6 font-bold shadow-md bg-orange-500 hover:bg-orange-600 text-white">
                          Pay ₹{bill.amount}
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-md rounded-3xl">
                        <DialogHeader className="text-center pb-4">
                          <DialogTitle className="text-2xl font-bold">Pay via UPI</DialogTitle>
                          <DialogDescription>
                            {library?.upiId ? 'Scan the QR code below or tap to open your UPI app.' : 'Your library has not set up online payments. Please pay at the desk.'}
                          </DialogDescription>
                        </DialogHeader>
                        {library?.upiId ? (
                          <>
                            <div className="flex flex-col items-center justify-center p-6 space-y-6">
                              <div className="w-full space-y-4">
                                <Button 
                                  onClick={() => {
                                    const cleanName = (library.paymentAccountName || library.name).replace(/[^a-zA-Z0-9 ]/g, '').trim();
                                    const upiLink = `upi://pay?pa=${library.upiId}&pn=${encodeURIComponent(cleanName)}&am=${bill.amount}&cu=INR`;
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
                              </div>

                              <div className="bg-white p-4 rounded-3xl shadow-xl ring-8 ring-slate-50 border border-slate-100">
                                <QRCode 
                                  value={`upi://pay?pa=${library.upiId}&pn=${encodeURIComponent((library.paymentAccountName || library.name).replace(/[^a-zA-Z0-9 ]/g, '').trim())}&am=${bill.amount}&cu=INR`} 
                                  size={180} 
                                />
                              </div>

                              <div className="w-full bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center justify-between group">
                                <div className="overflow-hidden">
                                  <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">UPI ID</p>
                                  <p className="font-mono text-sm font-bold text-slate-600 truncate">{library.upiId}</p>
                                </div>
                                <Button 
                                  variant="ghost" 
                                  size="icon-sm" 
                                  className="rounded-xl hover:bg-white hover:shadow-sm"
                                  onClick={async () => {
                                    const success = await copyToClipboard(library.upiId);
                                    if (success) toast.success('UPI ID copied to clipboard');
                                  }}
                                >
                                  <Copy className="w-4 h-4 text-slate-400" />
                                </Button>
                              </div>
                            </div>
                            <DialogFooter className="bg-slate-50 rounded-b-3xl -mx-6 -mb-6 p-6 mt-2 flex-col sm:flex-col gap-3">
                                <p className="text-center text-[11px] text-slate-500 font-medium leading-relaxed">
                                  Once the payment is done in your UPI app, please click below to confirm. 
                                  <br/>Offline payment? Please pay at the library desk.
                                </p>
                                <Button 
                                  onClick={handleSimulatePayment} 
                                  disabled={isPaymentSimulating}
                                  className="w-full rounded-2xl h-14 font-extrabold text-base shadow-xl bg-slate-900 hover:bg-slate-800 text-white"
                                >
                                  {isPaymentSimulating ? (
                                    <span className="flex items-center gap-2">Processing...</span>
                                  ) : (
                                    <span className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-success" /> I have completed the payment</span>
                                  )}
                                </Button>
                            </DialogFooter>
                          </>
                        ) : (
                          <div className="flex flex-col items-center p-10 gap-4">
                            <AlertCircle className="w-12 h-12 text-orange-500" />
                            <p className="text-center font-medium text-slate-600">Online payments are currently disabled. Please contact the library administrator to pay your dues directly at the desk.</p>
                          </div>
                        )}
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
      </div>
    </div>
  );
}
