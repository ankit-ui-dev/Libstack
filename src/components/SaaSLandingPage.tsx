import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSubscriptionPlans } from '../services/subscriptionService';
import { 
  Building2, 
  QrCode, 
  Armchair, 
  TrendingUp, 
  Receipt, 
  ShieldCheck, 
  Users, 
  CheckCircle2, 
  XCircle, 
  ChevronRight, 
  Sparkles, 
  ArrowRight, 
  HelpCircle, 
  Lock, 
  Zap, 
  ChevronDown,
  Layers,
  Check,
  Star,
  Clock,
  Smartphone
} from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';

interface SaaSLandingPageProps {
  notice?: string;
}

export const SaaSLandingPage: React.FC<SaaSLandingPageProps> = ({ notice }) => {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const faqs = [
    {
      q: "Why is LibStack ranked #1 for Digital Library Management Software in India?",
      a: "LibStack is India's leading Digital Library Management System built specifically for reading rooms, study centers, and self-study libraries. It provides complete automation including visual seat layout floorplans, multi-shift booking (4H, 6H, 8H, 12H, 20H), contactless QR student attendance, automated WhatsApp payment reminders, and real-time revenue analytics."
    },
    {
      q: "How does Digital Library seat allocation and shift timing work?",
      a: "LibStack features an interactive Seat Allocation Floorplan and Seat Inspector matrix. You can define custom operating hours (e.g. 02:00 AM to 10:00 PM or 24 Hours) and allocate seats across multiple study shifts without double-booking. The system automatically calculates vacancy windows and recommends optimal available slots."
    },
    {
      q: "How do students log in and scan QR codes for contactless attendance?",
      a: "Every library gets a dedicated branded public portal (e.g. /s/your-library-slug). Students can open your custom URL or scan a front-desk QR code on their mobile phones to mark entry/exit check-ins, view their allocated seat, check membership expiry dates, and download GST payment receipts."
    },
    {
      q: "Can I manage multiple library branches and staff members?",
      a: "Yes! LibStack's multi-tenant architecture lets you seamlessly connect multiple library locations under one centralized account. Assign granular staff permissions, track branch-wise student attendance registers, and monitor consolidated financial revenue reports in real-time."
    },
    {
      q: "Does LibStack support automated WhatsApp fee reminders and receipts?",
      a: "Yes, LibStack includes an automated payment dues engine. Send single-click WhatsApp and SMS reminders to students with upcoming or overdue fees, generate digital GST invoices, and track pending membership balances effortlessly."
    },
    {
      q: "Can I try LibStack for free before purchasing?",
      a: "Yes, we offer a 100% risk-free 7-day trial. Test all premium library ERP features in your own study hall. If you're not completely satisfied within your first week, cancel with a single click for a 100% full refund with no questions asked."
    }
  ];

  const features = [
    {
      icon: <QrCode className="w-6 h-6 text-blue-600" />,
      title: "Contactless QR Check-in",
      desc: "Speed up front-desk operations with instant QR scans for student entry/exit and real-time attendance logs."
    },
    {
      icon: <Armchair className="w-6 h-6 text-blue-600" />,
      title: "Visual Seat Allocation",
      desc: "Interactive floor plans prevent double-booking, manage shift timings, and track reserved vs available seats."
    },
    {
      icon: <Receipt className="w-6 h-6 text-blue-600" />,
      title: "Automated Fee Collection",
      desc: "Send automated WhatsApp/SMS reminders, generate digital GST receipts, and track pending dues effortlessly."
    },
    {
      icon: <Building2 className="w-6 h-6 text-blue-600" />,
      title: "Multi-Tenant & Custom URLs",
      desc: "Get your own dedicated public login portal (/s/your-slug) complete with your library branding, logo, and theme."
    },
    {
      icon: <TrendingUp className="w-6 h-6 text-blue-600" />,
      title: "Real-time Revenue Analytics",
      desc: "Track monthly growth, seat occupancy rates, shift performance, and financial metrics with crisp visual reports."
    },
    {
      icon: <ShieldCheck className="w-6 h-6 text-blue-600" />,
      title: "Staff Roles & Audit Logs",
      desc: "Assign granular staff permissions and maintain a complete audit trail of every attendance and payment edit."
    }
  ];

  const comparisonRows = [
    { feature: "Dedicated Branded Login URL (/s/slug)", libstack: true, manual: false, legacy: false },
    { feature: "Instant QR Code Check-in / Check-out", libstack: true, manual: false, legacy: false },
    { feature: "Automated Fee Reminders via WhatsApp", libstack: true, manual: false, legacy: false },
    { feature: "Interactive Floor Plan & Seat Matrix", libstack: true, manual: false, legacy: "Basic" },
    { feature: "Multi-Branch Management Dashboard", libstack: true, manual: false, legacy: false },
    { feature: "Real-time Dues & Renewal Tracking", libstack: true, manual: false, legacy: true },
    { feature: "Role-Based Staff Access & Audit Trail", libstack: true, manual: false, legacy: false },
    { feature: "Cloud Data Backup & 99.9% Uptime", libstack: true, manual: false, legacy: false },
  ];

  const defaultFilteredPlans = [
    {
      id: "micro",
      name: "50 Seats",
      badge: "Micro Library",
      desc: "Perfect for boutique reading rooms and small study centers.",
      yearlyPrice: "799",
      monthlyPrice: "999",
      isPopular: false,
      features: [
        "Up to 50 Active Seats",
        "Branded Public Login URL (/s/slug)",
        "QR Code Entry & Exit System",
        "Automated Fee Reminders",
        "Basic Revenue Reports"
      ]
    },
    {
      id: "standard",
      name: "100 Seats",
      badge: "Standard",
      desc: "Ideal for growing independent libraries and study halls.",
      yearlyPrice: "999",
      monthlyPrice: "1,249",
      isPopular: false,
      features: [
        "Up to 100 Active Seats",
        "Branded Public Login URL (/s/slug)",
        "QR Code Entry & Exit System",
        "WhatsApp & SMS Payment Reminders",
        "Interactive Seat Layout Grid"
      ]
    },
    {
      id: "growth",
      name: "200 Seats",
      badge: "Growth Pro",
      desc: "Designed for high-capacity study libraries and multi-shift centers.",
      yearlyPrice: "1,599",
      monthlyPrice: "1,799",
      isPopular: true,
      features: [
        "Up to 200 Active Seats",
        "All Standard Features Included",
        "WhatsApp Automated Reminders",
        "Real-time Dues & Revenue Analytics",
        "Staff Access & Permission Control",
        "Priority Customer Support"
      ]
    },
    {
      id: "enterprise",
      name: "Unlimited Seats",
      badge: "Enterprise",
      desc: "For library chains, coaching centers, and large-scale institutions.",
      yearlyPrice: "2,999",
      monthlyPrice: "3,599",
      isPopular: false,
      features: [
        "Unlimited Seats & Branches",
        "All Growth Pro Features",
        "Multi-Branch Central Dashboard",
        "Dedicated Account Manager",
        "Custom API & Data Export Logs",
        "24/7 SLA Priority Support"
      ]
    }
  ];

  const [plans, setPlans] = useState<any[]>(defaultFilteredPlans);

  useEffect(() => {
    let active = true;
    const loadPlans = async () => {
      try {
        const fetched = await getSubscriptionPlans();
        if (active && fetched && fetched.length > 0) {
          const filtered = fetched.filter(p => !p.isCustom && p.id !== 'custom' && p.isActive !== false);
          
          const mapped = filtered.map(p => {
            const seatLimit = p.seatLimit;
            let badge = "Micro Library";
            let desc = p.description || "Perfect for boutique reading rooms and small study centers.";
            let featuresList = p.features && p.features.length > 0 ? p.features : [
              `Up to ${seatLimit} Active Students`,
              "Branded Public Login URL (/s/slug)",
              "QR Code Entry & Exit System",
              "Automated Payment Reminders",
              "Basic Attendance Reports"
            ];
            let isPopular = false;

            if (seatLimit > 50 && seatLimit <= 100) {
              badge = "Standard";
              desc = p.description || "Ideal for growing independent libraries and study halls.";
              featuresList = p.features && p.features.length > 0 ? p.features : [
                `Up to ${seatLimit} Active Students`,
                "Branded Public Login URL (/s/slug)",
                "QR Code Entry & Exit System",
                "WhatsApp & SMS Payment Reminders",
                "Interactive Seat Layout Grid",
                "Attendance & Overtime Alerts"
              ];
            } else if (seatLimit > 100 && seatLimit <= 200) {
              badge = "Growth Pro";
              desc = p.description || "Designed for high-capacity study libraries and multi-shift centers.";
              featuresList = p.features && p.features.length > 0 ? p.features : [
                `Up to ${seatLimit} Active Students`,
                "Priority Customer Support",
                "Advanced Revenue Analytics",
                "WhatsApp Automated Reminders",
                "Staff Access & Permission Control",
                "Full Feature Access"
              ];
              isPopular = true;
            } else if (seatLimit > 200) {
              badge = "Enterprise";
              desc = p.description || "For library chains, coaching centers, and large-scale institutions.";
              featuresList = p.features && p.features.length > 0 ? p.features : [
                `Up to ${seatLimit} Active Students`,
                "All Growth Pro Features Included",
                "Multi-Branch Central Dashboard",
                "Dedicated Account Manager",
                "Custom Branding & SLA Guarantee",
                "Priority Customer Support"
              ];
            }

            const monthlyVal = p.price;
            const yearlyVal = Math.round(p.price * 0.8);

            return {
              id: p.id,
              name: p.name || `${seatLimit} Seats`,
              badge,
              desc,
              yearlyPrice: yearlyVal.toLocaleString('en-IN'),
              monthlyPrice: monthlyVal.toLocaleString('en-IN'),
              isPopular,
              features: featuresList
            };
          });

          // Sort plans by price
          mapped.sort((a, b) => {
            const priceA = parseFloat(a.monthlyPrice.replace(/,/g, ''));
            const priceB = parseFloat(b.monthlyPrice.replace(/,/g, ''));
            return priceA - priceB;
          });

          if (mapped.length > 0) {
            setPlans(mapped);
          }
        }
      } catch (err) {
        console.error("Failed to load subscription plans from Firestore", err);
      }
    };
    loadPlans();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-blue-600 selection:text-white overflow-x-hidden w-full">
      {/* Background Subtle Light Blue Mesh Gradients */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 -left-40 w-[30rem] h-[30rem] bg-blue-100/80 rounded-full blur-3xl opacity-70" />
        <div className="absolute top-1/3 -right-40 w-[30rem] h-[30rem] bg-sky-100/80 rounded-full blur-3xl opacity-70" />
        <div className="absolute bottom-10 left-1/4 w-[30rem] h-[30rem] bg-indigo-50/80 rounded-full blur-3xl opacity-60" />
      </div>

      {/* Top Notice Banner if user was redirected from generic path */}
      {notice && (
        <div className="relative z-50 bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-amber-900 text-xs font-semibold flex items-center justify-center gap-2">
          <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-white/90 border-b border-slate-200/80 shadow-xs w-full">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 cursor-pointer shrink-0" onClick={() => navigate('/')}>
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
              <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div>
              <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900">Lib<span className="text-blue-600">Stack</span></span>
              <span className="block text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wider sm:tracking-widest -mt-1">Library OS</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600">
            <a href="#features" className="hover:text-blue-600 transition-colors">Features</a>
            <a href="#workflow" className="hover:text-blue-600 transition-colors">How it Works</a>
            <a href="#comparison" className="hover:text-blue-600 transition-colors">Why LibStack</a>
            <a href="#pricing" className="hover:text-blue-600 transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-blue-600 transition-colors">FAQ</a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <Button 
              variant="outline"
              onClick={() => navigate('/login')}
              className="text-xs font-bold h-9 px-2.5 sm:px-3.5 border-slate-300 text-slate-800 hover:bg-slate-100 rounded-xl shrink-0 whitespace-nowrap"
            >
              Sign In
            </Button>
            <Button 
              onClick={() => navigate('/register', { state: { from: 'landing' } })}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold h-9 px-3 sm:px-4 rounded-xl shadow-md shadow-blue-600/20 shrink-0 whitespace-nowrap"
            >
              <span className="sm:hidden">Free Trial</span>
              <span className="hidden sm:inline">Start 7-Day Free Trial</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 w-full overflow-x-hidden">
        {/* Hero Section */}
        <section className="pt-12 sm:pt-16 pb-16 sm:pb-20 md:pt-24 md:pb-28 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center justify-center gap-2 px-3 sm:px-4.5 py-2 rounded-full bg-blue-50 border border-blue-200 text-xs sm:text-sm font-black text-blue-700 mb-6 sm:mb-8 shadow-xs max-w-full text-center">
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="leading-tight">🏆 #1 Digital Library Management Software & Study Centre Automation in India</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-slate-900 tracking-tight leading-[1.1] max-w-5xl mx-auto">
            India's #1 Digital Library Management Software & <span className="bg-gradient-to-r from-blue-600 via-sky-600 to-indigo-600 bg-clip-text text-transparent">Reading Room ERP</span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-600 max-w-4xl mx-auto font-medium leading-relaxed">
            All-in-one <strong className="text-slate-800">Digital Library Software</strong> for study centres, reading rooms, and self-study libraries in India. Automate visual seat booking, contactless QR student attendance, shift timings (4H, 6H, 8H, 12H, 20H), WhatsApp monthly fee reminders, digital GST receipts, and multi-branch revenue reports effortlessly.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto">
            <Button 
              onClick={() => navigate('/register', { state: { from: 'landing' } })}
              size="lg"
              className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold h-12 px-8 rounded-xl shadow-xl shadow-blue-600/25 flex items-center justify-center gap-2 text-base"
            >
              Start 7-Day Free Trial <ArrowRight className="w-5 h-5" />
            </Button>
            <Button 
              onClick={() => navigate('/login')}
              variant="outline"
              size="lg"
              className="w-full sm:w-auto border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold h-12 px-8 rounded-xl text-base shadow-xs"
            >
              Sign In
            </Button>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-600 font-semibold">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600" /> No credit card required upfront
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600" /> 100% Money-Back Guarantee
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600" /> Setup in under 2 minutes
            </span>
          </div>

          {/* Hero High-Fidelity Interactive Dashboard Mockup */}
          <div className="mt-16 mx-auto max-w-7xl px-4 text-left">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Left Side: Premium Feature Highlights */}
              <div className="lg:col-span-3 space-y-4">
                <div className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-4">Core Capabilities</div>
                
                <div className="p-4 rounded-xl bg-white/60 border border-slate-200/50 hover:bg-white hover:shadow-md transition-all cursor-pointer group">
                  <div className="flex items-start gap-3">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 mt-1.5 shadow-[0_0_10px_#10b981]"></span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Live Seat Availability</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Real-time occupancy tracking for every seat layout.</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/60 border border-slate-200/50 hover:bg-white hover:shadow-md transition-all cursor-pointer group">
                  <div className="flex items-start gap-3">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-violet-500 mt-1.5 shadow-[0_0_10px_#8b5cf6]"></span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Multi-Shift Allocation</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Seamlessly schedule seats across multiple shifts.</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/60 border border-slate-200/50 hover:bg-white hover:shadow-md transition-all cursor-pointer group">
                  <div className="flex items-start gap-3">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-blue-500 mt-1.5 shadow-[0_0_10px_#3b82f6]"></span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Dynamic Shift Timing</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Flexible slot mapping (Morning, Afternoon, Evening).</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/60 border border-slate-200/50 hover:bg-white hover:shadow-md transition-all cursor-pointer group">
                  <div className="flex items-start gap-3">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-sky-400 mt-1.5 shadow-[0_0_10px_#38bdf8]"></span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Full-Day Seat Control</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Manage full-day, partial, and custom duration slots.</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/60 border border-slate-200/50 hover:bg-white hover:shadow-md transition-all cursor-pointer group">
                  <div className="flex items-start gap-3">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-indigo-500 mt-1.5 shadow-[0_0_10px_#6366f1]"></span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">One-Click Assignment</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Instantly allocate seats to students with a single click.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Center & Right Combined: Interactive App Frame */}
              <div className="lg:col-span-9 space-y-6">
                
                {/* Simulated Web Application Wrapper */}
                <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-2.5 sm:p-5 shadow-2xl shadow-slate-900/10 overflow-hidden bg-gradient-to-b from-slate-50 to-slate-100 w-full max-w-full">
                  
                  {/* Browser Window Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3 mb-4 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex gap-1 shrink-0">
                        <div className="w-2.5 h-2.5 rounded-full bg-red-400/90" />
                        <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/90" />
                        <div className="w-2.5 h-2.5 rounded-full bg-green-400/90" />
                      </div>
                      <div className="h-6 px-2.5 bg-white border border-slate-200 rounded-md text-[10px] font-mono text-slate-500 flex items-center max-w-[130px] sm:max-w-[200px] truncate shadow-xs">
                        libstack.app/admin/dashboard
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider hidden xs:inline sm:inline">Live Library OS Demo</span>
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider xs:hidden sm:hidden">Live Demo</span>
                    </div>
                  </div>

                  {/* App Layout */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 w-full">
                    
                    {/* Mock Sidebar */}
                    <div className="md:col-span-3 bg-white rounded-xl border border-slate-200/80 p-3 space-y-1.5 hidden md:block">
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-600 font-bold text-xs">
                        <Building2 className="w-4 h-4 shrink-0" />
                        <span>Overview</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-50 font-semibold text-xs cursor-pointer transition-all">
                        <Users className="w-4 h-4 shrink-0" />
                        <span>Students</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-50 font-semibold text-xs cursor-pointer transition-all">
                        <Armchair className="w-4 h-4 shrink-0" />
                        <span>Seats & Layout</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-50 font-semibold text-xs cursor-pointer transition-all">
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>Attendance</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-50 font-semibold text-xs cursor-pointer transition-all">
                        <Receipt className="w-4 h-4 shrink-0" />
                        <span>Payments</span>
                      </div>
                    </div>

                    {/* Mock Main Dashboard Content */}
                    <div className="md:col-span-9 space-y-4 min-w-0">
                      
                      {/* Dashboard Top Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
                        <div>
                          <h3 className="text-sm sm:text-base font-black text-slate-900">Seats Plan Layout</h3>
                          <p className="text-[10px] sm:text-[11px] text-slate-500">Manage real-time study slots, seat categories, and occupancy rates.</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[9px] sm:text-[10px] bg-slate-100 border border-slate-200 font-bold px-2 py-1 rounded text-slate-600">All Floors</span>
                          <span className="text-[9px] sm:text-[10px] bg-blue-50 border border-blue-100 font-bold px-2 py-1 rounded text-blue-600">All Shifts</span>
                        </div>
                      </div>

                      {/* Mock Core Metrics */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                        <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200/80 shadow-xs">
                          <span className="block text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase">Total Seats</span>
                          <span className="text-base sm:text-lg font-black text-slate-800">80</span>
                        </div>
                        <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200/80 shadow-xs">
                          <span className="block text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase">Occupied Slots</span>
                          <span className="text-base sm:text-lg font-black text-blue-600">31</span>
                        </div>
                        <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200/80 shadow-xs">
                          <span className="block text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase">Available</span>
                          <span className="text-base sm:text-lg font-black text-emerald-600">49</span>
                        </div>
                        <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200/80 shadow-xs">
                          <span className="block text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase">Deactivated</span>
                          <span className="text-base sm:text-lg font-black text-slate-400">0</span>
                        </div>
                      </div>

                      {/* Interactive Section: Seats Grid + Detail Overlay */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4">
                        
                        {/* Interactive Grid (Left in Inner layout) */}
                        <div className="md:col-span-7 bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/80 shadow-xs space-y-2.5">
                          <div className="flex items-center justify-between text-[10px] font-bold border-b border-slate-100 pb-2">
                            <span className="text-slate-600">Live Seat Matrix (Floor 1)</span>
                            <div className="flex gap-2 text-[9px]">
                              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Avail</span>
                              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Occu</span>
                              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Expire</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                            {[
                              { id: "F-1", type: "Regular", status: "avail" },
                              { id: "F-10", type: "Premium", status: "occu" },
                              { id: "F-11", type: "Regular", status: "avail" },
                              { id: "F-12", type: "Regular", status: "occu" },
                              { id: "F-13", type: "Regular", status: "avail" },
                              { id: "F-14", type: "Regular", status: "avail" },
                              { id: "F-15", type: "Premium", status: "expire" },
                              { id: "F-16", type: "Regular", status: "active-detail" },
                              { id: "F-17", type: "Regular", status: "occu" },
                              { id: "F-18", type: "Regular", status: "avail" },
                              { id: "G-1", type: "Regular", status: "avail" },
                              { id: "G-15", type: "Premium", status: "occu" },
                            ].map((seat, sIdx) => {
                              let bgClass = "bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100";
                              if (seat.status === "occu") {
                                bgClass = "bg-blue-50 border-blue-100 text-blue-700 hover:bg-blue-100";
                              } else if (seat.status === "expire") {
                                bgClass = "bg-amber-50 border-amber-100 text-amber-700 hover:bg-amber-100 animate-pulse";
                              } else if (seat.status === "active-detail") {
                                bgClass = "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/20 scale-105 ring-2 ring-blue-600/10";
                              }

                              return (
                                <div 
                                  key={sIdx} 
                                  className={`p-1.5 sm:p-2 rounded-lg border text-center transition-all cursor-pointer ${bgClass}`}
                                >
                                  <div className="text-[10px] font-black">{seat.id}</div>
                                  <div className="text-[7px] uppercase tracking-wide opacity-80 mt-0.5">{seat.type}</div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Seat Details Popover Panel (Right in Inner layout) */}
                        <div className="md:col-span-5 bg-white p-3.5 rounded-xl border-2 border-blue-500 shadow-lg relative flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
                              <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                                <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shadow-sm" /> Seat #F-16
                              </h4>
                              <span className="text-[8px] uppercase tracking-widest font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-700">active</span>
                            </div>

                            <div className="space-y-2 text-[11px] text-slate-600">
                              <div>
                                <span className="text-slate-400 block text-[9px] uppercase font-bold">Assigned Student</span>
                                <span className="font-bold text-slate-800 text-xs">Priya Sharma</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block text-[9px] uppercase font-bold">Phone Number</span>
                                <span className="font-semibold text-slate-800">+91 98765 43217</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block text-[9px] uppercase font-bold">Shift Timings</span>
                                <div className="flex items-center gap-1 mt-1">
                                  <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 text-[8px] font-bold rounded">Morning</span>
                                  <span className="text-slate-300">|</span>
                                  <span className="text-[9px] font-mono text-slate-500">06:00 - 14:00</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-100">
                            <Button size="sm" variant="outline" className="w-full h-8 text-[11px] font-bold border-red-200 hover:bg-red-50 hover:text-red-700 text-red-600 rounded-lg flex items-center justify-center gap-1">
                              Vacate Seat
                            </Button>
                          </div>
                        </div>

                      </div>

                    </div>
                  </div>

                  {/* Mock Stats Cards Row with elegant mini Sparklines */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mt-4">
                    
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 block uppercase">Seats Available</span>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="text-base font-black text-slate-800">49</span>
                          <span className="text-[9px] font-semibold text-emerald-600">61.25%</span>
                        </div>
                      </div>
                      <div className="w-12 h-6 flex items-end">
                        <svg className="w-full h-full text-emerald-500 opacity-60" viewBox="0 0 50 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M0,15 L10,12 L20,16 L30,10 L40,12 L50,5" />
                        </svg>
                      </div>
                    </div>

                    <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 block uppercase">Occupied Seats</span>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="text-base font-black text-slate-800">31</span>
                          <span className="text-[9px] font-semibold text-blue-600">38.75%</span>
                        </div>
                      </div>
                      <div className="w-12 h-6 flex items-end">
                        <svg className="w-full h-full text-blue-500 opacity-60" viewBox="0 0 50 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M0,18 L10,14 L20,10 L30,12 L40,8 L50,2" />
                        </svg>
                      </div>
                    </div>

                    <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 block uppercase">Expiring Soon</span>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="text-base font-black text-amber-600">4</span>
                          <span className="text-[9px] font-semibold text-amber-500">Next 7 days</span>
                        </div>
                      </div>
                      <div className="w-12 h-6 flex items-end">
                        <svg className="w-full h-full text-amber-500 opacity-60" viewBox="0 0 50 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M0,15 L10,14 L20,12 L30,15 L40,10 L50,11" />
                        </svg>
                      </div>
                    </div>

                    <div className="bg-gradient-to-tr from-violet-600 to-indigo-700 p-3.5 rounded-xl text-white shadow-md flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[9px] font-bold text-white/75 block uppercase">Optimization</span>
                        <span className="text-[11px] font-bold block mt-0.5">6 Reallocations</span>
                        <span className="text-[8px] bg-white/20 text-white px-1 py-0.5 rounded font-bold block mt-1 w-max">AI Smart Suggest</span>
                      </div>
                      <Button size="sm" className="h-6 text-[8px] font-bold bg-white text-indigo-700 hover:bg-slate-100 rounded shadow-xs px-2 py-0">
                        Optimize
                      </Button>
                    </div>

                  </div>

                </div>

                {/* Right Bottom Features: Secondary Cards Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-white/75 border border-slate-200/50 rounded-xl hover:bg-white transition-all shadow-xs">
                    <h5 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> WhatsApp Reminders
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      Instant single-click messages for pending fee collections, renewals, and slot allocations directly from student listings.
                    </p>
                  </div>
                  <div className="p-4 bg-white/75 border border-slate-200/50 rounded-xl hover:bg-white transition-all shadow-xs">
                    <h5 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Expiry Notification Engine
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      Automatic visual indicator highlights whenever a student's active plan subscription is near its expiry date.
                    </p>
                  </div>
                  <div className="p-4 bg-white/75 border border-slate-200/50 rounded-xl hover:bg-white transition-all shadow-xs">
                    <h5 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> Dynamic Seating Sorter
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      Sort and filter layout views based on student login states, seat status codes, floors, and customized category configurations.
                    </p>
                  </div>
                </div>

              </div>

            </div>
          </div>
        </section>

        {/* Organic SEO Passive Content Section */}
        <section className="py-20 bg-slate-900 text-white border-y border-slate-800 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <span className="text-xs font-black text-blue-400 uppercase tracking-widest bg-blue-950/80 border border-blue-800/80 px-3.5 py-1.5 rounded-full inline-block mb-3">
                Organic SEO & Digital Library ERP
              </span>
              <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                India's #1 Digital Library Management Software & Study Centre Automation
              </h2>
              <p className="text-slate-300 mt-4 text-base leading-relaxed">
                Empowering 1000+ modern study centers, reading halls, and self-study libraries with end-to-end cloud ERP automation.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              <div className="bg-slate-800/80 border border-slate-700/80 p-6 rounded-2xl space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">
                  01
                </div>
                <h3 className="text-lg font-black text-white">Smart Visual Seat Allocation Software</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Eliminate double-booking with interactive floorplan seat matrixes. Assign students to 4H, 6H, 8H, 12H, and 20H shifts with live vacancy tracking and automated inspector tools.
                </p>
                <div className="pt-2 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-700 text-blue-300">Seat Booking ERP</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-700 text-blue-300">Shift Matrix</span>
                </div>
              </div>

              <div className="bg-slate-800/80 border border-slate-700/80 p-6 rounded-2xl space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  02
                </div>
                <h3 className="text-lg font-black text-white">Contactless QR Student Attendance</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Students scan a dedicated front-desk QR code upon entering. Instantly record check-in/check-out timestamps, log study hours, and monitor live attendance logs on admin screens.
                </p>
                <div className="pt-2 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-700 text-emerald-300">QR Check-in</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-700 text-emerald-300">Attendance Log</span>
                </div>
              </div>

              <div className="bg-slate-800/80 border border-slate-700/80 p-6 rounded-2xl space-y-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold">
                  03
                </div>
                <h3 className="text-lg font-black text-white">Automated WhatsApp Fee Reminders & GST Receipts</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Send automated WhatsApp alerts for upcoming membership renewals and overdue balances. Generate professional digital GST receipts with single-click PDF downloads.
                </p>
                <div className="pt-2 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-700 text-purple-300">WhatsApp Dues</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-700 text-purple-300">Digital Billing</span>
                </div>
              </div>
            </div>

            {/* Keyword Banner Footer for Organic SEO */}
            <div className="mt-12 bg-slate-800/50 border border-slate-700/60 p-6 rounded-2xl text-center space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">Pan-India Study Centre Software Coverage</h4>
              <p className="text-xs text-slate-300 font-medium max-w-4xl mx-auto leading-relaxed">
                Trusted digital library software used in Delhi NCR, Kota (Rajasthan), Patna (Bihar), Jaipur, Lucknow, Kanpur, Indore, Pune, Hyderabad, Varanasi, Ranchi, Ahmedabad, Chandigarh, Bhopal, and across libraries in India.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-[11px] font-bold text-blue-400">
                <span>#1 Digital Library Software</span> • 
                <span>Reading Room Management Software</span> • 
                <span>Library ERP India</span> • 
                <span>Study Hall Seat Booking</span> • 
                <span>Library Attendance App</span>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">Built for Library Owners</span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-2">Everything You Need to Scale Your Library</h2>
            <p className="text-slate-600 mt-3 text-base">Replace messy physical registers and outdated spreadsheets with a unified cloud management platform.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, idx) => (
              <Card key={idx} className="bg-white border-slate-200 hover:border-blue-300 hover:shadow-lg transition-all duration-200">
                <CardContent className="p-6">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center mb-5">
                    {f.icon}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">{f.title}</h3>
                  <p className="text-slate-600 text-sm leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* 4-Step Workflow */}
        <section id="workflow" className="py-20 bg-white border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">Simple Onboarding</span>
              <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-2">Get Up & Running in 4 Easy Steps</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { step: "01", title: "Create Library Account", desc: "Sign up in 60 seconds and claim your unique library URL (/s/your-slug)." },
                { step: "02", title: "Configure Seats & Plans", desc: "Define shift timings, pricing tiers, and visual seat layouts." },
                { step: "03", title: "Share Student URL", desc: "Give students your branded URL or place front-desk QR codes." },
                { step: "04", title: "Automate Operations", desc: "Track live attendance, send fee reminders, and analyze revenue." }
              ].map((s, idx) => (
                <div key={idx} className="p-6 rounded-1xl bg-slate-50 border border-slate-200/80 relative">
                  <span className="text-3xl font-black text-blue-600/30 font-mono mb-2 block">{s.step}</span>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">{s.title}</h3>
                  <p className="text-slate-600 text-sm">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Comparison Chart */}
        <section id="comparison" className="py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">Comparison</span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-2">Why Upgrade to LibStack?</h2>
          </div>

          <div className="rounded-1xl border border-slate-200 bg-white overflow-hidden shadow-lg">
            <div className="grid grid-cols-12 bg-slate-100 p-4 font-bold text-xs text-slate-700 border-b border-slate-200">
              <div className="col-span-6 sm:col-span-6">Features</div>
              <div className="col-span-3 sm:col-span-3 text-center text-blue-700">LibStack OS</div>
              <div className="col-span-3 sm:col-span-3 text-center text-slate-400">Manual Registers</div>
            </div>

            <div className="divide-y divide-slate-100 text-sm">
              {comparisonRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 p-4 items-center">
                  <div className="col-span-6 sm:col-span-6 font-semibold text-slate-800">{row.feature}</div>
                  <div className="col-span-3 sm:col-span-3 flex justify-center text-emerald-600 font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div className="col-span-3 sm:col-span-3 flex justify-center text-slate-300">
                    <XCircle className="w-5 h-5 text-slate-300" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing & 100% Risk-Free Guarantee */}
        <section id="pricing" className="py-20 bg-slate-100/70 border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">Simple Transparent Pricing</span>
              <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-2">Start Your 7-Day Free Trial Today</h2>
              
              {/* Billing Toggle */}
              <div className="mt-6 inline-flex items-center bg-white p-1.5 rounded-xl border border-slate-200 shadow-xs text-xs font-bold">
                <button 
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-2 rounded-lg transition-all ${billingCycle === 'monthly' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  Monthly Billing
                </button>
                <button 
                  onClick={() => setBillingCycle('yearly')}
                  className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 ${billingCycle === 'yearly' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  Yearly Billing <span className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded font-black">20% OFF</span>
                </button>
              </div>
            </div>

            {/* 100% Risk-Free Guarantee Banner */}
            <div className="max-w-4xl mx-auto mb-12 p-6 rounded-1xl bg-gradient-to-r from-blue-50 via-white to-blue-50 border border-blue-200 text-center shadow-md relative overflow-hidden">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-left">
                <div className="w-14 h-14 rounded-1xl bg-blue-600 flex items-center justify-center shrink-0 text-white shadow-md shadow-blue-500/20">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    100% Risk-Free Guarantee
                  </h3>
                  <p className="text-slate-600 text-sm mt-1 leading-relaxed">
                    Try LibStack for 7 days. If it does not transform your library operations, cancel anytime within the first week for a full refund—no questions asked.
                  </p>
                </div>
              </div>
            </div>

            {/* 4 Pricing Tiers */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
              {plans.map((plan, idx) => (
                <Card 
                  key={idx} 
                  className={`p-6 flex flex-col justify-between transition-all duration-200 relative !overflow-visible ${
                    plan.isPopular 
                      ? 'bg-white border-2 border-blue-600 shadow-xl shadow-blue-600/10 z-10' 
                      : 'bg-white border-slate-200 shadow-sm hover:border-slate-300'
                  }`}
                >
                  {plan.isPopular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-[10px] uppercase font-black px-3 py-1 rounded-full tracking-wider shadow-md">
                      Most Popular
                    </div>
                  )}
                  <div>
                    <span className="inline-block text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-md mb-2">
                      {plan.badge}
                    </span>
                    <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                    <p className="text-xs text-slate-500 mt-1 h-10 leading-relaxed">{plan.desc}</p>
                    
                    <div className="my-5 pb-5 border-b border-slate-100">
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-black text-slate-900">
                          ₹{billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice}
                        </span>
                        <span className="text-slate-500 text-xs font-semibold"> / month</span>
                      </div>
                      <p className="text-[11px] text-slate-400 font-medium mt-1">
                        {billingCycle === 'yearly' ? 'Billed annually (20% discount applied)' : 'Billed monthly'}
                      </p>
                    </div>

                    <ul className="space-y-2.5 text-xs text-slate-700 mb-6">
                      {plan.features.map((feat: string, fIdx: number) => (
                        <li key={fIdx} className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button 
                    onClick={() => navigate('/register', { state: { from: 'landing' } })}
                    className={`w-full font-bold h-11 text-xs rounded-xl ${
                      plan.isPopular 
                        ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20' 
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    Start 7-Day Free Trial
                  </Button>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">Got Questions?</span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-2">Frequently Asked Questions</h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <div 
                key={idx} 
                className="rounded-1xl border border-slate-200 bg-white overflow-hidden shadow-xs transition-all"
              >
                <button 
                  onClick={() => toggleFaq(idx)}
                  className="w-full p-5 text-left font-bold text-slate-900 flex items-center justify-between text-base gap-4 hover:text-blue-600 transition-colors"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${openFaq === idx ? 'rotate-180 text-blue-600' : ''}`} />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-4">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-center">
          <div className="p-10 rounded-3xl bg-gradient-to-tr from-blue-600 via-blue-700 to-indigo-800 text-white shadow-2xl shadow-blue-600/20 relative overflow-hidden">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight">Ready to Modernize Your Library?</h2>
            <p className="mt-4 text-blue-100 text-base max-w-2xl mx-auto font-medium">
              Join hundreds of modern library owners using LibStack to automate attendance, seat management, and subscription revenue.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row justify-center items-center gap-4">
              <Button 
                onClick={() => navigate('/register', { state: { from: 'landing' } })}
                size="lg"
                className="w-full sm:w-auto bg-white hover:bg-slate-100 text-blue-700 font-bold h-12 px-8 rounded-xl shadow-lg text-base"
              >
                Start Your 7-Day Free Trial
              </Button>
              <Button 
                onClick={() => navigate('/login')}
                variant="outline"
                size="lg"
                className="w-full sm:w-auto border-blue-400/50 bg-blue-700/50 hover:bg-blue-700 text-white font-bold h-12 px-8 rounded-xl text-base"
              >
                Sign In
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-12 text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-lg bg-blue-600 flex items-center justify-center">
              <Building2 className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-slate-900 text-sm">LibStack OS</span>
            <span className="text-slate-400">| Multi-Tenant Library Management System</span>
          </div>

          <div className="flex items-center gap-6 font-semibold text-slate-600">
            <a href="#features" className="hover:text-blue-600 transition-colors">Features</a>
            <a href="#pricing" className="hover:text-blue-600 transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-blue-600 transition-colors">FAQ</a>
            <a href="/login" className="hover:text-blue-600 transition-colors">Sign In</a>
          </div>

          <p>© {new Date().getFullYear()} LibStack. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};
