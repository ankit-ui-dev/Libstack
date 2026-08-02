import React from 'react';
import { Bell, CreditCard, Users, Mail, Clock, X, EyeIcon, Trash2, Info } from 'lucide-react';
import { Button } from './ui/button';
import { doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserProfile } from '../types';

export interface NotificationItem {
  id: string;
  user_uid?: string;
  title?: string;
  message?: string;
  type?: string;
  read?: boolean;
  url?: string;
  targetId?: string;
  billId?: string;
  inquiryId?: string;
  studentId?: string;
  libraryId?: string;
  imageUrl?: string;
  image?: string;
  image_url?: string;
  attachment?: string;
  avatar?: string;
  screenshotUrl?: string;
  created_at?: any;
}

interface NotificationsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  user: UserProfile;
  onNavigate: (view: string, targetId?: string) => void;
  onMarkAllRead: () => void;
  onLightboxImage?: (url: string) => void;
}

export function getNotificationRedirectView(n: NotificationItem, role: string): { view: string; targetId?: string } {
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
      title.includes('utr')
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
    if (notifType === 'seat' || title.includes('seat')) {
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

export function NotificationsPanel({
  isOpen,
  onClose,
  notifications,
  user,
  onNavigate,
  onMarkAllRead,
  onLightboxImage,
}: NotificationsPanelProps) {
  if (!isOpen) return null;

  const handleNotificationClick = async (n: NotificationItem) => {
    try {
      if (!n.read) {
        await updateDoc(doc(db, 'notifications', n.id), {
          read: true,
          read_at: serverTimestamp(),
        });
      }
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }

    onClose();

    const { view, targetId } = getNotificationRedirectView(n, user.role);
    onNavigate(view, targetId);
  };

  const handleDeleteNotification = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  const getIcon = (type?: string) => {
    const notifType = (type || '').toLowerCase();
    if (notifType === 'bill' || notifType === 'payment' || notifType === 'platform_billing') {
      return <CreditCard className="h-4 w-4 text-emerald-500" />;
    }
    if (notifType === 'student' || notifType === 'registration' || notifType === 'approval') {
      return <Users className="h-4 w-4 text-blue-500" />;
    }
    if (notifType === 'inquiry' || notifType === 'follow_up' || notifType === 'followup') {
      return <Info className="h-4 w-4 text-blue-500" />;
    }
    if (notifType === 'reminder') {
      return <Clock className="h-4 w-4 text-amber-500" />;
    }
    return <Bell className="h-4 w-4 text-primary" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/20 p-4 sm:p-6" onClick={onClose}>
      <div className="w-full max-w-sm rounded-1xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" /> Notifications
          </h3>
          <div className="flex items-center gap-2">
            {notifications.some((n) => !n.read) && (
              <Button variant="ghost" size="sm" onClick={onMarkAllRead} className="text-xs h-8 text-primary">
                Mark all read
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-20" />
              <p>No notifications yet</p>
            </div>
          ) : (
            notifications.map((n) => {
              const notifImg = n.imageUrl || n.image || n.image_url || n.attachment || n.avatar || n.screenshotUrl;
              const notifType = (n.type || '').toLowerCase();
              const isInquiry = notifType === 'inquiry' || notifType === 'follow_up' || notifType === 'followup';

              return (
                <div
                  key={n.id}
                  className={`p-4 rounded-xl border cursor-pointer transition shadow-xs ${
                    isInquiry
                      ? (n.read ? 'bg-blue-50/20 border-blue-100 hover:bg-blue-50/40 text-blue-900' : 'bg-blue-50/70 border-blue-200/80 hover:bg-blue-100/40 text-blue-950')
                      : (n.read ? 'bg-slate-50 border-slate-100 hover:bg-slate-100/50' : 'bg-primary/5 border-primary/20 hover:bg-primary/10')
                  }`}
                  onClick={() => handleNotificationClick(n)}
                >
                  <div className="flex items-start gap-2.5 mb-1.5">
                    <div className={`p-1.5 rounded-lg border shadow-xs flex-shrink-0 mt-0.5 ${
                      isInquiry ? 'bg-blue-50 border-blue-200' : 'bg-white border-slate-200/80'
                    }`}>
                      {getIcon(n.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className={`text-sm font-bold truncate ${
                          isInquiry 
                            ? (n.read ? 'text-blue-800/80' : 'text-blue-900') 
                            : (n.read ? 'text-slate-600' : 'text-slate-900')
                        }`}>{n.title}</h4>
                        {!n.read && (
                          <span className={`h-2 w-2 rounded-full flex-shrink-0 mt-1 shadow-xs ${
                            isInquiry ? 'bg-blue-500' : 'bg-primary'
                          }`}></span>
                        )}
                      </div>
                      <p className={`text-xs mt-0.5 leading-relaxed ${
                        isInquiry
                          ? (n.read ? 'text-blue-600 font-medium' : 'text-blue-800/90 font-semibold')
                          : (n.read ? 'text-slate-500 font-medium' : 'text-slate-800 font-semibold')
                      }`}>{n.message}</p>
                    </div>
                  </div>

                  {notifImg && (
                    <div
                      className="mt-2.5 relative group overflow-hidden rounded-xl border border-slate-200 bg-slate-900/5 cursor-zoom-in shadow-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onLightboxImage) onLightboxImage(notifImg);
                      }}
                    >
                      <img
                        src={notifImg}
                        alt={n.title || 'Notification Image'}
                        className="w-full max-h-44 object-contain bg-slate-900/10 rounded-xl transition duration-200 group-hover:scale-[1.02]"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold gap-1.5 rounded-xl backdrop-blur-xs">
                        <EyeIcon className="h-4 w-4" /> Click to enlarge
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-2.5 pt-1.5 border-t border-slate-100">
                    <p className={`text-[10px] font-semibold uppercase tracking-wider ${
                      isInquiry ? 'text-blue-400' : 'text-slate-400'
                    }`}>
                      {n.created_at?.toDate ? n.created_at.toDate().toLocaleString() : 'Just now'}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`h-6 w-6 hover:text-red-500 hover:bg-red-50 ${
                        isInquiry ? 'text-blue-400' : 'text-slate-400'
                      }`}
                      onClick={(e) => handleDeleteNotification(e, n.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
