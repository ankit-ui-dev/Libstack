import { collection, addDoc, doc, updateDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { SubscriptionPlan, AppNotification } from '../types';

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'micro',
    name: 'Micro Library',
    seatLimit: 50,
    price: 499,
    billingCycle: 'monthly',
    features: ['Up to 50 Active Students', 'Attendance & Overtime Tracking', 'Seat Layout Manager', 'Inquiry Management'],
    isActive: true,
  },
  {
    id: 'standard',
    name: 'Standard',
    seatLimit: 100,
    price: 899,
    billingCycle: 'monthly',
    features: ['Up to 100 Active Students', 'Full Feature Access', 'Attendance & Overtime Alerts', 'Custom Reports'],
    isActive: true,
  },
  {
    id: 'growth',
    name: 'Growth Pro',
    seatLimit: 200,
    price: 1499,
    billingCycle: 'monthly',
    features: ['Up to 200 Active Students', 'Priority Support', 'Advanced Analytics', 'Unlimited Staff Accounts'],
    isActive: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    seatLimit: 999,
    price: 2999,
    billingCycle: 'monthly',
    features: ['Up to 999 Active Students', 'Dedicated Support', 'Custom Branding', 'SLA Guarantee'],
    isActive: true,
  },
  {
    id: 'custom',
    name: 'Custom Plan',
    seatLimit: 150,
    price: 1200,
    billingCycle: 'monthly',
    features: ['Custom Active Seat Capacity', 'Tailored Custom Pricing'],
    isActive: true,
    isCustom: true,
  },
];

export function getNotificationRedirectView(
  n: any,
  role: string
): { view: string; targetId?: string } {
  if (n.url) {
    const cleanedUrl = n.url.replace(/^\//, '').trim().toLowerCase();
    if (cleanedUrl && cleanedUrl !== 'dashboard' && cleanedUrl !== 'overview') {
      return { view: cleanedUrl, targetId: n.targetId };
    }
  }

  const notifType = (n.type || '').toLowerCase();
  const title = (n.title || '').toLowerCase();
  const message = (n.message || '').toLowerCase();

  if (role === 'super-admin') {
    if (
      notifType === 'bill' ||
      notifType === 'payment' ||
      notifType === 'platform_billing' ||
      title.includes('payment') ||
      title.includes('billing') ||
      title.includes('fee') ||
      title.includes('utr') ||
      title.includes('invoice')
    ) {
      return { view: 'billing', targetId: n.targetId || n.billId };
    } else if (notifType === 'library' || title.includes('library')) {
      return { view: 'libraries', targetId: n.targetId || n.libraryId };
    } else if (
      notifType === 'approval' ||
      notifType === 'registration' ||
      title.includes('approval') ||
      title.includes('register') ||
      title.includes('pending')
    ) {
      return { view: 'approvals', targetId: n.targetId };
    } else {
      return { view: 'dashboard' };
    }
  }

  if (role === 'library-admin' || role === 'library-staff') {
    // 1. Inquiry notifications
    if (
      notifType === 'inquiry' ||
      notifType === 'follow_up' ||
      notifType === 'followup' ||
      title.includes('inquiry') ||
      title.includes('follow-up') ||
      title.includes('call') ||
      message.includes('inquiry')
    ) {
      return { view: 'inquiries', targetId: n.targetId || n.inquiryId };
    }

    // 2. Payment notifications
    if (
      notifType === 'bill' ||
      notifType === 'payment' ||
      notifType === 'platform_billing' ||
      notifType === 'renewal' ||
      title.includes('payment') ||
      title.includes('bill') ||
      title.includes('fee') ||
      title.includes('utr') ||
      title.includes('renewal') ||
      title.includes('invoice') ||
      message.includes('payment')
    ) {
      return { view: 'payments', targetId: n.targetId || n.billId };
    }

    // 3. Student registration / Student notifications
    if (
      notifType === 'student' ||
      notifType === 'registration' ||
      notifType === 'approval' ||
      notifType === 'student_registration' ||
      title.includes('student') ||
      title.includes('register') ||
      title.includes('expiry') ||
      title.includes('member') ||
      title.includes('approval') ||
      title.includes('seat') ||
      message.includes('student') ||
      message.includes('registration')
    ) {
      return { view: 'students', targetId: n.targetId || n.studentId };
    }

    // 4. Staff notifications
    if (notifType === 'staff' || title.includes('staff') || title.includes('invite') || message.includes('staff')) {
      return { view: 'staff', targetId: n.targetId };
    }

    // 5. Seat notifications
    if (notifType === 'seat' || title.includes('seat layout')) {
      return { view: 'seats', targetId: n.targetId };
    }

    // 6. Attendance / Overtime notifications
    if (notifType === 'attendance' || notifType === 'overtime' || title.includes('attendance') || title.includes('overtime')) {
      return { view: 'attendance', targetId: n.targetId };
    }

    return { view: 'overview' };
  }

  return { view: 'overview' };
}

export interface SendNotificationParams {
  userUid: string;
  title: string;
  message: string;
  type?: string;
  url?: string;
  targetId?: string;
  libraryId?: string;
  imageUrl?: string;
}

export async function sendNotification(params: SendNotificationParams): Promise<string> {
  if (!params.libraryId) {
    console.error('sendNotification: libraryId is required');
    // We throw in dev to catch missing libraryIds early
    if (process.env.NODE_ENV !== 'production') {
      throw new Error('libraryId is required for notifications');
    }
  }

  try {
    const docRef = await addDoc(collection(db, 'notifications'), {
      user_uid: params.userUid,
      title: params.title,
      message: params.message,
      type: params.type || 'system',
      url: params.url || '',
      targetId: params.targetId || '',
      libraryId: params.libraryId || '',
      imageUrl: params.imageUrl || '',
      read: false,
      is_read: false, // For interface compatibility
      created_at: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Failed to send notification:', error);
    throw error;
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    const notifRef = doc(db, 'notifications', notificationId);
    await updateDoc(notifRef, {
      read: true,
      read_at: serverTimestamp(),
    });
  } catch (error) {
    console.error('Failed to mark notification read:', error);
  }
}

export async function markAllNotificationsRead(userUid: string): Promise<void> {
  try {
    const q = query(collection(db, 'notifications'), where('user_uid', '==', userUid), where('read', '==', false));
    const snap = await getDocs(q);
    const promises = snap.docs.map((d) =>
      updateDoc(doc(db, 'notifications', d.id), {
        read: true,
        read_at: serverTimestamp(),
      })
    );
    await Promise.all(promises);
  } catch (error) {
    console.error('Failed to mark all notifications read:', error);
  }
}
