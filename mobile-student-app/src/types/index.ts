export type UserRole = 'student';

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  libraryId?: string;
  name?: string;
  phone?: string;
  accountStatus?: 'active' | 'inactive' | 'suspended';
  photoURL?: string;
}

export interface StudentProfile {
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
  status: 'active' | 'inactive' | 'expired';
  uid?: string;
  amount?: number;
  lastPayment?: any;
}

export interface LibraryInfo {
  id: string;
  code: string;
  name: string;
  address: string;
  totalSeats: number;
  branding?: {
    logoUrl?: string;
    shortName?: string;
    primaryColor: string;
    backgroundColorAccent: string;
    textColor: string;
    enableCustomTheme: boolean;
  };
  ownerPhone?: string;
  ownerEmail?: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentUid?: string;
  studentName?: string;
  libraryId: string;
  loginTime: any;
  logoutTime: any | null;
  dateString: string;
  status: 'active' | 'completed';
  durationMinutes?: number;
}

export interface BillRecord {
  id: string;
  studentUid: string;
  libraryId: string;
  amount: number;
  status: 'pending' | 'paid' | 'verifying' | 'rejected';
  dueDate?: any;
  createdAt: any;
  paidAt?: any;
  billingMonth?: string;
  rejectionReason?: string;
  transactionId?: string;
  screenshotUrl?: string;
}

export interface PaymentRecord {
  id: string;
  studentUid: string;
  libraryId: string;
  amount: number;
  method: 'manual' | 'automatic' | 'cash';
  status: 'paid' | 'pending' | 'verifying' | 'rejected';
  paidAt?: any;
  createdAt: any;
  transactionId?: string;
  screenshotUrl?: string;
  billId?: string;
}

export interface AppNotification {
  id: string;
  user_uid: string;
  title: string;
  message: string;
  type: 'bill' | 'reminder' | 'system' | 'payment' | 'student';
  read: boolean;
  created_at: any;
}
