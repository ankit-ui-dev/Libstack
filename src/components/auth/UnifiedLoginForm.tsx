import React, { useState, useEffect } from 'react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { toast } from '../ui/sonner';
import { 
  Building2, 
  Mail, 
  Lock, 
  Phone, 
  BookOpen, 
  ArrowRight,
  ShieldCheck,
  User,
  Sparkles,
  X
} from 'lucide-react';
import { 
  signInWithEmail, 
  signUpWithEmail, 
  requestPhoneOTP, 
  verifyPhoneOTP, 
  signInWithGoogle,
  registerLibraryAccount
} from '../../lib/auth/authService';
import { UserProfile } from '../../types';
import { LibraryInquiryModal } from './LibraryInquiryModal';

interface UnifiedLoginFormProps {
  type?: 'admin' | 'student' | 'platform';
  library?: any;
  onSuccess?: (user: UserProfile) => void;
}

export const UnifiedLoginForm: React.FC<UnifiedLoginFormProps> = ({
  type = 'student',
  library,
  onSuccess
}) => {
  const [authMode, setAuthMode] = useState<'otp' | 'email'>('otp');
  const [isRegisteringUser, setIsRegisteringUser] = useState(false);

  // Email form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  // Phone OTP state
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<any>(null);
  const [countdown, setCountdown] = useState(0);

  // Library Registration Modal state
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isInquiryModalOpen, setIsInquiryModalOpen] = useState(false);
  const [regLibraryName, setRegLibraryName] = useState('');
  const [regAdminName, setRegAdminName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPhone, setRegPhone] = useState('');

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let timer: any;
    if (countdown > 0) {
      timer = setInterval(() => setCountdown(c => c - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [countdown]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Please enter email and password');
      return;
    }

    setIsLoading(true);
    try {
      if (isRegisteringUser) {
        await signUpWithEmail(email, password, displayName, phone);
        toast.success('Account created successfully!');
      } else {
        await signInWithEmail(email, password);
        toast.success('Signed in successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      toast.error('Please enter a valid 10-digit mobile number');
      return;
    }

    setIsLoading(true);
    try {
      const result = await requestPhoneOTP(phone, 'recaptcha-container-unified');
      setConfirmationResult(result);
      setCountdown(60);
      toast.success('OTP sent to your mobile number!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length < 6 || !confirmationResult) {
      toast.error('Please enter the 6-digit OTP code');
      return;
    }

    setIsLoading(true);
    try {
      await verifyPhoneOTP(confirmationResult, otp);
      toast.success('Phone verified successfully!');
    } catch (err: any) {
      toast.error('Invalid OTP. Please check and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    try {
      await signInWithGoogle();
      toast.success('Signed in with Google!');
    } catch (err: any) {
      toast.error(err.message || 'Google Sign-In failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterLibrarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regLibraryName || !regAdminName || !regEmail || !regPassword) {
      toast.error('Please fill in all required library registration fields');
      return;
    }

    setIsLoading(true);
    try {
      const result = await registerLibraryAccount({
        libraryName: regLibraryName,
        adminName: regAdminName,
        email: regEmail,
        pass: regPassword,
        phone: regPhone
      });

      toast.success(`Library "${regLibraryName}" registered successfully!`);
      setIsRegisterModalOpen(false);
      if (onSuccess) onSuccess(result.userProfile);
    } catch (err: any) {
      toast.error(err.message || 'Failed to register library. Email might already be in use.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto bg-white border border-slate-200/80 rounded-[32px] shadow-xl overflow-hidden p-6 sm:p-8 space-y-6 text-center">
      <div id="recaptcha-container-unified" />

      {/* Brand Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-center gap-2.5">
          <div className="h-10 w-10 rounded-2xl bg-[#00a6f4] flex items-center justify-center text-white shadow-md shadow-sky-500/20">
            <BookOpen className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-2xl font-black text-slate-900 tracking-tight">
            {library ? library.name : 'LibStack'}
          </span>
        </div>

        <div className="space-y-0.5">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Welcome Back</h2>
          <p className="text-xs font-semibold text-slate-500">
            {type === 'admin'
              ? 'Library Owner & Staff Access'
              : type === 'platform'
              ? 'Super Admin Portal'
              : 'Student Login Portal'}
          </p>
        </div>
      </div>

      {/* Segmented Control / Pill Tabs */}
      <div className="bg-slate-100/90 p-1 rounded-full flex items-center">
        <button
          type="button"
          onClick={() => setAuthMode('otp')}
          className={`flex-1 py-2.5 px-4 rounded-full text-[11px] font-black uppercase tracking-wider transition-all ${
            authMode === 'otp'
              ? 'bg-[#0f172a] text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          MOBILE OTP
        </button>
        <button
          type="button"
          onClick={() => setAuthMode('email')}
          className={`flex-1 py-2.5 px-4 rounded-full text-[11px] font-black uppercase tracking-wider transition-all ${
            authMode === 'email'
              ? 'bg-[#0f172a] text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          EMAIL LOGIN
        </button>
      </div>

      {/* TAB 1: Mobile OTP */}
      {authMode === 'otp' && (
        <div className="space-y-4">
          {!confirmationResult ? (
            <form onSubmit={handleSendOTP} className="space-y-4 text-left">
              <div className="space-y-1.5">
                <Label htmlFor="phoneInput" className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  MOBILE NUMBER
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  <Input 
                    id="phoneInput"
                    type="tel"
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="pl-10 h-12 rounded-2xl text-xs font-bold border-slate-200 focus:border-slate-800 focus:ring-0"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 rounded-2xl font-black text-xs uppercase tracking-wider bg-[#0f172a] hover:bg-[#1e293b] text-white shadow-md transition-all"
              >
                {isLoading ? 'Sending OTP...' : 'Send OTP'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-4 text-left">
              <div className="space-y-1.5">
                <Label htmlFor="otpInput" className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  ENTER 6-DIGIT OTP
                </Label>
                <Input 
                  id="otpInput"
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  value={otp}
                  onChange={e => setOtp(e.target.value)}
                  className="h-12 rounded-2xl text-center font-black tracking-widest text-lg border-blue-500 focus:border-slate-800 bg-sky-50/30"
                />
              </div>

              <div className="flex items-center justify-between text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setConfirmationResult(null)}
                  className="text-slate-500 hover:underline"
                >
                  Change Number
                </button>
                <button
                  type="button"
                  disabled={countdown > 0 || isLoading}
                  onClick={handleSendOTP}
                  className="text-sky-600 disabled:text-slate-400 hover:underline"
                >
                  {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                </button>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 rounded-2xl font-black text-xs uppercase tracking-wider bg-[#0f172a] hover:bg-[#1e293b] text-white shadow-md"
              >
                {isLoading ? 'Verifying...' : 'Verify OTP & Log In'}
              </Button>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: Email Login */}
      {authMode === 'email' && (
        <form onSubmit={handleEmailAuth} className="space-y-3.5 text-left">
          {isRegisteringUser && (
            <div className="space-y-1">
              <Label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Full Name</Label>
              <div className="relative">
                <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                <Input 
                  type="text"
                  placeholder="John Doe"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  className="pl-10 h-12 rounded-2xl text-xs font-bold border-slate-200"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-[10px] font-black uppercase tracking-wider text-slate-400">EMAIL ADDRESS</Label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
              <Input 
                type="email"
                placeholder="user@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="pl-10 h-12 rounded-2xl text-xs font-bold border-slate-200 focus:border-slate-800"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] font-black uppercase tracking-wider text-slate-400">PASSWORD</Label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
              <Input 
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="pl-10 h-12 rounded-2xl text-xs font-bold border-slate-200 focus:border-slate-800"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 rounded-2xl font-black text-xs uppercase tracking-wider bg-[#0f172a] hover:bg-[#1e293b] text-white shadow-md transition-all"
          >
            {isLoading ? 'Processing...' : (isRegisteringUser ? 'Create Account' : 'Sign In')}
          </Button>

          <div className="text-center pt-1">
            {type === 'student' && (
              <button
                type="button"
                onClick={() => setIsInquiryModalOpen(true)}
                className="text-xs font-bold text-sky-600 hover:underline inline-flex items-center justify-center gap-1 mx-auto"
              >
                <span>Looking for a Library? Submit an Inquiry</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>
      )}

      {/* Divider */}
      <div className="relative flex items-center justify-center my-2">
        <div className="border-t border-slate-200 w-full" />
        <span className="absolute bg-white px-3 text-[10px] font-black tracking-widest text-slate-400 uppercase">
          OR
        </span>
      </div>

      {/* Google Login Button */}
      <Button
        variant="outline"
        onClick={handleGoogleSignIn}
        disabled={isLoading}
        className="w-full h-12 rounded-2xl text-xs font-bold border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-2.5 text-slate-800 shadow-2xs"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
        </svg>
        <span>Continue with Google</span>
      </Button>

      {/* Register New Library Banner Card (Admin/Staff/Owner Registration) */}
      {type !== 'student' && (
        <div className="p-4 rounded-2xl bg-[#f0f9ff] border border-[#e0f2fe] text-center space-y-2.5">
          <p className="text-xs font-bold text-slate-700">
            Want to register a new library on LibStack?
          </p>
          <Button
            type="button"
            onClick={() => setIsRegisterModalOpen(true)}
            className="w-full h-11 rounded-xl bg-[#00a6f4] hover:bg-[#0284c7] text-white font-bold text-xs shadow-md shadow-sky-500/20 flex items-center justify-center gap-1 transition-all"
          >
            Register New Library →
          </Button>
        </div>
      )}

      {/* Footer Legal Terms */}
      <p className="text-[11px] font-medium text-slate-400 text-center pt-1">
        By continuing, you agree to our{' '}
        <a href="#" className="underline hover:text-slate-600">Terms of Service</a>{' '}
        and{' '}
        <a href="#" className="underline hover:text-slate-600">Privacy Policy</a>.
      </p>

      {/* Modal for Library & Admin Registration */}
      <Dialog open={isRegisterModalOpen} onOpenChange={setIsRegisterModalOpen}>
        <DialogContent className="sm:max-w-md p-6 bg-white rounded-3xl border-slate-200 shadow-2xl">
          <DialogHeader className="text-left space-y-1 pb-3 border-b border-slate-100">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 text-sky-700 text-xs font-black w-fit">
              <Building2 className="w-3.5 h-3.5 text-sky-600" />
              <span>Library Admin Registration</span>
            </div>
            <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
              Register New Library Center
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 font-medium">
              Create a new library workspace. You will be assigned as the Primary Library Admin.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRegisterLibrarySubmit} className="space-y-3.5 text-left pt-2">
            <div className="space-y-1">
              <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                Library Name *
              </Label>
              <Input
                type="text"
                required
                placeholder="e.g. StudyNest Reading Library"
                value={regLibraryName}
                onChange={e => setRegLibraryName(e.target.value)}
                className="h-11 rounded-2xl text-xs font-bold border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                Admin / Owner Full Name *
              </Label>
              <Input
                type="text"
                required
                placeholder="e.g. Ankit Pandey"
                value={regAdminName}
                onChange={e => setRegAdminName(e.target.value)}
                className="h-11 rounded-2xl text-xs font-bold border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Email Address *
                </Label>
                <Input
                  type="email"
                  required
                  placeholder="admin@library.com"
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  className="h-11 rounded-2xl text-xs font-bold border-slate-200"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Mobile Number
                </Label>
                <Input
                  type="tel"
                  placeholder="9876543210"
                  value={regPhone}
                  onChange={e => setRegPhone(e.target.value)}
                  className="h-11 rounded-2xl text-xs font-bold border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                Create Password *
              </Label>
              <Input
                type="password"
                required
                placeholder="At least 6 characters"
                value={regPassword}
                onChange={e => setRegPassword(e.target.value)}
                className="h-11 rounded-2xl text-xs font-bold border-slate-200"
              />
            </div>

            <div className="pt-2 flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRegisterModalOpen(false)}
                className="flex-1 h-11 rounded-xl text-xs font-bold border-slate-200"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isLoading}
                className="flex-1 h-11 rounded-xl bg-[#00a6f4] hover:bg-[#0284c7] text-white font-bold text-xs shadow-md shadow-sky-500/20"
              >
                {isLoading ? 'Creating...' : 'Register Library →'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {/* Modal for Student Library Inquiry */}
      <LibraryInquiryModal 
        isOpen={isInquiryModalOpen} 
        onClose={() => setIsInquiryModalOpen(false)} 
      />
    </div>
  );
};
