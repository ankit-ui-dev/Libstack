import React from 'react';
import { Bell, CreditCard, Users, Mail, Clock, X, EyeIcon, Trash2, Info } from 'lucide-react';
import { Button } from './ui/button';
import { doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserProfile } from '../types';
import { getNotificationRedirectView, markNotificationRead } from '../services/notificationService';

export { getNotificationRedirectView };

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
      return <Mail className="h-4 w-4 text-indigo-600" />;
    }
    if (notifType === 'reminder') {
      return <Clock className="h-4 w-4 text-amber-500" />;
    }
    return <Bell className="h-4 w-4 text-primary" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/20 p-4 sm:p-6" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
          <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800">
            <Bell className="h-5 w-5 text-primary" /> Notifications
          </h3>
          <div className="flex items-center gap-2">
            {notifications.some((n) => !n.read) && (
              <Button variant="ghost" size="sm" onClick={onMarkAllRead} className="text-xs h-8 text-primary font-bold hover:bg-primary/10">
                Mark all read
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl" onClick={onClose}>
              <X className="h-4 w-4 text-slate-500" />
            </Button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-10 text-slate-400">
              <Bell className="h-10 w-10 mx-auto mb-2 opacity-20" />
              <p className="text-sm font-medium">No notifications yet</p>
            </div>
          ) : (
            notifications.map((n) => {
              const notifImg = n.imageUrl || n.image || n.image_url || n.attachment || n.avatar || n.screenshotUrl;
              const notifType = (n.type || '').toLowerCase();
              const isInquiry = notifType === 'inquiry' || notifType === 'follow_up' || notifType === 'followup';

              return (
                <div
                  key={n.id}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all duration-200 relative overflow-hidden ${
                    isInquiry
                      ? (n.read 
                          ? 'bg-slate-50/80 border-indigo-100 hover:bg-indigo-50/40 text-slate-800' 
                          : 'bg-gradient-to-br from-indigo-50/90 via-blue-50/60 to-purple-50/40 border-indigo-200/90 shadow-sm hover:shadow-md text-slate-900')
                      : (n.read 
                          ? 'bg-slate-50 border-slate-100 hover:bg-slate-100/60' 
                          : 'bg-primary/5 border-primary/20 hover:bg-primary/10')
                  }`}
                  onClick={() => handleNotificationClick(n)}
                >
                  {/* Left Highlight Accent Bar for Inquiry */}
                  {isInquiry && !n.read && (
                    <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-indigo-500 to-purple-600 rounded-l-2xl" />
                  )}

                  <div className="flex items-start gap-3 mb-1.5">
                    <div className={`p-2 rounded-xl border shadow-xs flex-shrink-0 mt-0.5 ${
                      isInquiry 
                        ? 'bg-indigo-100/80 border-indigo-200 text-indigo-700' 
                        : 'bg-white border-slate-200/80'
                    }`}>
                      {getIcon(n.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <div className="flex items-center gap-1.5 truncate">
                          {isInquiry && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase bg-indigo-600 text-white shadow-xs">
                              Inquiry
                            </span>
                          )}
                          <h4 className={`text-xs font-extrabold truncate ${
                            isInquiry 
                              ? (n.read ? 'text-indigo-900/80' : 'text-indigo-950') 
                              : (n.read ? 'text-slate-600' : 'text-slate-900')
                          }`}>{(n.title || '').replace(/^[\s📞\u{1F4DE}]+/u, '').trim()}</h4>
                        </div>
                        {!n.read && (
                          <span className={`h-2.5 w-2.5 rounded-full flex-shrink-0 shadow-xs ${
                            isInquiry ? 'bg-indigo-600 animate-pulse' : 'bg-primary'
                          }`}></span>
                        )}
                      </div>
                      <p className={`text-xs mt-1 leading-relaxed ${
                        isInquiry
                          ? (n.read ? 'text-slate-600 font-medium' : 'text-slate-800 font-semibold')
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

                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100/80">
                    <p className={`text-[10px] font-semibold uppercase tracking-wider ${
                      isInquiry ? 'text-indigo-500' : 'text-slate-400'
                    }`}>
                      {n.created_at?.toDate ? n.created_at.toDate().toLocaleString() : 'Just now'}
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className={`h-6 w-6 rounded-lg hover:text-red-500 hover:bg-red-50 ${
                          isInquiry ? 'text-indigo-400' : 'text-slate-400'
                        }`}
                        onClick={(e) => handleDeleteNotification(e, n.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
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
