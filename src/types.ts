export type UserRole = 'super-admin' | 'library-admin' | 'library-staff' | 'student';

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  libraryId?: string;
  name?: string;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  registrationDetails?: any;
}

export interface Library {
  id: string;
  name: string;
  address: string;
  totalSeats: number;
  extraSeats?: number;
  isActive: boolean;
  billingMode?: 'free' | 'paid';
  ownerUid: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  createdAt: any;
  discountValue?: number;
  discountType?: 'flat' | 'percent';
  gstNumber?: string;
  upiId?: string;
  paymentAccountName?: string;
  paymentMode?: 'manual' | 'automatic' | 'both';
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
}

export interface Invoice {
  id: string;
  libraryId: string;
  billingMonth: string; // e.g., "April 2026"
  activeStudentCount: number;
  costPerStudent: number; // ₹10
  totalAmount: number;
  discountAmount: number;
  finalAmount: number;
  status: 'paid' | 'pending' | 'verifying';
  transactionId?: string;
  screenshotUrl?: string;
  createdAt: any;
  updatedAt?: any;
  paidAt?: any;
  version?: number;
}

export interface Student {
  id: string;
  libraryId: string;
  studentCustomId?: string;
  name: string;
  email?: string;
  phone: string;
  seatNumber?: number;
  joiningDate: any;
  expiryDate: any;
  startDate?: any;
  endDate?: any;
  planDuration?: '6h' | '12h' | '24h';
  planType: 'monthly' | 'weekly' | 'quarterly' | 'custom_date';
  status: 'active' | 'expired' | 'pending';
  uid?: string;
  lastPayment?: any;
}

export interface AttendanceLog {
  id: string;
  studentId: string;
  libraryId: string;
  loginTime: any;
  logoutTime: any | null; // null means they are currently logged in
  dateString: string; // e.g. "2026-04-18" to help find today's log easily
  status: 'active' | 'completed';
  durationMinutes?: number;
}

export interface PaymentRecord {
  id: string;
  studentUid: string;
  libraryId: string;
  amount: number;
  method: 'manual' | 'automatic' | 'cash';
  status: 'paid' | 'pending' | 'verifying';
  paidAt?: any;
  createdAt: any;
  razorpayPaymentId?: string;
  transactionId?: string;
  screenshotUrl?: string;
  billId?: string;
}

export interface Bill {
  id: string; // bill_id
  studentUid: string;
  libraryId: string;
  amount: number;
  status: 'pending' | 'paid' | 'verifying';
  transactionId?: string;
  screenshotUrl?: string;
  dueDate?: any;
  createdAt: any;
  paidAt?: any;
}

export interface Inquiry {
  id: string;
  libraryId: string;
  name: string;
  phone: string;
  source: string;
  createdAt: any;
  status: 'pending' | 'converted' | 'cancelled';
  notes?: string;
  followUpDate?: any;
}

export interface AppNotification {
  id: string;
  user_uid: string;
  title: string;
  message: string;
  type: 'bill' | 'reminder' | 'system';
  read: boolean;
  created_at: any;
}

export type SlotType = 'morning' | 'evening' | 'full_day';

export interface Seat {
  id: string;
  libraryId: string;
  seatNumber: number;
  slot: SlotType;
  isOccupied: boolean;
  assignedStudentUid?: string;
}
