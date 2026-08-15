import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { db } from '../lib/firebase';
import { doc, getDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { Library } from '../types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { toast } from './ui/sonner';
import { 
  Building2, 
  Send, 
  CheckCircle2, 
  Phone, 
  Mail, 
  User, 
  MapPin, 
  Loader2, 
  Check, 
  ArrowLeft 
} from 'lucide-react';
import { validatePhone, validateEmail, getContrastColor } from '../lib/utils';

export function PublicInquiryForm() {
  const { libraryId } = useParams();
  const [library, setLibrary] = useState<Library | null>(null);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchLibrary = async () => {
      if (!libraryId) {
        setLoadingLibrary(false);
        return;
      }
      setLoadingLibrary(true);
      try {
        let libData: Library | null = null;
        
        // 1. Try fetching via Firestore doc ID directly
        const snap = await getDoc(doc(db, 'libraries', libraryId));
        if (snap.exists()) {
          libData = { id: snap.id, ...snap.data() } as Library;
        } else {
          // 2. Fallback to API resolver by slug/code
          try {
            const resp = await fetch(`/api/libraries/resolve/${libraryId}`);
            if (resp.ok) {
              libData = await resp.json();
            }
          } catch (e) {
            console.warn("Resolve fetch failed:", e);
          }
        }

        if (libData) {
          setLibrary(libData);
          document.title = `${libData.name} - Inquiry Form`;
        }
      } catch (err) {
        console.error("fetchLibrary error:", err);
      } finally {
        setLoadingLibrary(false);
      }
    };
    fetchLibrary();
  }, [libraryId]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!fullName.trim()) newErrors.fullName = 'Full Name is required';
    
    const cleanPhone = mobileNumber.replace(/\D/g, '');
    if (!mobileNumber.trim()) {
      newErrors.mobileNumber = 'Mobile Number is required';
    } else if (cleanPhone.length < 10) {
      newErrors.mobileNumber = 'Please enter a valid 10-digit mobile number';
    }
    
    if (email.trim() && !validateEmail(email)) {
      newErrors.email = 'Please enter a valid email address';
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
    if (!libraryId || !library) {
      toast.error('Invalid library');
      return;
    }

    setIsSubmitting(true);
    try {
      const inquiryPayload = {
        libraryId: library.id || libraryId,
        libraryName: library.name,
        name: fullName.trim(),
        fullName: fullName.trim(),
        phone: mobileNumber.trim(),
        mobileNumber: mobileNumber.trim(),
        email: email.trim() || '',
        status: 'pending',
        source: 'shared_link',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // 1. Create document in primary 'inquiries' collection
      const inquiryRef = await addDoc(collection(db, 'inquiries'), inquiryPayload);

      // 2. Mirror into 'library_inquiries' collection for schema compatibility
      try {
        await addDoc(collection(db, 'library_inquiries'), {
          inquiryId: inquiryRef.id,
          ...inquiryPayload
        });
      } catch (mirrorErr) {
        console.warn("Mirror write error:", mirrorErr);
      }

      // 3. Notify the library owner/admin
      if (library.ownerUid) {
        try {
          await addDoc(collection(db, 'notifications'), {
            user_uid: library.ownerUid,
            title: 'New Student Inquiry Received',
            message: `${fullName.trim()} submitted a new admission inquiry for ${library.name}.`,
            type: 'inquiry',
            targetId: inquiryRef.id,
            read: false,
            created_at: serverTimestamp(),
            libraryId: library.id || libraryId
          });
        } catch (notifyError) {
          console.error("Failed to create notification:", notifyError);
        }
      }

      setSubmitted(true);
      setErrors({});
      toast.success('Inquiry submitted successfully!');
    } catch (error) {
      console.error("Inquiry submission error:", error);
      toast.error('Failed to submit inquiry');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFullName('');
    setMobileNumber('');
    setEmail('');
    setSubmitted(false);
    setErrors({});
  };

  // Loading Splash Screen while fetching library branding
  if (loadingLibrary) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Loading inquiry form...</p>
        </div>
      </div>
    );
  }

  // Not Found Screen if library invalid
  if (!library) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl text-center p-8 space-y-4">
          <div className="mx-auto w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center">
            <Building2 className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Library Not Found</h2>
          <p className="text-xs font-semibold text-slate-500 leading-relaxed">
            We could not locate the requested library. Please verify the inquiry link provided by your library.
          </p>
        </div>
      </div>
    );
  }

  const primaryColor = library.branding?.primaryColor || '#00a6f4';
  const contactPhone = library.phone || library.ownerPhone;

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Top Header Banner */}
        <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 p-6 text-white space-y-1.5 relative">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-[11px] font-black w-fit mb-1">
            <Building2 className="w-3.5 h-3.5" />
            <span>Library Inquiry Portal</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white">
            Library Inquiry
          </h1>
          <p className="text-xs text-sky-100 font-medium leading-relaxed">
            Submit an inquiry to <span className="font-bold text-white">{library.name}</span>. The library team will review seat availability and contact you directly.
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6">
          {submitted ? (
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
                    {library.name} has been notified.
                  </p>
                  <p>You will be contacted once the library reviews your request.</p>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="button"
                  onClick={handleReset}
                  className="w-full h-12 rounded-2xl bg-[#00a6f4] hover:bg-[#0284c7] text-white font-bold text-xs shadow-md shadow-sky-500/20"
                >
                  Submit Another Inquiry
                </Button>
              </div>
            </div>
          ) : (
            /* INQUIRY FORM */
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Selected Library Card Badge */}
              <div className="p-3 bg-sky-50/80 border border-sky-200 rounded-2xl flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm font-bold">
                  {library.branding?.logoUrl ? (
                    <img src={library.branding.logoUrl} alt={library.name} className="w-7 h-7 object-contain" />
                  ) : (
                    <Building2 className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0 text-left flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-black text-slate-900 truncate">
                      {library.name}
                    </p>
                    {library.code && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 shrink-0">
                        {library.code}
                      </span>
                    )}
                  </div>
                  {library.address && (
                    <p className="text-[11px] font-medium text-slate-500 truncate flex items-center gap-1 pt-0.5">
                      <MapPin className="w-3 h-3 text-sky-600 shrink-0" />
                      <span>{library.address}</span>
                    </p>
                  )}
                  {contactPhone && (
                    <p className="text-[10px] font-semibold text-sky-600 flex items-center gap-1 pt-0.5">
                      <Phone className="w-2.5 h-2.5 shrink-0" />
                      <span>{contactPhone}</span>
                    </p>
                  )}
                </div>
              </div>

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

              {/* Submit Button */}
              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-12 rounded-2xl bg-[#00a6f4] hover:bg-[#0284c7] text-white font-black text-xs shadow-md shadow-sky-500/20 flex items-center justify-center gap-1.5"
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

        {/* Footer */}
        <div className="p-4 text-center text-xs text-slate-400 border-t border-slate-100 bg-slate-50 font-medium">
          Powered by LibStack
        </div>
      </div>
    </div>
  );
}


