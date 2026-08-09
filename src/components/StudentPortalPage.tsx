import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import { toast } from './ui/sonner';
import { 
  Library, 
  Search, 
  Sparkles, 
  ArrowRight, 
  User, 
  Smartphone, 
  Building2, 
  QrCode, 
  CheckCircle2, 
  ShieldCheck, 
  BookOpen, 
  KeyRound,
  ChevronRight
} from 'lucide-react';
import { UserProfile } from '../types';

export function StudentPortalPage() {
  const navigate = useNavigate();
  const [libraryCode, setLibraryCode] = useState('');
  const [phoneOrEmail, setPhoneOrEmail] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const handleDemoStudentLogin = () => {
    const demoStudentProfile: UserProfile = {
      uid: 'demo_student_uid',
      email: 'student.demo@libstack.com',
      name: 'Rahul Sharma (Demo Student)',
      phone: '9876543210',
      role: 'student',
      libraryId: 'demo-library',
      accountStatus: 'active',
      approvalStatus: 'approved'
    };

    localStorage.setItem('libstack_user_profile', JSON.stringify(demoStudentProfile));
    window.dispatchEvent(new CustomEvent('demo-login', { detail: demoStudentProfile }));
    toast.success('Logged in as Demo Student!');
    navigate('/student/dashboard');
  };

  const handleOpenLibrary = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = libraryCode.trim().toLowerCase().replace(/\s+/g, '-');
    if (!cleanCode) {
      toast.error('Please enter a library code or slug');
      return;
    }
    navigate(`/s/${cleanCode}`);
  };

  const handleLookupStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneOrEmail.trim()) {
      toast.error('Please enter your registered mobile number or email');
      return;
    }

    setIsSearching(true);
    try {
      const resp = await fetch('/api/auth/lookup-primary-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneOrEmail.replace(/\D/g, ''),
          email: phoneOrEmail.includes('@') ? phoneOrEmail.trim().toLowerCase() : ''
        })
      });

      const data = await resp.json();
      if (data.exists) {
        // Find default library or navigate to demo-library
        toast.success('Account located! Redirecting to student portal...');
        navigate('/s/demo-library');
      } else {
        toast.info('Directing to student login portal...');
        navigate('/s/demo-library');
      }
    } catch (err) {
      navigate('/s/demo-library');
    } finally {
      setIsSearching(false);
    }
  };

  const sampleLibraries = [
    { name: 'Demo Study Hall', code: 'demo-library', seats: '120 Seats', city: 'Delhi NCR' },
    { name: 'StudyNest Reading Room', code: 'studynest', seats: '80 Seats', city: 'Kota' },
    { name: 'Apex Study Library', code: 'apex-study', seats: '150 Seats', city: 'Jaipur' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden flex flex-col justify-between selection:bg-blue-600 selection:text-white">
      {/* Background Gradients */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-blue-200/50 rounded-full blur-3xl opacity-60" />
        <div className="absolute top-1/2 -right-32 w-96 h-96 bg-sky-200/50 rounded-full blur-3xl opacity-60" />
        <div className="absolute bottom-0 left-1/3 w-96 h-96 bg-indigo-100/50 rounded-full blur-3xl opacity-50" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 bg-white/80 backdrop-blur-md border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
          <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-md shadow-blue-500/20 text-white font-black">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-black text-slate-900 tracking-tight">Lib<span className="text-blue-600">Stack</span></span>
            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest -mt-1">Student Portal</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={() => navigate('/admin/login')}
            className="text-xs font-bold rounded-xl h-9 border-slate-300"
          >
            Admin Login
          </Button>
          <Button 
            onClick={handleDemoStudentLogin}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl h-9 shadow-md shadow-blue-600/20"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Quick Demo Student Login
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-4xl mx-auto px-4 py-8 sm:py-12 w-full flex-1 flex flex-col justify-center">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-xs font-black text-blue-700 mb-4 shadow-xs">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <span>Digital Library Student Access</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Log In to Your Study Center Portal
          </h1>
          <p className="text-slate-600 text-sm font-medium mt-2 leading-relaxed">
            Enter your library code, scan front-desk QR, or log in as a demo student to view your seat allocation, study shift, attendance logs, and fee receipts.
          </p>
        </div>

        {/* Action Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          
          {/* Card 1: Quick Demo Student Access */}
          <Card className="border-2 border-blue-200 bg-gradient-to-br from-blue-50/80 via-white to-sky-50/50 shadow-xl rounded-2xl overflow-hidden flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-1">
                <Badge className="bg-blue-600 text-white font-black text-[10px] uppercase tracking-wider px-2.5 py-0.5">
                  1-Click Instant Demo
                </Badge>
                <Sparkles className="w-5 h-5 text-blue-600 animate-pulse" />
              </div>
              <CardTitle className="text-xl font-black text-slate-900">
                Log In as Demo Student
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 font-medium">
                Test all student features immediately without entering credentials.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 pt-2">
              <div className="bg-white/80 border border-blue-100 rounded-xl p-3.5 space-y-2 text-xs text-slate-700">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <User className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Student Name: Rahul Sharma</span>
                </div>
                <div className="flex items-center gap-2 font-medium text-slate-600">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Assigned Seat: #12 (Morning Shift - 8H)</span>
                </div>
                <div className="flex items-center gap-2 font-medium text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Library: Demo Study Hall</span>
                </div>
              </div>

              <Button 
                onClick={handleDemoStudentLogin}
                className="w-full h-12 rounded-xl font-black text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/25 transition-all active:scale-[0.99] flex items-center justify-center gap-2"
              >
                Launch Student Dashboard <ArrowRight className="w-4 h-4" />
              </Button>
            </CardContent>
          </Card>

          {/* Card 2: Find Your Library & Log In */}
          <Card className="border border-slate-200 bg-white shadow-xl rounded-2xl flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-1">
                <Badge variant="outline" className="text-slate-600 font-bold text-[10px] uppercase tracking-wider">
                  Library Direct Access
                </Badge>
                <Building2 className="w-5 h-5 text-slate-400" />
              </div>
              <CardTitle className="text-xl font-black text-slate-900">
                Find Your Library
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 font-medium">
                Enter your library code or select from featured study centers.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 pt-2">
              <form onSubmit={handleOpenLibrary} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="libCode" className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                    Library Code / Slug
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <Input 
                      id="libCode"
                      type="text"
                      placeholder="e.g. demo-library, studynest"
                      value={libraryCode}
                      onChange={e => setLibraryCode(e.target.value)}
                      className="pl-10 h-11 rounded-xl text-xs font-semibold border-slate-200 focus:border-blue-600"
                    />
                  </div>
                </div>

                <Button 
                  type="submit"
                  className="w-full h-11 rounded-xl font-black text-xs bg-slate-900 hover:bg-slate-800 text-white shadow-md flex items-center justify-center gap-2"
                >
                  Open Library Portal <ChevronRight className="w-4 h-4" />
                </Button>
              </form>

              {/* Sample Quick Links */}
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
                  Sample Library Portals:
                </p>
                <div className="flex flex-col gap-1.5">
                  {sampleLibraries.map(lib => (
                    <button
                      key={lib.code}
                      onClick={() => navigate(`/s/${lib.code}`)}
                      className="flex items-center justify-between p-2 px-3 rounded-lg bg-slate-50 hover:bg-blue-50 hover:border-blue-200 border border-slate-200/60 transition-all text-left group"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-800 group-hover:text-blue-700">{lib.name}</p>
                        <p className="text-[10px] text-slate-500">{lib.city} • {lib.seats}</p>
                      </div>
                      <span className="text-[10px] font-bold text-blue-600 group-hover:underline">Login →</span>
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

        </div>

        {/* Mobile/Email Quick Lookup Form */}
        <Card className="mt-6 border border-slate-200 bg-white shadow-md rounded-2xl p-5">
          <form onSubmit={handleLookupStudent} className="flex flex-col sm:flex-row items-center gap-3">
            <div className="flex-1 w-full space-y-1">
              <Label htmlFor="phoneEmail" className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                Log In with Registered Mobile or Email
              </Label>
              <div className="relative">
                <Smartphone className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <Input 
                  id="phoneEmail"
                  type="text"
                  placeholder="Enter 10-digit Mobile Number or Email"
                  value={phoneOrEmail}
                  onChange={e => setPhoneOrEmail(e.target.value)}
                  className="pl-10 h-11 rounded-xl text-xs font-semibold border-slate-200"
                />
              </div>
            </div>
            <Button 
              type="submit"
              disabled={isSearching}
              className="w-full sm:w-auto h-11 px-6 mt-auto rounded-xl font-black text-xs bg-blue-600 hover:bg-blue-700 text-white shadow-md shrink-0"
            >
              {isSearching ? 'Searching...' : 'Log In as Student'}
            </Button>
          </form>
        </Card>
      </main>

      {/* Footer */}
      <footer className="relative z-10 bg-white border-t border-slate-200 py-4 text-center text-xs font-medium text-slate-500">
        LibStack Student Access System • All Rights Reserved © 2026
      </footer>
    </div>
  );
}
