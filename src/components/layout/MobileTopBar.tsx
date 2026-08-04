import React from 'react';
import { Menu, Bell } from 'lucide-react';
import { Button } from '../ui/button';
import { UserProfile } from '../../types';

interface MobileTopBarProps {
  user: UserProfile;
  onToggleSidebar: () => void;
  onOpenNotifications: () => void;
  unreadNotifications: boolean;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({ user, onToggleSidebar, onOpenNotifications, unreadNotifications }) => {
  return (
    <header className="lg:hidden sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-white px-4 shadow-sm">
      <Button variant="ghost" size="icon" onClick={onToggleSidebar} className="h-10 w-10">
        <Menu className="h-6 w-6 text-slate-700" />
      </Button>
      <div className="font-black text-lg tracking-tight text-slate-900">LibStack</div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="relative h-10 w-10 rounded-full" onClick={onOpenNotifications}>
          <Bell className="h-5 w-5 text-slate-600" />
          {unreadNotifications && (
            <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-red-500 border-2 border-white"></span>
          )}
        </Button>
        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-xs">
          {user.name?.charAt(0).toUpperCase()}
        </div>
      </div>
    </header>
  );
};
