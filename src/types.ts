export type UserRole = 'super-admin' | 'library-admin' | 'library-staff' | 'student';

export type InvitationStatus = 'pending' | 'delivered' | 'viewed' | 'accepted' | 'declined' | 'expired' | 'failed';

export interface Invitation {
  id: string;
  token: string;
  senderLibraryId: string;
  senderLibraryName: string;
  receiverUserUid?: string; // Optional if user doesn't exist yet, but here we only send to existing
  invitedMobile: string;
  invitedEmail: string;
  invitedRole: UserRole;
  status: InvitationStatus;
  deliveryChannels: ('whatsapp' | 'email' | 'sms')[];
  deliveryLogs: {
    status: InvitationStatus;
    timestamp: any;
    message?: string;
  }[];
  expiresAt: any;
  acceptedAt?: any;
  declinedAt?: any;
  createdAt: any;
  updatedAt: any;
}

export interface LibraryMembership {
  id: string;
  userId: string;
  libraryId: string;
  libraryName: string;
  role: UserRole;
  status: 'active' | 'transferred_out' | 'inactive' | 'suspended';
  joinedAt: any;
  transferredAt?: any;
  seatId?: string;
  seatNumber?: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  libraryId?: string;
  name?: string;
  phone?: string;
  approvalStatus?: 'pending' | 'approved' | 'rejected' | 'disabled'; // Legacy
  verificationStatus?: 'pending' | 'approved' | 'rejected';
  accountStatus?: 'active' | 'inactive' | 'suspended' | 'released';
  rejectionReason?: string;
  registrationDetails?: any;
  memberships?: {
    [libraryId: string]: {
      role: UserRole;
      status: string;
      libraryName: string;
    }
  };
}

export interface SubscriptionPlan {
  id: string; // 'micro' | 'standard' | 'growth' | 'enterprise' | 'custom' | string
  name: string;
  seatLimit: number; // e.g. 50, 100, 200, 999
  price: number; // in INR
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
  features?: string[];
  description?: string;
  isActive?: boolean;
  isCustom?: boolean;
}

export interface BillingDuration {
  id: string;
  name: string;
  months: number;
  discountPercent: number;
  isActive: boolean;
}

export interface Library {
  id: string;
  code: string; // Unique short code e.g. EDU001
  slug: string; // SEO friendly slug e.g. education-library
  name: string;
  address: string;
  totalSeats: number;
  extraSeats?: number;
  seatLayout?: any;
  isActive: boolean;
  verificationStatus?: 'pending' | 'approved' | 'rejected';
  accountStatus?: 'active' | 'inactive' | 'suspended' | 'closed';
  subscriptionPlanId?: string;
  subscriptionPlanName?: string;
  subscriptionPlan?: SubscriptionPlan;
  subscriptionStatus?: 'active' | 'payment_due' | 'grace_period' | 'overdue' | 'expired' | 'suspended' | 'closed';
  subscriptionStartDate?: any;
  subscriptionEndDate?: any;
  strictMode?: boolean; // true = Strict Mode, false = Grace Mode
  gracePeriodDays?: number;
  totalOutstanding?: number;
  nextBillingDate?: any;
  lastPaymentDate?: any;
  gracePeriodEnds?: any;
  rejectionReason?: string;
  billingMode?: 'free' | 'paid';
  perStudentMonthlyCharge?: number;
  defaultTheme?: string;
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
  branding?: {
    logoUrl?: string;
    shortName?: string;
    primaryColor: string;
    backgroundColorAccent: string;
    textColor: string;
    enableCustomTheme: boolean;
  };
}

export interface Invoice {
  id: string;
  libraryId: string;
  libraryName?: string;
  billingMonth: string; // e.g., "July 2026" or subscription billing period
  invoiceNumber: string; // e.g., "INV-2026-07-LIBID"
  subscriptionPlanId?: string;
  subscriptionPlanName?: string;
  planPrice?: number;
  seatLimit?: number;
  activeStudentCount?: number;
  costPerStudent?: number;
  billingCycle?: 'monthly' | 'quarterly' | 'yearly';
  totalAmount: number; // Subtotal
  discountAmount: number;
  gstPercentage?: number;
  gstAmount?: number;
  finalAmount: number; // Grand Total
  status: 'paid' | 'pending' | 'overdue' | 'verifying' | 'cancelled';
  paymentMethod?: string;
  transactionId?: string;
  screenshotUrl?: string;
  createdAt: any;
  updatedAt?: any;
  dueDate: any;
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
  status: 'active' | 'inactive' | 'expired';
  uid?: string;
  amount?: number;
  lastPayment?: any;
  lastBillingAutomation?: any;
}

export interface AttendanceLog {
  id: string;
  studentId: string;
  studentName?: string;
  libraryId: string;
  loginTime: any;
  logoutTime: any | null; 
  dateString: string; 
  status: 'active' | 'completed';
  durationMinutes?: number;
  type?: string;
  timestamp?: any;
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
  razorpayPaymentId?: string;
  transactionId?: string;
  screenshotUrl?: string;
  billId?: string;
  date?: any;
}

export interface Bill {
  id: string; 
  studentUid: string;
  libraryId: string;
  amount: number;
  status: 'pending' | 'paid' | 'verifying' | 'rejected';
  transactionId?: string;
  screenshotUrl?: string;
  dueDate?: any;
  createdAt: any;
  paidAt?: any;
  rejectionReason?: string;
  date?: any;
  billingMonth?: string;
  rejectionHistory?: {
    reason: string;
    date: any;
  }[];
}

export interface Inquiry {
  id: string;
  libraryId: string;
  name: string;
  phone: string;
  email?: string;
  source: string;
  createdAt: any;
  status: 'pending' | 'converted' | 'rejected' | 'closed';
  notes?: string;
  closingReason?: string;
  followUpDate?: any;
  history?: {
    date: any;
    comment: string;
    type: 'follow_up' | 'convert' | 'reject' | 'create';
  }[];
}

export interface AppNotification {
  id: string;
  user_uid: string;
  title: string;
  message: string;
  type: 'bill' | 'reminder' | 'system' | 'payment' | 'student' | 'inquiry' | 'follow_up' | 'platform_billing';
  read: boolean;
  created_at: any;
  link?: string;
  targetId?: string;
  imageUrl?: string;
  image?: string;
  image_url?: string;
  attachment?: string;
  avatar?: string;
  screenshotUrl?: string;
}

export interface OTPTracker {
  phone: string;
  count: number;
  lastRequest: any;
  expiry?: any;
}

export type SlotType = 'morning' | 'evening' | 'full_day';

export interface DiscountRequest {
  id: string;
  invoiceId: string;
  libraryId: string;
  type: 'flat' | 'percent';
  value: number;
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  requestAt: any;
  approvedAt?: any;
}

export interface Seat {
  id: string;
  libraryId: string;
  seatNumber: number;
  slot: SlotType;
  isOccupied: boolean;
  assignedStudentUid?: string;
}

export interface Expense {
  id: string;
  libraryId: string;
  label: string;
  amount: number;
  date: any;
  createdAt: any;
}

export interface SystemLog {
  id: string;
  libraryId?: string;
  libraryName?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  page: string;
  route?: string;
  component?: string;
  module: string;
  action: string;
  message: string;
  stack?: string;
  level: 'info' | 'warn' | 'error' | 'critical' | 'success';
  // API specific
  apiEndpoint?: string;
  httpMethod?: string;
  statusCode?: number;
  requestPayload?: any;
  responsePayload?: any;
  // Environment
  browser?: string;
  os?: string;
  device?: string;
  sessionId?: string;
  requestId?: string;
  timestamp: any;
  expireAt?: any;
  metadata?: any;
}
