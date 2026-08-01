import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { db } from '../lib/firebase';
import { doc, getDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { Library } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { toast } from 'sonner';
import { Building2, Send, CheckCircle2, Phone } from 'lucide-react';
import { cn, validatePhone, validateEmail } from '../lib/utils';

export function PublicInquiryForm() {
  const { libraryId } = useParams();
  const [library, setLibrary] = useState<Library | null>(null);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', source: 'online' });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchLibrary = async () => {
      try {
        if (!libraryId) return;
        const snap = await getDoc(doc(db, 'libraries', libraryId));
        if (snap.exists()) {
          setLibrary({ id: snap.id, ...snap.data() } as Library);
        }
      } catch (err) {
        console.error("fetchLibrary error:", err);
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
        libraryId: libraryId,
        createdAt: serverTimestamp(),
        status: 'pending'
      });

      // Notify the library owner/admin
      try {
        if (library?.ownerUid) {
          await addDoc(collection(db, 'notifications'), {
            user_uid: library.ownerUid,
            title: '📞 New Inquiry Received',
            message: `${formData.name} submitted a new inquiry for ${library.name}.`,
            type: 'inquiry',
            targetId: inquiryRef.id,
            read: false,
            created_at: serverTimestamp()
          });
        }
      } catch (notifyError) {
        console.error("Failed to create notification:", notifyError);
        // We don't fail the whole inquiry submission if just notification fails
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

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-none shadow-2xl text-center p-8">
          <div className="mx-auto w-16 h-16 bg-success/10 rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 className="h-10 w-10 text-success" />
          </div>
          <CardTitle className="text-2xl font-bold mb-2">Thank You!</CardTitle>
          <CardDescription className="text-base">
            Your inquiry has been received. Our team will contact you shortly.
          </CardDescription>
          <Button 
            className="mt-8 w-full rounded-xl" 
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
        <div className="h-2" style={{ backgroundColor: library?.branding?.enableCustomTheme ? library.branding.primaryColor : '' }} />
        <CardHeader className="space-y-1 pb-6 text-center">
          {library?.branding?.logoUrl ? (
            <div className="flex justify-center mb-4">
              <img src={library.branding.logoUrl} alt={library.name} className="h-16 w-16 object-contain" />
            </div>
          ) : (
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-1xl flex items-center justify-center mb-4">
              <Building2 className="h-8 w-8 text-primary" style={{ color: library?.branding?.enableCustomTheme ? library.branding.primaryColor : '' }} />
            </div>
          )}
          <CardTitle className="text-3xl font-extrabold tracking-tight">
            {library?.name || 'Join Our Library'}
          </CardTitle>
          <CardDescription className="text-base pt-2">
            Fill out the form below and we'll get back to you with seat availability and plans.
          </CardDescription>
          {library?.ownerPhone && (
            <div className="mt-4 inline-flex items-center gap-2 bg-slate-100 px-4 py-1.5 rounded-full text-xs font-bold text-slate-600">
              <Phone className="h-3 w-3" /> Call us: {library.ownerPhone}
            </div>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="source" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">How did you hear about us? <span className="text-red-500">*</span></Label>
              <Select value={formData.source} onValueChange={(v: any) => setFormData({...formData, source: v})}>
                <SelectTrigger id="source" className="rounded-xl h-12 border-slate-200">
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="online">Online Search / Google</SelectItem>
                  <SelectItem value="social">Social Media (Instagram/Facebook)</SelectItem>
                  <SelectItem value="friend">Friend / Referral</SelectItem>
                  <SelectItem value="banner">Banner / Poster / Newspaper</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Full Name <span className="text-red-500">*</span></Label>
              <Input 
                id="name" 
                placeholder="Enter your name" 
                className={cn("rounded-xl h-12 border-slate-200", errors.name && "border-red-500")}
                style={{ borderColor: errors.name ? '' : (library?.branding?.enableCustomTheme ? library.branding.primaryColor : '') }}
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
              />
              {errors.name && <p className="text-[10px] font-bold text-red-500 uppercase tracking-tight">{errors.name}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Email Address</Label>
              <Input 
                id="email" 
                type="email"
                placeholder="Enter your email address" 
                className={cn("rounded-xl h-12 border-slate-200", errors.email && "border-red-500")}
                style={{ borderColor: errors.email ? '' : (library?.branding?.enableCustomTheme ? library.branding.primaryColor : '') }}
                value={formData.email}
                onChange={e => setFormData({...formData, email: e.target.value})}
              />
              {errors.email && <p className="text-[10px] font-bold text-red-500 uppercase tracking-tight">{errors.email}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="phone" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Phone Number <span className="text-red-500">*</span></Label>
              <Input 
                id="phone" 
                type="tel" 
                placeholder="Enter your phone number" 
                className={cn("rounded-xl h-12 border-slate-200", errors.phone && "border-red-500")}
                style={{ borderColor: errors.phone ? '' : (library?.branding?.enableCustomTheme ? library.branding.primaryColor : '') }}
                value={formData.phone}
                onChange={e => setFormData({...formData, phone: e.target.value})}
              />
              {errors.phone && <p className="text-[10px] font-bold text-red-500 uppercase tracking-tight">{errors.phone}</p>}
            </div>

            <Button 
              type="submit" 
              className="w-full rounded-xl h-12 font-bold mt-4 shadow-lg"
              style={{ backgroundColor: library?.branding?.enableCustomTheme ? library.branding.primaryColor : '' }}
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
        <div className="p-4 text-center text-xs text-slate-400 border-t border-slate-100 bg-slate-50">
          Powered by LibStack
        </div>
      </Card>
    </div>
  );
}
