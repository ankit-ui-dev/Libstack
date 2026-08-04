import React from 'react';
import { Home, Users, Armchair, CreditCard, MessageSquare } from 'lucide-react';
import { cn } from '../../lib/utils';

interface BottomNavProps {
  activeView: string;
  onViewChange: (view: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeView, onViewChange }) => {
  const isItemActive = (id: string) => {
    if (activeView === id) return true;
    if (id === 'dashboard' && (activeView === 'overview' || activeView === 'dashboard')) return true;
    if (id === 'students' && ['students', 'people', 'limit_exhaust', 'disabled_students'].includes(activeView)) return true;
    if (id === 'seats' && activeView === 'seats') return true;
    if (id === 'billing' && ['billing', 'invoices', 'expenses', 'plans', 'platform_revenue'].includes(activeView)) return true;
    if (id === 'inquiry_group' && ['inquiry_group', 'inquiries', 'followups'].includes(activeView)) return true;
    return false;
  };

  const navItems = [
    { id: 'dashboard', label: 'Home', icon: Home },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'seats', label: 'Seats', icon: Armchair },
    { id: 'billing', label: 'Billing', icon: CreditCard },
    { id: 'inquiry_group', label: 'Inquiry', icon: MessageSquare },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 flex h-16 items-center justify-around border-t border-slate-200/80 bg-white/95 backdrop-blur-md px-2 shadow-lg">
      {navItems.map(item => {
        const active = isItemActive(item.id);
        return (
          <button
            key={item.id}
            onClick={() => onViewChange(item.id)}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 p-1.5 transition-all rounded-xl w-14",
              active ? "text-primary font-bold bg-primary/5" : "text-slate-400 hover:text-slate-600"
            )}
          >
            <item.icon className={cn("h-5 w-5 transition-transform", active && "scale-110")} />
            <span className="text-[10px] tracking-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
