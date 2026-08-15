import type { Persistence } from 'firebase/auth';

declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: any): Persistence;
}

export type UserRole = 'super-admin' | 'library-admin' | 'library-staff' | 'student';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  phone?: string;
  role: UserRole;
  libraryId?: string;
  accountStatus: 'active' | 'inactive' | 'left' | 'suspended';
  approvalStatus: 'approved' | 'pending' | 'rejected';
  avatarUrl?: string;
  createdAt?: string;
  updatedAt?: string;
  memberships?: Record<string, { role: UserRole; status: string; libraryName: string }>;
}

export interface LibraryMembership {
  id: string;
  userId: string;
  libraryId: string;
  libraryName: string;
  role: UserRole;
  status: 'active' | 'suspended' | 'expired';
  joinedAt: string;
  seatId?: string;
  seatNumber?: string;
  permissions: string[];
}

export interface LibraryBranding {
  primaryColor?: string;
  accentColor?: string;
  logoUrl?: string;
  bannerUrl?: string;
  tagline?: string;
}

export interface Library {
  id: string;
  name: string;
  slug: string;
  code?: string;
  ownerUid: string;
  ownerEmail: string;
  status: 'active' | 'trial' | 'suspended' | 'expired';
  address?: string;
  phone?: string;
  email?: string;
  branding?: LibraryBranding;
  totalSeats?: number;
  createdAt?: string;
}

export interface Student {
  id: string;
  uid?: string;
  studentUid?: string;
  studentCustomId?: string;
  libraryId: string;
  name: string;
  email: string;
  phone: string;
  seatNumber?: string | number;
  shift?: string;
  status: 'active' | 'deactivated' | 'left' | 'left_library' | 'inactive';
  monthlyFee?: number;
  amount?: number;
  joinDate?: string;
  joiningDate?: string;
  dueDate?: string;
  expiryDate?: string;
  startDate?: string;
  endDate?: string;
  planName?: string;
  planType?: 'monthly' | 'weekly' | 'quarterly' | 'custom_date' | string;
  planDuration?: string;
  photoUrl?: string;
  slotStartTime?: string;
  slotEndTime?: string;
}

export interface AttendanceLog {
  id: string;
  libraryId: string;
  studentId: string;
  studentName?: string;
  dateStr?: string; // YYYY-MM-DD
  dateString?: string;
  checkInTime?: string | any;
  checkOutTime?: string | any;
  loginTime?: string | any;
  logoutTime?: string | any;
  durationMinutes?: number;
  status: 'active' | 'present' | 'absent' | 'completed';
  type?: string;
}

export interface Seat {
  id: string;
  libraryId: string;
  seatNumber: string;
  floor?: string;
  section?: string;
  isFlexi?: boolean;
  status: 'available' | 'occupied' | 'reserved' | 'maintenance';
  isOccupied?: boolean;
  assignedStudentId?: string;
  assignedStudentUid?: string;
  assignedStudentName?: string;
  shift?: string;
}

export interface Bill {
  id: string;
  libraryId: string;
  studentUid: string;
  studentId?: string;
  studentName?: string;
  billNumber?: string;
  amount: number;
  dueDate?: string | any;
  billingPeriod?: string;
  billingMonth?: string;
  status: 'unpaid' | 'pending' | 'paid' | 'overdue' | 'verifying' | 'rejected' | 'processing' | 'failed' | 'partially_paid';
  paidAt?: string | any;
  createdAt: string | any;
  transactionId?: string;
  rejectionReason?: string;
  razorpayOrderId?: string;
}

export interface StudentPayment {
  id: string;
  libraryId: string;
  studentId?: string;
  studentUid: string;
  amount: number;
  billId?: string;
  paymentMethod?: string;
  method?: string;
  transactionReference?: string;
  transactionId?: string;
  paymentStatus?: 'pending' | 'success' | 'paid' | 'failed';
  status?: 'paid' | 'pending' | 'verifying' | 'rejected' | 'processing' | 'failed';
  paidAt?: string | any;
  createdAt?: string | any;
  razorpayPaymentId?: string;
}

export type PaymentRecord = StudentPayment;

export interface Inquiry {
  id: string;
  libraryId: string;
  name: string;
  phone: string;
  email?: string;
  status: 'new' | 'contacted' | 'visited' | 'converted' | 'closed' | 'pending' | 'rejected';
  notes?: string;
  createdAt?: string | any;
  created_at?: string | any;
  updatedAt?: string | any;
  preferredShift?: string;
}

export interface NotificationItem {
  id: string;
  user_uid: string;
  libraryId: string;
  title: string;
  message: string;
  type: 'fee_due' | 'attendance' | 'seat_assigned' | 'bill' | 'reminder' | 'system' | 'payment' | 'general';
  read: boolean;
  createdAt?: string | any;
  created_at?: string | any;
  link?: string;
  targetId?: string;
}

export type AppNotification = NotificationItem;
export type LibraryNotification = NotificationItem;

export interface AuthSession {
  uid: string;
  email?: string;
  phone?: string;
  userProfile: UserProfile;
  libraryId: string | null;
  activeLibrary: Library | null;
  role: UserRole;
  permissions: string[];
  memberships: LibraryMembership[];
}
