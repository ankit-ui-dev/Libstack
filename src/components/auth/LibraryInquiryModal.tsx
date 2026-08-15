import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { toast } from '../ui/sonner';
import { 
  Building2, 
  Search, 
  CheckCircle2, 
  Phone, 
  Mail, 
  User, 
  MapPin, 
  Loader2, 
  X, 
  Send, 
  Check, 
  ArrowLeft 
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { collection, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { Library } from '../../types';
import { validatePhone, validateEmail } from '../../lib/utils';

interface LibraryInquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LibraryInquiryModal: React.FC<LibraryInquiryModalProps> = ({ isOpen, onClose }) => {
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  
  // Search & Library selection state
  const [searchQuery, setSearchQuery] = useState('');
  const [allLibraries, setAllLibraries] = useState<Library[]>([]);
  const [filteredLibraries, setFilteredLibraries] = useState<Library[]>([]);
  const [selectedLibrary, setSelectedLibrary] = useState<Library | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  
  const [isLoadingLibraries, setIsLoadingLibraries] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch libraries from Firestore when modal is opened
  useEffect(() => {
    if (!isOpen) return;

    const fetchLibraries = async () => {
      setIsLoadingLibraries(true);
      try {
        const snap = await getDocs(collection(db, 'libraries'));
        const libs: Library[] = [];
        snap.forEach(docSnap => {
          const data = docSnap.data();
          const libItem = { id: docSnap.id, ...data } as Library;
          
          // Filter only active / approved libraries
          // Hide suspended, deleted, inactive, or rejected libraries
          const isActive = libItem.isActive !== false;
          const statusVal = (libItem as any).status || libItem.accountStatus || 'active';
          const isNotSuspended = statusVal !== 'suspended' && statusVal !== 'inactive' && statusVal !== 'deleted' && statusVal !== 'closed';
          const verificationVal = libItem.verificationStatus || 'approved';
          const isApproved = verificationVal !== 'rejected';

          if (isActive && isNotSuspended && isApproved) {
            libs.push(libItem);
          }
        });
        setAllLibraries(libs);
        setFilteredLibraries(libs);
      } catch (err) {
        console.error("Error fetching libraries for inquiry search:", err);
      } finally {
        setIsLoadingLibraries(false);
      }
    };

    fetchLibraries();
  }, [isOpen]);

  // Handle live search autocomplete
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredLibraries(allLibraries);
      return;
    }

    const q = searchQuery.toLowerCase().trim();
    const matches = allLibraries.filter(lib => {
      const nameMatch = lib.name?.toLowerCase().includes(q);
      const codeMatch = lib.code?.toLowerCase().includes(q);
      const slugMatch = lib.slug?.toLowerCase().includes(q);
      const addressMatch = lib.address?.toLowerCase().includes(q);
      return nameMatch || codeMatch || slugMatch || addressMatch;
    });

    setFilteredLibraries(matches);
  }, [searchQuery, allLibraries]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectLibrary = (lib: Library) => {
    setSelectedLibrary(lib);
    setSearchQuery(lib.name);
    setIsDropdownOpen(false);
    if (errors.library) {
      setErrors(prev => ({ ...prev, library: '' }));
    }
  };

  const handleClearSelectedLibrary = () => {
    setSelectedLibrary(null);
    setSearchQuery('');
    setIsDropdownOpen(true);
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!fullName.trim()) {
      newErrors.fullName = 'Full Name is required';
    }

    const cleanPhone = mobileNumber.replace(/\D/g, '');
    if (!mobileNumber.trim()) {
      newErrors.mobileNumber = 'Mobile Number is required';
    } else if (cleanPhone.length < 10) {
      newErrors.mobileNumber = 'Please enter a valid 10-digit mobile number';
    }

    if (email.trim() && !validateEmail(email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!selectedLibrary) {
      newErrors.library = 'Please search and select a valid library';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      toast.error('Please fix the errors in the form');
      return;
    }

    if (!selectedLibrary) {
      toast.error('Please select a library from suggestions');
      return;
    }

    setIsSubmitting(true);
    try {
      const inquiryPayload = {
        libraryId: selectedLibrary.id,
        libraryName: selectedLibrary.name,
        name: fullName.trim(),
        fullName: fullName.trim(),
        phone: mobileNumber.trim(),
        mobileNumber: mobileNumber.trim(),
        email: email.trim() || '',
        status: 'pending',
        source: 'student_portal',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // 1. Create document in primary 'inquiries' collection
      const inqRef = await addDoc(collection(db, 'inquiries'), inquiryPayload);

      // 2. Mirror into 'library_inquiries' collection for schema compatibility
      try {
        await addDoc(collection(db, 'library_inquiries'), {
          inquiryId: inqRef.id,
          ...inquiryPayload
        });
      } catch (mirrorErr) {
        console.warn("Mirror write to library_inquiries:", mirrorErr);
      }

      // 3. Immediately notify Library Admin/Owner if ownerUid exists
      if (selectedLibrary.ownerUid) {
        try {
          await addDoc(collection(db, 'notifications'), {
            user_uid: selectedLibrary.ownerUid,
            title: 'New Student Inquiry',
            message: `${fullName.trim()} submitted a new admission inquiry for ${selectedLibrary.name}.`,
            type: 'inquiry',
            targetId: inqRef.id,
            read: false,
            created_at: serverTimestamp(),
            libraryId: selectedLibrary.id
          });
        } catch (notifyErr) {
          console.warn("Notification send warning:", notifyErr);
        }
      }

      setIsSubmitted(true);
      toast.success('Inquiry submitted successfully!');
    } catch (err: any) {
      console.error("Submission error:", err);
      toast.error('Failed to submit inquiry. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFullName('');
    setMobileNumber('');
    setEmail('');
    setSearchQuery('');
    setSelectedLibrary(null);
    setIsSubmitted(false);
    setErrors({});
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) handleReset();
    }}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden bg-white rounded-3xl border-slate-200 shadow-2xl">
        {/* Top Header Banner */}
        <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 p-6 text-white space-y-1.5 relative">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-[11px] font-black w-fit mb-1">
            <Building2 className="w-3.5 h-3.5" />
            <span>Library Inquiry Portal</span>
          </div>
          <DialogTitle className="text-2xl font-black tracking-tight text-white">
            Library Inquiry
          </DialogTitle>
          <DialogDescription className="text-xs text-sky-100 font-medium leading-relaxed">
            Submit an inquiry to your preferred library center. The library team will review seat availability and contact you directly.
          </DialogDescription>
        </div>

        {/* Content Body */}
        <div className="p-6">
          {isSubmitted ? (
            /* SUCCESS MESSAGE SCREEN */
            <div className="text-center py-4 space-y-6">
              <div className="mx-auto w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center ring-8 ring-emerald-50">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div className="space-y-2">
                <h3 className="text-xl font-black text-slate-900">
                  Inquiry Submitted Successfully!
                </h3>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs font-semibold text-slate-600 max-w-sm mx-auto text-center">
                  <p>Your inquiry has been submitted successfully.</p>
                  <p className="text-sky-700 font-bold">
                    The selected library ({selectedLibrary?.name}) has been notified.
                  </p>
                  <p>You will be contacted once the library reviews your request.</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="flex-1 h-12 rounded-2xl font-bold text-xs border-slate-200"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  onClick={handleReset}
                  className="flex-1 h-12 rounded-2xl bg-[#00a6f4] hover:bg-[#0284c7] text-white font-bold text-xs shadow-md shadow-sky-500/20"
                >
                  Back to Login
                </Button>
              </div>
            </div>
          ) : (
            /* INQUIRY FORM */
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* 1. Full Name */}
              <div className="space-y-1 text-left">
                <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Full Name <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  <Input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={fullName}
                    onChange={e => {
                      setFullName(e.target.value);
                      if (errors.fullName) setErrors(prev => ({ ...prev, fullName: '' }));
                    }}
                    className={`pl-10 h-11 rounded-2xl text-xs font-bold border-slate-200 ${
                      errors.fullName ? 'border-red-500 focus:border-red-500' : ''
                    }`}
                  />
                </div>
                {errors.fullName && (
                  <p className="text-[11px] font-bold text-red-500 pl-1">{errors.fullName}</p>
                )}
              </div>

              {/* 2. Mobile Number */}
              <div className="space-y-1 text-left">
                <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Mobile Number <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  <Input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    value={mobileNumber}
                    onChange={e => {
                      setMobileNumber(e.target.value);
                      if (errors.mobileNumber) setErrors(prev => ({ ...prev, mobileNumber: '' }));
                    }}
                    className={`pl-10 h-11 rounded-2xl text-xs font-bold border-slate-200 ${
                      errors.mobileNumber ? 'border-red-500 focus:border-red-500' : ''
                    }`}
                  />
                </div>
                {errors.mobileNumber && (
                  <p className="text-[11px] font-bold text-red-500 pl-1">{errors.mobileNumber}</p>
                )}
              </div>

              {/* 3. Email Address (Optional) */}
              <div className="space-y-1 text-left">
                <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Email Address <span className="text-slate-400 font-normal">(Optional)</span>
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  <Input
                    type="email"
                    placeholder="your.email@example.com"
                    value={email}
                    onChange={e => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors(prev => ({ ...prev, email: '' }));
                    }}
                    className={`pl-10 h-11 rounded-2xl text-xs font-bold border-slate-200 ${
                      errors.email ? 'border-red-500 focus:border-red-500' : ''
                    }`}
                  />
                </div>
                {errors.email && (
                  <p className="text-[11px] font-bold text-red-500 pl-1">{errors.email}</p>
                )}
              </div>

              {/* 4. Search & Select Library (Autocomplete) */}
              <div className="space-y-1 text-left relative" ref={dropdownRef}>
                <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Search & Select Library <span className="text-red-500">*</span>
                </Label>

                {selectedLibrary ? (
                  /* Selected Library Card Badge */
                  <div className="p-3 bg-sky-50/80 border border-sky-200 rounded-2xl flex items-center justify-between gap-3 animate-in fade-in">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm font-bold">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">
                          {selectedLibrary.name}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 truncate flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-sky-600 shrink-0" />
                          <span>{selectedLibrary.address || 'Location available'}</span>
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearSelectedLibrary}
                      className="h-8 px-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  /* Autocomplete Search Input */
                  <div className="relative">
                    <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                    <Input
                      type="text"
                      placeholder="Type library name or code (e.g. Coding Hub)..."
                      value={searchQuery}
                      onChange={e => {
                        setSearchQuery(e.target.value);
                        setIsDropdownOpen(true);
                      }}
                      onFocus={() => setIsDropdownOpen(true)}
                      className={`pl-10 h-11 rounded-2xl text-xs font-bold border-slate-200 ${
                        errors.library ? 'border-red-500 focus:border-red-500' : ''
                      }`}
                    />
                    {isLoadingLibraries && (
                      <Loader2 className="absolute right-3.5 top-3.5 w-4 h-4 text-sky-500 animate-spin" />
                    )}
                  </div>
                )}

                {errors.library && !selectedLibrary && (
                  <p className="text-[11px] font-bold text-red-500 pl-1">{errors.library}</p>
                )}

                {/* Autocomplete Dropdown List */}
                {isDropdownOpen && !selectedLibrary && (
                  <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-2xl shadow-xl max-h-52 overflow-y-auto divide-y divide-slate-100">
                    {isLoadingLibraries ? (
                      <div className="p-4 text-center text-xs font-semibold text-slate-400 flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                        <span>Searching libraries...</span>
                      </div>
                    ) : filteredLibraries.length === 0 ? (
                      <div className="p-4 text-center text-xs font-semibold text-slate-400">
                        No active libraries found matching "{searchQuery}"
                      </div>
                    ) : (
                      filteredLibraries.map(lib => {
                        const contactPhone = lib.phone || lib.ownerPhone;
                        return (
                          <div
                            key={lib.id}
                            onClick={() => handleSelectLibrary(lib)}
                            className="p-3 hover:bg-sky-50 cursor-pointer transition-colors text-left space-y-0.5 group"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-extrabold text-slate-900 group-hover:text-sky-700">
                                {lib.name}
                              </p>
                              {lib.code && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                  {lib.code}
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{lib.address || 'Address provided upon inquiry'}</span>
                            </p>

                            {contactPhone && (
                              <p className="text-[10px] font-semibold text-sky-600 flex items-center gap-1 pt-0.5">
                                <Phone className="w-2.5 h-2.5 shrink-0" />
                                <span>{contactPhone}</span>
                              </p>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Modal Buttons */}
              <div className="pt-2 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="flex-1 h-12 rounded-2xl text-xs font-bold border-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 h-12 rounded-2xl bg-[#00a6f4] hover:bg-[#0284c7] text-white font-black text-xs shadow-md shadow-sky-500/20 flex items-center justify-center gap-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Inquiry</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
