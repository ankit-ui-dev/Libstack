import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import { Library, CheckCircle2, XCircle, Clock, ShieldCheck, ArrowRightLeft, Loader2, Phone, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';

import { ConfirmationModal } from './ui/ConfirmationModal';
interface InvitationPageProps {
  token: string;
}

export default function InvitationPage({ token }: InvitationPageProps) {
  const [invitation, setInvitation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [status, setStatus] = useState<'pending' | 'accepted' | 'declined' | 'error'>('pending');
  const [error, setError] = useState<string | null>(null);
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
    variant?: 'default' | 'destructive' | 'warning';
    isLoading?: boolean;
  }>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: () => {},
  });

  useEffect(() => {
    const verifyToken = async () => {
      try {
        const response = await fetch(`/api/invitations/verify/${token}`);
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || 'Failed to verify invitation');
        }
        const data = await response.json();
        setInvitation(data.invitation);
      } catch (err: any) {
        setError(err.message);
        setStatus('error');
      } finally {
        setLoading(false);
      }
    };

    verifyToken();
  }, [token]);

  const handleRequestOTP = () => {
    setVerifying(true);
    // Simulate OTP send
    setTimeout(() => {
      setOtpSent(true);
      setVerifying(false);
      toast.success('OTP sent to your registered mobile number');
    }, 1500);
  };

  const handleAccept = async () => {
    if (otp !== '123456') {
      toast.error('Invalid OTP. For demo use 123456');
      return;
    }

    setVerifying(true);
    try {
      const response = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, otp })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to accept invitation');
      }

      setStatus('accepted');
      toast.success('Invitation accepted successfully!');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setVerifying(false);
    }
  };

  const handleDecline = async () => {
    setConfirmationModal({
      isOpen: true,
      title: 'Decline Invitation',
      description: 'Are you sure you want to decline this invitation? This action cannot be undone.',
      confirmText: 'Decline Invitation',
      variant: 'destructive',
      onConfirm: async () => {
        setConfirmationModal(prev => ({ ...prev, isLoading: true }));
        try {
          const response = await fetch('/api/invitations/decline', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, reason: 'Declined by user' })
          });

          if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || 'Failed to decline invitation');
          }

          setStatus('declined');
          toast.success('Invitation declined');
        } catch (err: any) {
          toast.error(err.message);
        } finally {
          setConfirmationModal(prev => ({ ...prev, isOpen: false, isLoading: false }));
        }
      }
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="text-slate-500 font-bold tracking-widest uppercase">LibStack</p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md border-none shadow-2xl">
          <CardHeader className="text-center">
            <div className="mx-auto h-20 w-20 rounded-full bg-red-100 flex items-center justify-center mb-4">
              <XCircle className="h-10 w-10 text-red-500" />
            </div>
            <CardTitle className="text-2xl font-black text-slate-800">Invalid Invitation</CardTitle>
            <CardDescription className="text-slate-500 mt-2 font-medium">
              {error || 'This invitation link is invalid or has expired.'}
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button className="w-full h-12 rounded-1xl font-bold" onClick={() => window.location.href = '/'}>
              Go to Home
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (status === 'accepted') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <Card className="w-full max-w-md border-none shadow-2xl text-center overflow-hidden">
            <div className="h-2 bg-green-500" />
            <CardHeader>
              <div className="mx-auto h-20 w-20 rounded-full bg-green-100 flex items-center justify-center mb-4">
                <CheckCircle2 className="h-10 w-10 text-green-500" />
              </div>
              <CardTitle className="text-2xl font-black text-slate-800">Welcome to {invitation.senderLibraryName}!</CardTitle>
              <CardDescription className="text-slate-500 mt-2 font-medium">
                Your transfer was successful. Your account is now active at the new library.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-500 italic">
                You can now log in with your existing credentials.
              </p>
            </CardContent>
            <CardFooter>
              <Button className="w-full h-12 rounded-1xl font-bold" onClick={() => window.location.href = '/login'}>
                Log In Now
              </Button>
            </CardFooter>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (status === 'declined') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md border-none shadow-2xl text-center">
          <CardHeader>
            <div className="mx-auto h-20 w-20 rounded-full bg-slate-100 flex items-center justify-center mb-4">
              <XCircle className="h-10 w-10 text-slate-400" />
            </div>
            <CardTitle className="text-2xl font-black text-slate-800">Invitation Declined</CardTitle>
            <CardDescription className="text-slate-500 mt-2 font-medium">
              You have declined the invitation from {invitation.senderLibraryName}. Your current membership remains unchanged.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" className="w-full h-12 rounded-1xl font-bold" onClick={() => window.location.href = '/'}>
              Close
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-6">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-10">
          <div className="mx-auto h-16 w-16 bg-primary rounded-1xl flex items-center justify-center shadow-xl shadow-primary/20 mb-4">
            <Library className="text-white h-8 w-8" />
          </div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Library Invitation</h1>
          <p className="text-slate-500 font-bold uppercase tracking-widest text-xs mt-2">LibStack Platform</p>
        </div>

        <Card className="border-none shadow-2xl overflow-hidden bg-white">
          <div className="h-3 bg-gradient-to-r from-primary to-blue-500" />
          <CardHeader className="pb-4">
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="text-2xl font-black text-slate-800">{invitation.senderLibraryName}</CardTitle>
                <CardDescription className="font-bold text-primary">Has invited you to join their library</CardDescription>
              </div>
              <Badge variant="outline" className="rounded-full px-3 py-1 bg-slate-50 text-slate-600 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1">
                <Clock className="h-3 w-3" /> Expires in {Math.ceil((new Date(invitation.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))} days
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-8">
            <div className="bg-slate-50 rounded-3xl p-6 border border-slate-100">
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 text-center">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Current Library</div>
                  <div className="font-bold text-slate-800 truncate">{invitation.currentLibraryName}</div>
                </div>
                <div className="h-10 w-10 rounded-full bg-white shadow-sm flex items-center justify-center flex-shrink-0 border border-slate-100">
                  <ArrowRightLeft className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 text-center">
                  <div className="text-[10px] font-black text-primary uppercase tracking-widest mb-1">Invited Library</div>
                  <div className="font-bold text-slate-800 truncate">{invitation.senderLibraryName}</div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-black text-slate-800 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-green-500" /> Transfer Details
              </h3>
              <div className="text-sm text-slate-600 space-y-3 leading-relaxed font-medium">
                <p>
                  Joining this library will automatically <span className="text-red-500 font-black">end your active membership</span> with your current library.
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Your login credentials remain unchanged.</li>
                  <li>Your historical data in the previous library will be preserved as read-only.</li>
                  <li>Any active seat assignments in your current library will be released.</li>
                </ul>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {!otpSent ? (
                <motion.div 
                  key="request"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  <div className="p-4 rounded-1xl bg-primary/5 border border-primary/10 flex items-start gap-4">
                    <ShieldCheck className="h-6 w-6 text-primary mt-1" />
                    <div>
                      <h4 className="font-black text-primary text-sm uppercase tracking-wider">Identity Verification Required</h4>
                      <p className="text-xs text-slate-500 font-medium mt-1">To accept this invitation, we must verify your identity via OTP.</p>
                    </div>
                  </div>
                  <Button 
                    className="w-full h-14 rounded-1xl font-black text-lg shadow-xl shadow-primary/25"
                    onClick={handleRequestOTP}
                    disabled={verifying}
                  >
                    {verifying ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Verify Identity & Accept'}
                  </Button>
                </motion.div>
              ) : (
                <motion.div 
                  key="otp"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="otp" className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Enter 6-Digit OTP <span className="text-red-500">*</span></Label>
                    <Input 
                      id="otp"
                      placeholder="XXXXXX" 
                      className="h-12 rounded-xl text-center text-2xl font-black tracking-[0.5em] border-slate-200 focus:border-primary"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      maxLength={6}
                    />
                    <p className="text-center text-[10px] text-slate-400 font-bold uppercase tracking-widest">Sent to {invitation.invitedMobile}</p>
                  </div>
                  <div className="flex gap-4">
                    <Button 
                      className="flex-1 h-12 rounded-xl font-black text-base shadow-xl shadow-primary/25"
                      onClick={handleAccept}
                      disabled={verifying || otp.length !== 6}
                    >
                      {verifying ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Confirm Join'}
                    </Button>
                    <Button 
                      variant="outline" 
                      className="flex-1 h-12 rounded-xl font-black text-slate-500 border-slate-200"
                      onClick={() => setOtpSent(false)}
                      disabled={verifying}
                    >
                      Back
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>

          <CardFooter className="bg-slate-50 p-6 flex flex-col gap-4">
            {!otpSent && (
              <Button 
                variant="ghost" 
                className="w-full h-12 rounded-1xl font-bold text-slate-500 hover:text-red-500 hover:bg-red-50"
                onClick={handleDecline}
                disabled={verifying}
              >
                Decline Invitation
              </Button>
            )}
            <div className="flex items-center justify-center gap-6 text-slate-400">
              <div className="flex items-center gap-1 text-[10px] font-bold">
                <Phone className="h-3 w-3" /> Support
              </div>
              <div className="flex items-center gap-1 text-[10px] font-bold">
                <ShieldCheck className="h-3 w-3" /> Secure
              </div>
              <div className="flex items-center gap-1 text-[10px] font-bold">
                <Mail className="h-3 w-3" /> LibStack
              </div>
            </div>
          </CardFooter>
        </Card>
      </div>

      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onOpenChange={(open) => setConfirmationModal(prev => ({ ...prev, isOpen: open }))}
        title={confirmationModal.title}
        description={confirmationModal.description}
        onConfirm={confirmationModal.onConfirm}
        confirmText={confirmationModal.confirmText}
        cancelText={confirmationModal.cancelText}
        variant={confirmationModal.variant}
        isLoading={confirmationModal.isLoading}
      />
    </div>
  );
}
