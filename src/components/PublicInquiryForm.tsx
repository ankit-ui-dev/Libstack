import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { db } from '../lib/firebase';
import { doc, getDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { Library } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { toast } from './ui/sonner';
import { Building2, Send, CheckCircle2, Phone, Loader2 } from 'lucide-react';
import { validatePhone, validateEmail, getContrastColor } from '../lib/utils';
import { FormSelectInput, FormTextInput, FormEmailInput, FormPhoneInput } from './forms';

export function PublicInquiryForm() {
  const { libraryId } = useParams();
  const [library, setLibrary] = useState<Library | null>(null);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', source: 'online' });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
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
    if (!formData.name.trim()) newErrors.name = 'Full name is required';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    else if (!validatePhone(formData.phone)) newErrors.phone = 'Enter a valid 10-digit phone number';
    
    if (formData.email.trim() && !validateEmail(formData.email)) {
      newErrors.email = 'Enter a valid email address';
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
    if (!libraryId) {
        toast.error('Invalid library');
        return;
    }

    setLoading(true);
    try {
      const inquiryRef = await addDoc(collection(db, 'inquiries'), {
        ...formData,
        libraryId: library?.id || libraryId,
        createdAt: serverTimestamp(),
        status: 'pending'
      });

      // Notify the library owner/admin
      try {
        if (library?.ownerUid) {
          await addDoc(collection(db, 'notifications'), {
            user_uid: library.ownerUid,
            title: 'New Inquiry Received',
            message: `${formData.name} submitted a new inquiry for ${library.name}.`,
            type: 'inquiry',
            targetId: inquiryRef.id,
            read: false,
            created_at: serverTimestamp()
          });
        }
      } catch (notifyError) {
        console.error("Failed to create notification:", notifyError);
      }

      setSubmitted(true);
      setErrors({});
      toast.success('Inquiry submitted successfully!');
    } catch (error) {
      console.error("Inquiry submission error:", error);
      toast.error('Failed to submit inquiry');
    } finally {
      setLoading(false);
    }
  };

  // Loading Splash Screen while fetching library branding
  if (loadingLibrary) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-slate-400" />
          <p className="text-sm font-semibold text-slate-500">Loading inquiry form...</p>
        </div>
      </div>
    );
  }

  // Not Found Screen if library invalid
  if (!library) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-none shadow-2xl text-center p-8">
          <div className="mx-auto w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mb-4">
            <Building2 className="h-8 w-8" />
          </div>
          <CardTitle className="text-xl font-bold text-slate-800 mb-2">Library Not Found</CardTitle>
          <CardDescription className="text-sm text-slate-600">
            We could not locate the requested library. Please verify the inquiry link provided by your library.
          </CardDescription>
        </Card>
      </div>
    );
  }

  const primaryColor = library.branding?.primaryColor || '#2563eb';

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-none shadow-2xl text-center p-8">
          <div className="mx-auto w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <CardTitle className="text-2xl font-bold mb-2">Thank You!</CardTitle>
          <CardDescription className="text-base">
            Your inquiry for {library.name} has been received. Our team will contact you shortly.
          </CardDescription>
          <Button 
            className="mt-8 w-full rounded-xl font-bold" 
            variant="outline"
            onClick={() => setSubmitted(false)}
          >
            Submit Another Inquiry
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden">
        <div className="h-2" style={{ backgroundColor: primaryColor }} />
        <CardHeader className="space-y-1 pb-6 text-center">
          {library.branding?.logoUrl ? (
            <div className="flex justify-center mb-4">
              <img src={library.branding.logoUrl} alt={library.name} className="h-16 w-16 object-contain" />
            </div>
          ) : (
            <div className="mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ backgroundColor: `${primaryColor}15` }}>
              <Building2 className="h-8 w-8" style={{ color: primaryColor }} />
            </div>
          )}
          <CardTitle className="text-2xl font-extrabold tracking-tight">
            {library.name}
          </CardTitle>
          <CardDescription className="text-sm pt-1">
            Fill out the form below and we'll get back to you with seat availability and plans.
          </CardDescription>
          {library.ownerPhone && (
            <div className="mt-4 inline-flex items-center gap-2 bg-slate-100 px-4 py-1.5 rounded-full text-xs font-bold text-slate-600">
              <Phone className="h-3 w-3" style={{ color: primaryColor }} /> Call us: {library.ownerPhone}
            </div>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormSelectInput
              id="source"
              label="How did you hear about us?"
              required
              value={formData.source}
              onValueChange={(v) => setFormData({...formData, source: v})}
              options={[
                { value: 'online', label: 'Online Search / Google' },
                { value: 'social', label: 'Social Media (Instagram/Facebook)' },
                { value: 'friend', label: 'Friend / Referral' },
                { value: 'banner', label: 'Banner / Poster / Newspaper' },
                { value: 'other', label: 'Other' }
              ]}
            />

            <FormTextInput
              id="name"
              label="Full Name"
              required
              placeholder="Enter your name"
              value={formData.name}
              onChange={e => setFormData({...formData, name: e.target.value})}
              error={errors.name}
            />

            <FormEmailInput
              id="email"
              label="Email Address"
              placeholder="Enter your email address"
              value={formData.email}
              onChange={e => setFormData({...formData, email: e.target.value})}
              error={errors.email}
            />

            <FormPhoneInput
              id="phone"
              label="Phone Number"
              required
              placeholder="Enter your phone number"
              value={formData.phone}
              onChange={e => setFormData({...formData, phone: e.target.value})}
              error={errors.phone}
            />

            <Button 
              type="submit" 
              className="w-full rounded-xl h-11 font-bold mt-2 shadow-lg"
              style={{ 
                backgroundColor: primaryColor,
                color: getContrastColor(primaryColor)
              }}
              disabled={loading}
            >
              {loading ? 'Submitting...' : (
                <>
                  <Send className="mr-2 h-4 w-4" /> Submit Inquiry
                </>
              )}
            </Button>
          </form>
        </CardContent>
        <div className="p-4 text-center text-xs text-slate-400 border-t border-slate-100 bg-slate-50 font-medium">
          Powered by LibStack
        </div>
      </Card>
    </div>
  );
}

