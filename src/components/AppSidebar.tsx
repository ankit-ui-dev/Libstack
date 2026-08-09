import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  Mail,
  CreditCard,
  Shield,
  Clock,
  Library as LibraryIcon,
  Settings,
  Terminal,
  LogOut,
  X,
  Smartphone,
  Cpu,
  Armchair,
  User,
  MessageSquare
} from 'lucide-react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Library, UserProfile } from '../types';

interface AppSidebarProps {
  user: UserProfile;
  library: Library | null;
  activeView: string;
  onViewChange: (view: string) => void;
  pendingAdminsCount?: number;
  onLogout: () => void;
  onSwitchLibrary?: () => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function isStudentsActive(activeView: string): boolean {
  return ['students', 'seats', 'attendance', 'people', 'limit_exhaust', 'disabled_students', 'left_students', 'left_disabled_students'].includes(activeView);
}

export function isInquiriesActive(activeView: string): boolean {
  return ['followups', 'inquiries', 'inquiry_group'].includes(activeView);
}

export function isPaymentsActive(activeView: string): boolean {
  return ['payments', 'billing', 'expenses', 'platform_fees', 'platform_revenue'].includes(activeView);
}

export function isOfficeActive(activeView: string): boolean {
  return ['staff', 'settings', 'share_inquiry', 'access_links', 'office_group'].includes(activeView);
}

export function AppSidebar({
  user,
  library,
  activeView,
  onViewChange,
  pendingAdminsCount = 0,
  onLogout,
  onSwitchLibrary,
  isMobileOpen,
  onMobileClose,
}: AppSidebarProps) {
  const isSuperAdmin = user.role === 'super-admin';
  const isLibraryRole = user.role === 'library-admin' || user.role === 'library-staff';
  const isStudent = user.role === 'student';

  return (
    <>
      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onClick={onMobileClose}>
          <div className="absolute inset-y-0 left-0 w-64 bg-slate-900 p-6 text-slate-300 shadow-2xl flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                {library?.branding?.logoUrl ? (
                  <img src={library.branding.logoUrl} alt={library.name || 'Library Logo'} className="max-h-[35px] max-w-[35px] object-contain rounded-lg" />
                ) : (
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary font-bold text-white">L</div>
                )}
                <span className="text-lg font-bold tracking-tight text-white">{library?.name || 'LibStack'}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={onMobileClose} className="text-slate-400">
                <X className="h-5 w-5" />
              </Button>
            </div>

            <nav className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-1">
              <div
                onClick={() => {
                  onViewChange('dashboard');
                  if (onMobileClose) onMobileClose();
                }}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                  activeView === 'dashboard' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <LayoutDashboard size={20} />
                <span className="font-medium">{isSuperAdmin ? 'Dashboard' : 'Overview'}</span>
              </div>

              {isLibraryRole && (
                <>
                  <div
                    onClick={() => {
                      onViewChange('students');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      isStudentsActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Users size={20} />
                    <span className="font-medium">Students</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('inquiries');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      isInquiriesActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Mail size={20} />
                    <span className="font-medium">Inquiry & Sales</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('payments');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      isPaymentsActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <CreditCard size={20} />
                    <span className="font-medium">Billing & Payments</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('staff');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      isOfficeActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Shield size={20} />
                    <span className="font-medium">Office & Setup</span>
                  </div>
                </>
              )}

              {isStudent && (
                <>
                  <div
                    onClick={() => {
                      onViewChange('students');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      ['students', 'profile'].includes(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <User size={20} />
                    <span className="font-medium">My Profile</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('seats');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      activeView === 'seats' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Armchair size={20} />
                    <span className="font-medium">Seat Info</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('billing');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      activeView === 'billing' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <CreditCard size={20} />
                    <span className="font-medium">Billing & Payments</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('inquiries');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      isInquiriesActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <MessageSquare size={20} />
                    <span className="font-medium">Support & Inquiry</span>
                  </div>
                </>
              )}

              {isSuperAdmin && (
                <>
                  <div
                    onClick={() => {
                      onViewChange('approvals');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center justify-between rounded-xl px-4 py-3 transition-all ${
                      activeView === 'approvals' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Clock size={20} />
                      <span className="font-medium">Pending Registrations</span>
                    </div>
                    {pendingAdminsCount > 0 && (
                      <Badge className="bg-amber-500 text-white font-bold text-[10px] px-2 py-0.5 border-none">
                        {pendingAdminsCount} New
                      </Badge>
                    )}
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('libraries');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      activeView === 'libraries' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <LibraryIcon size={20} />
                    <span className="font-medium">Libraries</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('billing');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      activeView === 'billing' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <CreditCard size={20} />
                    <span className="font-medium">Global Billing</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('subscription_setup');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      activeView === 'subscription_setup' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Cpu size={20} />
                    <span className="font-medium">Subscription Setup</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('settings');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      activeView === 'settings' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Settings size={20} />
                    <span className="font-medium">Settings</span>
                  </div>

                  <div
                    onClick={() => {
                      onViewChange('logs');
                      if (onMobileClose) onMobileClose();
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                      activeView === 'logs' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Terminal size={20} />
                    <span className="font-medium">System Logs</span>
                  </div>
                </>
              )}
            </nav>

            <div className="mt-auto pt-4 border-t border-white/10 space-y-2">
              <Button variant="ghost" size="sm" onClick={onLogout} className="w-full justify-start gap-2 text-slate-400 hover:text-red-400 h-10 px-3 rounded-xl font-bold">
                <LogOut size={16} /> Sign Out
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden w-72 flex-col bg-slate-900 text-slate-300 lg:flex fixed inset-y-0 left-0 z-30 border-r border-slate-800 shadow-2xl transition-all duration-300 h-screen overflow-hidden">
        <div className="flex items-center gap-4 px-8 py-10">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-primary to-blue-600 rounded-[15px] blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
            {library?.branding?.logoUrl ? (
              <div className="relative h-12 w-12 overflow-hidden rounded-[15px] bg-white p-1 ring-1 ring-slate-800">
                <img src={library.branding.logoUrl} alt={library.name} className="h-full w-full object-contain" />
              </div>
            ) : (
              <div className="relative grid h-12 w-12 place-items-center rounded-[15px] bg-primary font-black text-white text-xl shadow-lg shadow-primary/20 ring-1 ring-white/10">
                {library?.name?.charAt(0) || 'L'}
              </div>
            )}
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-black tracking-tight text-white line-clamp-1">{library?.name || 'LibStack'}</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Premium Portal</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-4 overflow-y-auto custom-scrollbar">
          <div className="px-4 mb-4 mt-2">
            <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-4 px-2">Main Menu</p>
            <div
              onClick={() => onViewChange('dashboard')}
              className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                activeView === 'dashboard' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
              }`}
            >
              <LayoutDashboard size={18} className={activeView === 'dashboard' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
              <span className="font-semibold text-sm">{isSuperAdmin ? 'Global Stats' : 'Overview'}</span>
            </div>
          </div>

          {isLibraryRole && (
            <div className="px-4 py-2 space-y-1">
              <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-4 px-2">Library Management</p>

              <div
                onClick={() => onViewChange('students')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  isStudentsActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <Users size={18} className={isStudentsActive(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Students</span>
              </div>

              <div
                onClick={() => onViewChange('inquiries')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  isInquiriesActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <Mail size={18} className={isInquiriesActive(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Inquiry & Sales</span>
              </div>

              <div
                onClick={() => onViewChange('payments')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  isPaymentsActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <CreditCard size={18} className={isPaymentsActive(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Billing & Payments</span>
              </div>

              <div
                onClick={() => onViewChange('staff')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  isOfficeActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <Shield size={18} className={isOfficeActive(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Office & Setup</span>
              </div>
            </div>
          )}

          {isStudent && (
            <div className="px-4 py-2 space-y-1">
              <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-4 px-2">Student Portal</p>
              <div
                onClick={() => onViewChange('students')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  ['students', 'profile'].includes(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <User size={18} className={['students', 'profile'].includes(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">My Profile</span>
              </div>

              <div
                onClick={() => onViewChange('seats')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  activeView === 'seats' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <Armchair size={18} className={activeView === 'seats' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Seat Info</span>
              </div>

              <div
                onClick={() => onViewChange('billing')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  activeView === 'billing' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <CreditCard size={18} className={activeView === 'billing' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Billing & Payments</span>
              </div>

              <div
                onClick={() => onViewChange('inquiries')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  isInquiriesActive(activeView) ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <MessageSquare size={18} className={isInquiriesActive(activeView) ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Support & Inquiry</span>
              </div>
            </div>
          )}

          {isSuperAdmin && (
            <div className="px-4 py-2 space-y-1">
              <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-4 px-2">Network Control</p>
              <div
                onClick={() => onViewChange('approvals')}
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-4 py-3 transition-all duration-200 ${
                  activeView === 'approvals' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Clock size={18} className={activeView === 'approvals' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                  <span className="font-semibold text-sm">New Approvals</span>
                </div>
                {pendingAdminsCount > 0 && (
                  <Badge className="bg-amber-500 text-white font-bold text-[10px] px-2 py-0.5 border-none">
                    {pendingAdminsCount}
                  </Badge>
                )}
              </div>

              <div
                onClick={() => onViewChange('libraries')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  activeView === 'libraries' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <LibraryIcon size={18} className={activeView === 'libraries' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Managed Libraries</span>
              </div>

              <div
                onClick={() => onViewChange('billing')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  activeView === 'billing' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <CreditCard size={18} className={activeView === 'billing' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Global Billing</span>
              </div>

              <div
                onClick={() => onViewChange('subscription_setup')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  activeView === 'subscription_setup' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <Cpu size={18} className={activeView === 'subscription_setup' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Subscription Setup</span>
              </div>

              <div
                onClick={() => onViewChange('settings')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  activeView === 'settings' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <Settings size={18} className={activeView === 'settings' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">Admin Settings</span>
              </div>

              <div
                onClick={() => onViewChange('logs')}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                  activeView === 'logs' ? 'bg-primary text-white shadow-lg shadow-primary/30 translate-x-1' : 'hover:bg-white/5 hover:text-white'
                }`}
              >
                <Terminal size={18} className={activeView === 'logs' ? 'text-white' : 'text-slate-500 group-hover:text-primary'} />
                <span className="font-semibold text-sm">System Health</span>
              </div>
            </div>
          )}
        </nav>

        <div className="p-6 border-t border-slate-800 bg-slate-900/50 space-y-2">
          {onSwitchLibrary && (
            <div
              className="group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-2.5 transition-all duration-200 text-blue-400 hover:bg-blue-500/10 hover:text-blue-300"
              onClick={onSwitchLibrary}
            >
              <LibraryIcon size={18} />
              <span className="font-semibold text-xs">Switch Workspace</span>
            </div>
          )}
          <div
            className="group flex cursor-pointer items-center gap-3 rounded-xl px-4 py-2.5 transition-all duration-200 text-slate-400 hover:bg-red-500/10 hover:text-red-300"
            onClick={onLogout}
          >
            <LogOut size={18} />
            <span className="font-semibold text-xs">Sign Out</span>
          </div>
        </div>
      </aside>
    </>
  );
}
