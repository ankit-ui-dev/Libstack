import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { LibraryMembership, UserRole } from '../../types';
import { Building2, Check, ArrowRight, Shield, User, GraduationCap, Clock } from 'lucide-react';

interface LibrarySelectorModalProps {
  isOpen: boolean;
  onClose?: () => void;
  memberships: LibraryMembership[];
  activeLibraryId?: string | null;
  onSelectLibrary: (libraryId: string) => void;
  userName?: string;
}

export const LibrarySelectorModal: React.FC<LibrarySelectorModalProps> = ({
  isOpen,
  onClose,
  memberships,
  activeLibraryId,
  onSelectLibrary,
  userName = 'User'
}) => {
  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'super-admin':
        return <Badge className="bg-amber-500 text-white font-black text-[10px] uppercase">Platform Super Admin</Badge>;
      case 'library-admin':
        return <Badge className="bg-blue-600 text-white font-black text-[10px] uppercase">Library Owner</Badge>;
      case 'library-staff':
        return <Badge className="bg-purple-600 text-white font-black text-[10px] uppercase">Front Desk Staff</Badge>;
      case 'student':
        return <Badge className="bg-emerald-600 text-white font-black text-[10px] uppercase">Registered Student</Badge>;
      default:
        return <Badge variant="outline" className="text-slate-600 text-[10px] uppercase">{role}</Badge>;
    }
  };

  const getRoleIcon = (role: UserRole) => {
    switch (role) {
      case 'super-admin':
        return <Shield className="w-5 h-5 text-amber-500" />;
      case 'library-admin':
        return <Building2 className="w-5 h-5 text-blue-600" />;
      case 'library-staff':
        return <User className="w-5 h-5 text-purple-600" />;
      case 'student':
        return <GraduationCap className="w-5 h-5 text-emerald-600" />;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose && onClose()}>
      <DialogContent className="sm:max-w-lg p-6 bg-white rounded-3xl border-slate-200 shadow-2xl">
        <DialogHeader className="text-left space-y-1.5 pb-2 border-b border-slate-100">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-black w-fit">
            <Building2 className="w-3.5 h-3.5 text-blue-600" />
            <span>Multi-Library Account Context</span>
          </div>
          <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
            Select Active Library Session
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600 font-medium">
            Welcome back, <strong className="text-slate-900">{userName}</strong>. Your single LibStack user identity is linked to multiple libraries. Please select which library workspace to enter.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          {memberships.map((membership) => {
            const isSelected = activeLibraryId === membership.libraryId;

            return (
              <div
                key={membership.id || membership.libraryId}
                onClick={() => onSelectLibrary(membership.libraryId)}
                className={`group relative p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-4 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60 shadow-md'
                    : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-blue-300 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 font-bold transition-all ${
                    isSelected ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : 'bg-white border border-slate-200 text-slate-700 group-hover:border-blue-300'
                  }`}>
                    {getRoleIcon(membership.role)}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-black text-slate-900 text-sm truncate tracking-tight">
                        {membership.libraryName || `Library #${membership.libraryId}`}
                      </h4>
                      {getRoleBadge(membership.role)}
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-slate-500 font-semibold flex-wrap">
                      {membership.seatNumber && (
                        <span>Seat #{membership.seatNumber}</span>
                      )}
                      <span className="capitalize text-emerald-600 flex items-center gap-1 font-bold">
                        <Clock className="w-3 h-3" /> {membership.status} Membership
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLibrary(membership.libraryId);
                  }}
                  className={`h-9 px-3.5 rounded-xl text-xs font-black transition-all shrink-0 ${
                    isSelected 
                      ? 'bg-blue-600 text-white shadow-md' 
                      : 'bg-white text-slate-800 border border-slate-300 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600'
                  }`}
                >
                  {isSelected ? (
                    <span className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Active</span>
                  ) : (
                    <span className="flex items-center gap-1.5">Switch <ArrowRight className="w-3.5 h-3.5" /></span>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};
