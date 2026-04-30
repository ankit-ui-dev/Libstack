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
import { Building2, Send, CheckCircle2 } from 'lucide-react';
import { cn, validatePhone } from '../lib/utils';

export function PublicInquiryForm() {
  const { libraryId } = useParams();
  const [library, setLibrary] = useState<Library | null>(null);
  const [formData, setFormData] = useState({ name: '', phone: '', source: 'online' });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchLibrary = async () => {
      if (!libraryId) return;
      const snap = await getDoc(doc(db, 'libraries', libraryId));
      if (snap.exists()) {
        setLibrary({ id: snap.id, ...snap.data() } as Library);
      }
    };
    fetchLibrary();
  }, [libraryId]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Full name is required';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    else if (!validatePhone(formData.phone)) newErrors.phone = 'Enter a valid 10-digit phone number';
    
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
      await addDoc(collection(db, 'inquiries'), {
        ...formData,
        libraryId: libraryId,
        createdAt: serverTimestamp(),
        status: 'pending'
      });
      setSubmitted(true);
      setErrors({});
      toast.success('Inquiry submitted successfully!');
    } catch (error) {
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
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2 mb-2">
            {library?.branding?.logoUrl && (
                <img src={library.branding.logoUrl} alt={library.name} className="h-10 w-10 object-contain" />
            )}
            <div className={cn("p-2 rounded-lg", !library?.branding?.logoUrl && "bg-primary/10")}>
              <Building2 className="h-5 w-5 text-primary" style={{ color: library?.branding?.enableCustomTheme ? library.branding.primaryColor : '' }} />
            </div>
            <span className="text-sm font-bold text-primary uppercase tracking-wider" style={{ color: library?.branding?.enableCustomTheme ? library.branding.primaryColor : '' }}>{library?.name || 'Library'} Inquiry</span>
          </div>
          <CardTitle className="text-2xl font-bold">Join {library?.name || 'Our Library'}</CardTitle>
          <CardDescription>
            Fill out the form below and we'll get back to you with seat availability and plans.
            {library?.ownerPhone && (
              <div className="mt-2 font-bold text-slate-800">
                Contact: {library.ownerPhone}
              </div>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name" className={cn("font-semibold", errors.name && "text-red-500")}>Full Name</Label>
              <Input 
                id="name" 
                placeholder="Enter your name" 
                className={cn("rounded-xl h-11", errors.name && "border-red-500")}
                style={{ borderColor: errors.name ? '' : (library?.branding?.enableCustomTheme ? library.branding.primaryColor : '') }}
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
              />
              {errors.name && <p className="text-[10px] font-bold text-red-500 uppercase tracking-tight">{errors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className={cn("font-semibold", errors.phone && "text-red-500")}>Phone Number</Label>
              <Input 
                id="phone" 
                type="tel" 
                placeholder="Enter your phone number" 
                className={cn("rounded-xl h-11", errors.phone && "border-red-500")}
                style={{ borderColor: errors.phone ? '' : (library?.branding?.enableCustomTheme ? library.branding.primaryColor : '') }}
                value={formData.phone}
                onChange={e => setFormData({...formData, phone: e.target.value})}
              />
              {errors.phone && <p className="text-[10px] font-bold text-red-500 uppercase tracking-tight">{errors.phone}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="source">How did you hear about us?</Label>
              <Select value={formData.source} onValueChange={v => setFormData({...formData, source: v})}>
                <SelectTrigger id="source" className="rounded-xl h-11">
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="google">Google Search</SelectItem>
                  <SelectItem value="social">Social Media</SelectItem>
                  <SelectItem value="friend">Friend/Referral</SelectItem>
                  <SelectItem value="banner">Banner/Poster</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button 
              type="submit" 
              className="w-full rounded-xl h-11 font-bold mt-4 shadow-lg"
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
