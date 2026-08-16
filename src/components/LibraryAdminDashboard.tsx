import { DEFAULT_ROLE_PERMISSIONS } from '../lib/auth/authService';
import { SeatOccupancyChartCard } from "./SeatOccupancyChartCard";
import { useState, useEffect, useRef, useContext, useMemo, useCallback } from 'react';
import { ThemeContext } from '../App';
import { themes } from '../constants';
import { useMediaQuery } from '../hooks/use-media-query';

import { db, secondaryAuth, handleFirestoreError, OperationType } from '../lib/firebase';
import { logAudit } from '../lib/logger';
import { collection, onSnapshot, query, where, doc, updateDoc, addDoc, serverTimestamp, getDocs, deleteDoc, setDoc, getDoc, deleteField, writeBatch } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Pagination } from './Pagination';
import { Library, Student, UserProfile, AttendanceLog, PaymentRecord, Inquiry, Bill, Invoice, DiscountRequest, Expense } from '../types';
import { InvoiceModernView } from './InvoiceModernView';
import { downloadInvoicePDF as downloadInvoicePDFUtil } from '../utils/invoiceDownload';
import { sendNotification, DEFAULT_SUBSCRIPTION_PLANS } from '../services/notificationService';
import { createRazorpayOrder, verifyRazorpayPayment } from '../services/paymentService';
import { motion, AnimatePresence } from 'motion/react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import QRCode from 'react-qr-code';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from './ui/dialog';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from './ui/dropdown-menu';
import { ScrollArea } from './ui/scroll-area';
import { FormField, FormInput } from './ui/form-field';
import { toast } from './ui/sonner';
import { ConfirmationModal } from './ui/ConfirmationModal';
import { SkeletonDashboard, SkeletonCard, SkeletonTable, SkeletonList, SkeletonProfile, SkeletonForm, SkeletonNotification, SkeletonStudentCard } from './ui/skeletons';
import { StateView } from './ui/StateView';
import { LazyImage } from './ui/LazyImage';
import { 
  Users, 
  Armchair, 
  CalendarCheck, 
  CreditCard, 
  MessageSquare, 
  Plus, 
  Search, 
  UserPlus,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  Phone,
  Mail,
  Calendar,
  Trash2, UserMinus, UserCheck,
  ExternalLink,
  Filter,
  MoreVertical,
  CheckCircle,
  Download,
  Eye as EyeIcon,
  Edit,
  Edit2,
  Ban,
  User,
  Settings as SettingsIcon,
  ShieldCheck,
  Receipt,
  FileText,
  AlertTriangle,
  LogOut,
  Loader2,
  IndianRupee,
  TrendingDown,
  Wallet,
  Banknote,
  Calculator,
  QrCode,
  Copy,
  X,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Shield,
  Camera,
  CameraOff,
  Zap,
  ZapOff,
  RefreshCw,
  Keyboard,
  Printer,
  ArrowRightLeft,
  Pencil,
  RotateCcw,
  Save,
  TrendingUp,
  HelpCircle,
  Info,
  Sliders,
  Grid,
  Share2,
  Star,
  Sparkles
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { 
  format, 
  addMonths, 
  isAfter, 
  isSameDay, 
  isSameMonth,
  startOfToday, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth,
  isWithinInterval,
  differenceInMinutes,
  differenceInDays,
  subDays
} from 'date-fns';
import { Html5QrcodeScanner, Html5Qrcode } from 'html5-qrcode';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cn, validatePhone, normalizePhone, validateGST, validateEmail, copyToClipboard, formatDuration, toJSDate, getFriendlyErrorMessage } from '../lib/utils';

const roundVal = (v: number | undefined | null) => Math.round(Number(v || 0));

const formatForInput = (dateValue: any): string => {
  if (!dateValue) return '';
  const d = toJSDate(dateValue);
  return d ? d.toISOString().split('T')[0] : '';
};

const isStudentTrulyActive = (s: Student | undefined | null): boolean => {
  if (!s) return false;
  if (s.status !== 'active') return false;
  if (!s.expiryDate && !(s as any).endDate) return true;
  const expiry = toJSDate(s.expiryDate || (s as any).endDate);
  if (!expiry) return true;
  const expEnd = new Date(expiry);
  expEnd.setHours(23, 59, 59, 999);
  return expEnd.getTime() >= Date.now();
};

const paginate = (array: any[], page: number, pageSize = 10) => {
  return array.slice((page - 1) * pageSize, page * pageSize);
};

const parseTimeToMinutes = (timeStr?: string | null): number => {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const ampm = match[3];

  if (ampm) {
    const isPM = ampm.toUpperCase() === 'PM';
    if (isPM && hours < 12) hours += 12;
    if (!isPM && hours === 12) hours = 0;
  }
  return hours * 60 + minutes;
};

const minutesToTimeString = (mins: number): string => {
  const normalizedMins = (mins + 1440) % 1440;
  let hours = Math.floor(normalizedMins / 60);
  const minutes = normalizedMins % 60;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
};

const calculateEndTime = (startTimeStr?: string | null, durationHours?: number): string => {
  if (!startTimeStr) return '';
  const dur = durationHours || 0;
  const startMins = parseTimeToMinutes(startTimeStr);
  const endMins = (startMins + dur * 60) % 1440;
  return minutesToTimeString(endMins);
};

const checkTimeSlotOverlap = (start1: string, end1: string, start2: string, end2: string): boolean => {
  const s1 = parseTimeToMinutes(start1);
  const e1 = parseTimeToMinutes(end1);
  const s2 = parseTimeToMinutes(start2);
  const e2 = parseTimeToMinutes(end2);

  const getSegments = (s: number, e: number): [number, number][] => {
    if (s === e) return [[0, 1440]];
    if (s < e) return [[s, e]];
    return [[s, 1440], [0, e]];
  };

  const segments1 = getSegments(s1, e1);
  const segments2 = getSegments(s2, e2);

  for (const [a1, b1] of segments1) {
    for (const [a2, b2] of segments2) {
      if (Math.max(a1, a2) < Math.min(b1, b2)) {
        return true;
      }
    }
  }
  return false;
};

const getSeatMaxFreeDuration = (
  seatNumber: number,
  students: Student[],
  excludeStudentId?: string,
  operatingInfo?: ReturnType<typeof getLibraryOperatingHours>
): number => {
  const activeOccupants = students.filter(s => s.seatNumber === seatNumber && isStudentTrulyActive(s) && (!excludeStudentId || s.id !== excludeStudentId));
  const openMin = operatingInfo && !operatingInfo.is24Hours ? operatingInfo.openMinutes : 0;
  const closeMin = operatingInfo && !operatingInfo.is24Hours ? operatingInfo.closeMinutes : 1440;
  const totalOperating = operatingInfo ? operatingInfo.totalHours : 24;

  if (activeOccupants.length === 0) return totalOperating;
  
  const occupiedMinutes = new Array(1440).fill(false);

  if (operatingInfo && !operatingInfo.is24Hours) {
    for (let i = 0; i < 1440; i++) {
      if (i < openMin || i >= closeMin) {
        occupiedMinutes[i] = true;
      }
    }
  }
  
  for (const s of activeOccupants) {
    const sStartStr = s.slotStartTime || (operatingInfo ? operatingInfo.openTime : '08:00 AM');
    const sDuration = getStudentActualDuration(s);
    const sEndStr = calculateEndTime(sStartStr, sDuration);
    const start = parseTimeToMinutes(sStartStr);
    const end = parseTimeToMinutes(sEndStr);
    
    if (sDuration >= totalOperating || start === end) {
      for (let i = 0; i < 1440; i++) occupiedMinutes[i] = true;
    } else if (start < end) {
      for (let i = start; i < end; i++) occupiedMinutes[i] = true;
    } else {
      for (let i = start; i < 1440; i++) occupiedMinutes[i] = true;
      for (let i = 0; i < end; i++) occupiedMinutes[i] = true;
    }
  }
  
  let maxFreeMinutes = 0;
  let currentFreeMinutes = 0;
  
  for (let i = openMin; i < closeMin; i++) {
    if (!occupiedMinutes[i]) {
      currentFreeMinutes++;
      if (currentFreeMinutes > maxFreeMinutes) {
        maxFreeMinutes = currentFreeMinutes;
      }
    } else {
      currentFreeMinutes = 0;
    }
  }
  
  return maxFreeMinutes / 60;
};

const checkSeatAvailability = (
  seatNumber: number,
  students: Student[],
  planDuration: number,
  slotStartTime?: string | null,
  excludeStudentId?: string,
  operatingInfo?: ReturnType<typeof getLibraryOperatingHours>,
  seatOverrides?: Record<string, { status: string; customLabel?: string }>
): boolean => {
  if (seatOverrides && seatOverrides[seatNumber]) {
    const overrideStatus = seatOverrides[seatNumber].status;
    if (overrideStatus === 'reserved' || overrideStatus === 'maintenance') {
      return false;
    }
  }

  const activeOccupants = students.filter(s => s.seatNumber === seatNumber && isStudentTrulyActive(s) && (!excludeStudentId || s.id !== excludeStudentId));
  if (activeOccupants.length === 0) return true;

  const totalOperating = operatingInfo ? operatingInfo.totalHours : 24;

  if (slotStartTime && slotStartTime !== 'all') {
    const duration = planDuration > 0 ? planDuration : getStudentActualDuration(activeOccupants[0]);
    const requestedEnd = calculateEndTime(slotStartTime, duration);
    const isOccupied = activeOccupants.some(s => {
      const sStart = s.slotStartTime || (operatingInfo ? operatingInfo.openTime : '08:00 AM');
      const sDur = getStudentActualDuration(s);
      const sEnd = calculateEndTime(sStart, sDur);
      if (sDur >= totalOperating) return true;
      return checkTimeSlotOverlap(slotStartTime, requestedEnd, sStart, sEnd);
    });
    return !isOccupied;
  }

  if (planDuration > 0) {
    const maxFree = getSeatMaxFreeDuration(seatNumber, students, excludeStudentId, operatingInfo);
    return maxFree >= planDuration;
  }

  return false;
};

const parsePlanLimitHours = (planDuration?: string, studyDuration?: number, operatingInfo?: ReturnType<typeof getLibraryOperatingHours>): number => {
  if (planDuration) {
    const str = String(planDuration).toLowerCase().trim();
    if (str.includes('24') || str === '24h') {
      return operatingInfo && !operatingInfo.is24Hours ? operatingInfo.totalHours : 24;
    }
    if (str.includes('full')) {
      return operatingInfo && !operatingInfo.is24Hours ? operatingInfo.totalHours : 24;
    }
    if (str.includes('17') || str === '17h') return 17;
    if (str.includes('16') || str === '16h') return 16;
    if (str.includes('12') || str === '12h' || str.includes('half')) return 12;
    if (str.includes('10') || str === '10h') return 10;
    if (str.includes('8') || str === '8h') return 8;
    if (str.includes('6') || str === '6h') return 6;
    if (str.includes('4') || str === '4h') return 4;
    const num = parseInt(str, 10);
    if (!isNaN(num) && num > 0) return num;
  }
  if (studyDuration && studyDuration > 0) return studyDuration;
  return operatingInfo ? operatingInfo.totalHours : 12;
};

const getStudentActualDuration = (s: any, operatingInfo?: ReturnType<typeof getLibraryOperatingHours>): number => {
  if (!s) return 12;
  return parsePlanLimitHours(s.planDuration, s.studyDuration, operatingInfo);
};

const getLibraryOperatingHours = (lib?: Partial<Library> | null) => {
  const is24 = lib?.is24Hours ?? true;
  if (is24) {
    return {
      is24Hours: true,
      openTime: '12:00 AM',
      closeTime: '12:00 AM',
      openMinutes: 0,
      closeMinutes: 1440,
      totalHours: 24,
    };
  }

  const openStr = lib?.openTime || '06:00 AM';
  const closeStr = lib?.closeTime || '11:00 PM';

  const openMin = parseTimeToMinutes(openStr);
  let closeMin = parseTimeToMinutes(closeStr);

  if (closeMin <= openMin) {
    closeMin += 1440;
  }

  const diffMins = closeMin - openMin;
  const totalHours = Math.round((diffMins / 60) * 10) / 10;

  return {
    is24Hours: false,
    openTime: openStr,
    closeTime: closeStr,
    openMinutes: openMin,
    closeMinutes: closeMin,
    totalHours: totalHours > 0 ? totalHours : 24,
  };
};

const getAvailablePlanDurations = (operatingInfo: ReturnType<typeof getLibraryOperatingHours>) => {
  const { totalHours, is24Hours } = operatingInfo;
  if (is24Hours || totalHours >= 24) {
    return [
      { hours: 4, label: '4H', sublabel: 'Hrs' },
      { hours: 6, label: '6H', sublabel: 'Hrs' },
      { hours: 8, label: '8H', sublabel: 'Hrs' },
      { hours: 10, label: '10H', sublabel: 'Hrs' },
      { hours: 12, label: '12H', sublabel: 'Hrs' },
      { hours: 16, label: '16H', sublabel: 'Hrs' },
      { hours: 24, label: 'Full', sublabel: '24H' },
    ];
  }

  const standardSteps = [4, 6, 8, 10, 12, 16];
  const result: { hours: number; label: string; sublabel: string }[] = [];

  for (const step of standardSteps) {
    if (step < totalHours) {
      result.push({ hours: step, label: `${step}H`, sublabel: 'Hrs' });
    }
  }

  result.push({ hours: totalHours, label: 'Full Day', sublabel: `${totalHours}H` });

  return result;
};

const generateTimeOptions = (): string[] => {
  const options: string[] = [];
  for (let h = 0; h < 24; h++) {
    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 === 0 ? 12 : h % 12;
    options.push(`${String(displayH).padStart(2, '0')}:00 ${ampm}`);
  }
  return options;
};

const formatMinuteToTimeStr = (min: number): string => {
  return minutesToTimeString(min);
};

const getValidStartTimeOptions = (
  studyDuration?: number,
  operatingInfo?: ReturnType<typeof getLibraryOperatingHours>
): string[] => {
  const all = generateTimeOptions();
  if (!operatingInfo || operatingInfo.is24Hours) {
    return all;
  }

  const { openMinutes, closeMinutes, totalHours, openTime } = operatingInfo;
  const durHours = studyDuration && studyDuration > 0 ? studyDuration : 1;

  if (durHours >= totalHours) {
    return [openTime];
  }

  const durMins = durHours * 60;
  const maxStartMin = closeMinutes - durMins;

  return all.filter(timeStr => {
    const startMin = parseTimeToMinutes(timeStr);
    return startMin >= openMinutes && startMin <= maxStartMin;
  });
};

const generateSmartSlots = (
  durationHours: number,
  operatingInfo?: ReturnType<typeof getLibraryOperatingHours>,
  activeSeatStudents?: any[]
) => {
  const slots: { startStr: string; endStr: string; startMin: number; endMin: number }[] = [];
  const openMin = operatingInfo && !operatingInfo.is24Hours ? operatingInfo.openMinutes : 0;
  const closeMin = operatingInfo && !operatingInfo.is24Hours ? operatingInfo.closeMinutes : 1440;
  const totalOperating = operatingInfo ? operatingInfo.totalHours : 24;

  const durMins = Math.round(durationHours * 60);
  if (durMins <= 0) return slots;

  const activeStudents = (activeSeatStudents || []).filter(s => isStudentTrulyActive(s));

  if (durationHours >= totalOperating) {
    if (activeStudents.length === 0) {
      slots.push({
        startStr: formatMinuteToTimeStr(openMin),
        endStr: formatMinuteToTimeStr(closeMin),
        startMin: openMin,
        endMin: closeMin,
      });
    }
    return slots;
  }

  const bookings = activeStudents.map(s => {
    const sStart = parseTimeToMinutes(s.slotStartTime || (operatingInfo ? operatingInfo.openTime : '08:00 AM'));
    const sDur = getStudentActualDuration(s, operatingInfo);
    const sEnd = sStart + Math.round(sDur * 60);
    return { start: sStart, end: Math.min(closeMin, sEnd) };
  }).sort((a, b) => a.start - b.start);

  const freeGaps: { start: number; end: number }[] = [];
  let currentPointer = openMin;

  for (const b of bookings) {
    if (b.start > currentPointer) {
      freeGaps.push({ start: currentPointer, end: Math.min(b.start, closeMin) });
    }
    currentPointer = Math.max(currentPointer, b.end);
  }
  if (currentPointer < closeMin) {
    freeGaps.push({ start: currentPointer, end: closeMin });
  }

  for (const gap of freeGaps) {
    const gapDurationMins = gap.end - gap.start;
    if (gapDurationMins < durMins) continue;

    let st = gap.start;
    while (st + durMins <= gap.end) {
      const en = st + durMins;
      if (!slots.some(s => s.startMin === st && s.endMin === en)) {
        slots.push({
          startStr: formatMinuteToTimeStr(st),
          endStr: formatMinuteToTimeStr(en),
          startMin: st,
          endMin: en,
        });
      }
      st += durMins;
    }
  }

  return slots.sort((a, b) => a.startMin - b.startMin);
};

const getRecommendedSlotIndex = (
  slots: { startStr: string; endStr: string; startMin: number; endMin: number }[],
  availabilityMap: boolean[]
): number => {
  const availableIndexes = slots
    .map((_, idx) => idx)
    .filter(idx => availabilityMap[idx]);

  if (availableIndexes.length === 0) return -1;
  if (availableIndexes.length === 1) return availableIndexes[0];

  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const upcomingIdx = availableIndexes.find(idx => {
    const slot = slots[idx];
    return slot.endMin > nowMins;
  });

  if (upcomingIdx !== undefined) {
    return upcomingIdx;
  }

  return availableIndexes[0];
};

const getSeatOccupiedHours = (seatNum: number, allStudents: any[], operatingInfo?: ReturnType<typeof getLibraryOperatingHours>): number => {
  const seatStudents = allStudents.filter(s => s.seatNumber === seatNum && isStudentTrulyActive(s));
  if (seatStudents.length === 0) return 0;

  const openMin = operatingInfo && !operatingInfo.is24Hours ? operatingInfo.openMinutes : 0;
  const closeMin = operatingInfo && !operatingInfo.is24Hours ? operatingInfo.closeMinutes : 1440;
  const totalOperating = operatingInfo ? operatingInfo.totalHours : 24;

  let totalMinutes = 0;
  for (let min = openMin; min < closeMin; min += 15) {
    const isOccupiedAtMin = seatStudents.some(s => {
      const duration = getStudentActualDuration(s);
      if (duration >= totalOperating) return true;
      const startStr = s.slotStartTime || '08:00 AM';
      const endStr = calculateEndTime(startStr, duration);
      const startMin = parseTimeToMinutes(startStr);
      let endMin = parseTimeToMinutes(endStr);
      if (endMin <= startMin) endMin += 1440;

      const checkMin = min;
      const checkMinNextDay = min + 1440;
      return (checkMin >= startMin && checkMin < endMin) || (checkMinNextDay >= startMin && checkMinNextDay < endMin);
    });
    if (isOccupiedAtMin) {
      totalMinutes += 15;
    }
  }

  return totalMinutes / 60;
};

const getSeatScheduleBlocks = (seatNum: number, seatStudents: any[], operatingInfo?: ReturnType<typeof getLibraryOperatingHours>) => {
  const hourOccupants: { name: string; student?: any; startMin: number; endMin: number }[] = [];
  const openMin = operatingInfo && !operatingInfo.is24Hours ? operatingInfo.openMinutes : 0;
  const closeMin = operatingInfo && !operatingInfo.is24Hours ? operatingInfo.closeMinutes : 1440;
  const totalOperating = operatingInfo ? operatingInfo.totalHours : 24;

  for (let min = openMin; min < closeMin; min += 60) {
    const startMin = min;
    const endMin = Math.min(closeMin, min + 60);

    let occupantName = 'Free';
    let occupantStudent: any = undefined;

    for (const s of seatStudents) {
      if (s.seatNumber && s.seatNumber !== seatNum) continue;
      if (!isStudentTrulyActive(s)) continue;

      const sStartStr = s.slotStartTime || '08:00 AM';
      const sDur = getStudentActualDuration(s);
      const sEndStr = calculateEndTime(sStartStr, sDur);
      
      const sStart = parseTimeToMinutes(sStartStr);
      const sEnd = parseTimeToMinutes(sEndStr);

      const getSegments = (start: number, end: number): [number, number][] => {
        if (sDur >= totalOperating) return [[0, 1440]];
        if (start < end) return [[start, end]];
        return [[start, 1440], [0, end]];
      };

      const segments = getSegments(sStart, sEnd);
      let overlaps = false;
      for (const [a, b] of segments) {
        if (Math.max(a, startMin) < Math.min(b, endMin)) {
          overlaps = true;
          break;
        }
      }

      if (overlaps) {
        occupantName = s.name;
        occupantStudent = s;
        break;
      }
    }

    hourOccupants.push({ name: occupantName, student: occupantStudent, startMin, endMin });
  }

  if (hourOccupants.length === 0) return [];

  const blocks: { startHourMin: number; endHourMin: number; occupant: string; student?: any }[] = [];
  let currentOccupant = hourOccupants[0].name;
  let currentStudent = hourOccupants[0].student;
  let startMin = hourOccupants[0].startMin;
  let endMin = hourOccupants[0].endMin;

  for (let i = 1; i < hourOccupants.length; i++) {
    if (hourOccupants[i].name === currentOccupant) {
      endMin = hourOccupants[i].endMin;
    } else {
      blocks.push({ startHourMin: startMin, endHourMin: endMin, occupant: currentOccupant, student: currentStudent });
      currentOccupant = hourOccupants[i].name;
      currentStudent = hourOccupants[i].student;
      startMin = hourOccupants[i].startMin;
      endMin = hourOccupants[i].endMin;
    }
  }
  blocks.push({ startHourMin: startMin, endHourMin: endMin, occupant: currentOccupant, student: currentStudent });

  return blocks;
};

const formatHourIndex = (h: number): string => {
  const norm = h % 24;
  const ampm = norm >= 12 ? 'PM' : 'AM';
  const displayH = norm % 12 === 0 ? 12 : norm % 12;
  return `${String(displayH).padStart(2, '0')}:00 ${ampm}`;
};

function ShareInquirySection({ library }: { library: any }) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const inquiryUrl = `${origin}/inquiry/${library?.id || ''}`;
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState(
    `Hello! Interested in joining ${library?.name || 'our library'}? Fill out our quick admission inquiry form here: ${inquiryUrl}`
  );

  const handleWhatsAppShare = () => {
    const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '');
    const encodedMsg = encodeURIComponent(message);
    const waUrl = cleanPhone 
      ? `https://wa.me/91${cleanPhone}?text=${encodedMsg}`
      : `https://api.whatsapp.com/send?text=${encodedMsg}`;
    window.open(waUrl, '_blank');
    toast.success("Opening WhatsApp sharing flow...");
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: library?.name || 'Library Inquiry',
          text: message,
          url: inquiryUrl,
        });
        toast.success('Shared successfully!');
      } catch (err) {
        // User cancelled or share failed
      }
    } else {
      navigator.clipboard.writeText(`${message}\n${inquiryUrl}`);
      toast.success('Link and message copied to clipboard!');
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inquiryUrl);
    toast.success("Inquiry form link copied to clipboard!");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Column: WhatsApp Form & Actions */}
      <div className="lg:col-span-7 space-y-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-black uppercase tracking-wider text-slate-500">
              Recipient Mobile Number (Optional)
            </Label>
            <div className="relative">
              <span className="absolute left-4 top-3.5 text-xs font-extrabold text-slate-400">+91</span>
              <Input
                type="tel"
                placeholder="10-digit mobile number (Leave blank for general WhatsApp share)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-2xl h-12 pl-12 border-slate-200 focus:border-emerald-600 bg-slate-50/50 text-sm font-semibold"
              />
            </div>
            <p className="text-[11px] text-slate-400 font-medium ml-1">
              If entered, WhatsApp will open a direct chat with this number. If blank, WhatsApp will let you select any contact or group.
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-black uppercase tracking-wider text-slate-500">
              WhatsApp Message Preview
            </Label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-slate-50/50 text-sm font-medium leading-relaxed resize-none p-4 outline-none transition-all"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-black uppercase tracking-wider text-slate-500">
              Direct Public Inquiry Form URL
            </Label>
            <div className="flex gap-2">
              <Input
                readOnly
                value={inquiryUrl}
                className="rounded-2xl h-12 border-slate-200 bg-slate-100/70 text-xs font-mono text-slate-700"
              />
              <Button
                variant="outline"
                onClick={handleCopyLink}
                className="h-12 px-5 rounded-2xl border-slate-200 font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-2 shrink-0"
              >
                <Copy className="w-4 h-4" />
                Copy
              </Button>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <Button
            onClick={handleWhatsAppShare}
            className="flex-1 h-14 rounded-2xl font-black text-base bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl shadow-emerald-600/25 transition-all active:scale-[0.98] flex items-center justify-center gap-2.5"
          >
            <MessageSquare className="w-5 h-5" />
            Share Inquiry Link via WhatsApp
          </Button>

          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <Button
              variant="outline"
              onClick={handleNativeShare}
              className="h-14 px-6 rounded-2xl font-bold text-slate-700 border-slate-200 hover:bg-slate-100 flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4" />
              Native Share
            </Button>
          )}
        </div>
      </div>

      {/* Right Column: Interactive QR Code Card */}
      <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 bg-gradient-to-br from-emerald-50/60 to-slate-50 rounded-3xl border border-emerald-100/80 shadow-sm space-y-4 text-center">
        <div className="p-4 bg-white rounded-3xl shadow-xl border border-slate-100 ring-8 ring-white/80 overflow-hidden">
          <QRCodeSVG
            value={inquiryUrl}
            size={180}
            level="H"
            imageSettings={library?.branding?.logoUrl ? {
              src: library.branding.logoUrl,
              x: undefined,
              y: undefined,
              height: 40,
              width: 40,
              excavate: true,
            } : undefined}
          />
        </div>
        <div className="space-y-1">
          <h4 className="font-black text-slate-800 text-sm">Scan Inquiry QR Code</h4>
          <p className="text-xs text-slate-500 font-medium max-w-xs mx-auto">
            Prospective students can scan this QR code on their mobile devices to open the inquiry form immediately.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopyLink}
          className="rounded-xl border-emerald-200 text-emerald-700 font-bold text-xs hover:bg-emerald-100/50"
        >
          <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Inquiry Link
        </Button>
      </div>
    </div>
  );
}

export function LibraryAdminDashboard({ 
  user, 
  activeTab: propActiveTab, 
  onTabChange,
  targetId
}: { 
  user: UserProfile; 
  activeTab?: string; 
  onTabChange?: (tab: string) => void; 
  targetId?: string;
}) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [isLibraryLoading, setIsLibraryLoading] = useState(true);
  const [isStudentsLoading, setIsStudentsLoading] = useState(true);
  const [isInquiriesLoading, setIsInquiriesLoading] = useState(true);
  const [isBillsLoading, setIsBillsLoading] = useState(true);
  const [isAttendanceLoading, setIsAttendanceLoading] = useState(true);
  const [isStaffLoading, setIsStaffLoading] = useState(true);
  const [logoChanged, setLogoChanged] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [myInvoices, setMyInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  
  const [saving, setSaving] = useState(false);
  
  const [activeTab, setActiveTab] = useState('overview');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [dragActive, setDragActive] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const isAdmin = user.role === 'library-admin';
  const isStaff = user.role === 'library-staff';
  const canManagePayments = isAdmin || isStaff;

  useEffect(() => {
    if (propActiveTab) {
      const cleanTab = propActiveTab.replace(/^\//, '').toLowerCase();
      const tabMap: Record<string, string> = {
        'dashboard': 'overview',
        'overview': 'overview',
        'students': 'students_group',
        'student': 'students_group',
        'students_group': 'students_group',
        'members': 'students_group',
        'member': 'students_group',
        'registration': 'students_group',
        'student_registration': 'students_group',
        'approval': 'students_group',
        'seats': 'students_group',
        'seat': 'students_group',
        'attendance': 'students_group',
        'overtime': 'students_group',
        'payments': 'payments',
        'payment': 'payments',
        'billing': 'payments',
        'payment_verification': 'payments',
        'bill': 'payments',
        'staff': 'office_group',
        'office': 'office_group',
        'office_group': 'office_group',
        'followups': 'inquiry_group',
        'followup': 'inquiry_group',
        'inquiries': 'inquiry_group',
        'inquiry': 'inquiry_group',
        'inquiry_group': 'inquiry_group',
        'settings': 'office_group'
      };
      
      const targetTab = tabMap[cleanTab] || 'overview';
      setActiveTab(targetTab);
      
      // Update sub-tabs if explicitly navigated from parent
      if (['students', 'student', 'members', 'member', 'registration', 'student_registration', 'approval'].includes(cleanTab)) setStudentSubTab('people');
      if (['seats', 'seat'].includes(cleanTab)) setStudentSubTab('seats');
      if (['attendance', 'overtime'].includes(cleanTab)) setStudentSubTab('attendance');
      if (['inquiries', 'inquiry', 'sales'].includes(cleanTab)) setInquirySubTab('inquiries');
      if (['followups', 'followup', 'follow_up'].includes(cleanTab)) setInquirySubTab('followups');
      if (['payments', 'payment', 'billing', 'payment_verification', 'bill'].includes(cleanTab)) setExpenseSubTab('platform_fees');
      if (['staff'].includes(cleanTab)) setOfficeSubTab('staff');
      if (['settings'].includes(cleanTab)) setOfficeSubTab('settings');
    }
  }, [propActiveTab]);

  useEffect(() => {
    if (targetId && inquiries.length > 0) {
      const targetInq = inquiries.find(i => i.id === targetId);
      if (targetInq) {
        setInquiryStatusFilter('all');
      }
    }
  }, [targetId, inquiries]);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setFormErrors({});
    if (onTabChange) {
      const viewMap: Record<string, string> = {
        'overview': 'dashboard',
        'students_group': studentSubTab === 'people' ? 'students' : studentSubTab,
        'inquiry_group': inquirySubTab,
        'payments': 'payments',
        'office_group': officeSubTab
      };
      onTabChange(viewMap[value] || 'dashboard');
    }
  };

  useEffect(() => {
    if (targetId && bills.length > 0) {
      const billToVerify = bills.find(b => b.id === targetId);
      if (billToVerify) {
        const student = students.find(s => s.uid === billToVerify.studentUid || s.id === billToVerify.studentUid);
        if (student) {
          setVerifyingBill({ bill: billToVerify, student });
        }
      }
    }
  }, [targetId, bills, students]);

  useEffect(() => {
    if (targetId && myInvoices.length > 0) {
      const matchedInvoice = myInvoices.find(inv => inv.id === targetId);
      if (matchedInvoice) {
        setPayingInvoice(matchedInvoice);
      }
    }
  }, [targetId, myInvoices]);

  useEffect(() => {
    if (students.length > 0 && library) {
      checkExpiryAndNotify();
    }
  }, [students, library]);

  const checkExpiryAndNotify = async () => {
    try {
      for (const student of students) {
          if (student.status !== 'active') continue;
          const expiry = toJSDate(student.expiryDate);
          if (!expiry) continue;
          
          const diff = differenceInDays(expiry, new Date());
          
          if (diff === 3) {
              const q = query(collection(db, 'notifications'), 
                  where('user_uid', '==', user.uid),
                  where('title', '==', `Expiry Reminder: ${student.name}`),
                  where('created_at', '>=', startOfToday())
              );
              const snap = await getDocs(q);
              if (snap.empty) {
                  await addDoc(collection(db, 'notifications'), {
                      user_uid: user.uid,
                      title: `Expiry Reminder: ${student.name}`,
                      message: `${student.name}'s membership is expiring in 3 days.`,
                      type: 'reminder',
                      read: false,
                      created_at: serverTimestamp(),
                      libraryId: library?.id
                  });
              }
          }
      }
    } catch (err) {
      console.error("checkExpiryAndNotify error:", err);
    }
  };

  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [addStudentStep, setAddStudentStep] = useState(1);
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [isAddingInquiry, setIsAddingInquiry] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReactivateConfirm, setShowReactivateConfirm] = useState(false);
  const [reactivateStudentDoc, setReactivateStudentDoc] = useState<any>(null);
  const [editingStudent, setEditingStudent] = useState<(Student & { amount?: number, paymentMethod?: 'cash' | 'online', paymentStatus?: 'pending' | 'paid', startDate?: string, planDuration?: '6h' | '12h' | '24h' | string }) | null>(null);
  const [editStudentStep, setEditStudentStep] = useState(1);

  const validateAddStudentStep = (step: number) => {
    const errors: Record<string, string> = {};
    if (step === 1) {
      if (!newStudent.name?.trim()) errors.name = 'Full name is required';
      if (!newStudent.phone?.trim()) errors.phone = 'Phone number is required';
      else if (!validatePhone(newStudent.phone)) errors.phone = 'Enter a valid 10-digit phone number';
      if (!newStudent.email?.trim() || !validateEmail(newStudent.email)) errors.email = 'A valid email is required for login';
    } else if (step === 2) {
      if (!newStudent.studyDuration) errors.studyDuration = 'Study duration is required';
      if (!newStudent.slotStartTime) errors.slotStartTime = 'Time slot is required';
      if (!newStudent.seatNumber || newStudent.seatNumber <= 0) errors.seatNumber = 'Please assign a seat';
      if (!newStudent.startDate) errors.startDate = 'Joining date is required';
      if (!newStudent.endDate) errors.endDate = 'Expiry date is required';
    } else if (step === 3) {
      if (!newStudent.paymentMethod) errors.paymentMethod = 'Please select a payment method';
      if (!newStudent.baseAmount || Number(newStudent.baseAmount) <= 0) {
        errors.baseAmount = 'Base Amount is required.';
      }
      if (newStudent.amount === '' || newStudent.amount === null || Number(newStudent.amount) <= 0) {
        errors.amount = 'Payment Amount is required.';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateEditStudentStep = (step: number) => {
    if (!editingStudent) return false;
    const errors: Record<string, string> = {};
    if (step === 1) {
      if (!editingStudent.name?.trim()) errors.name = "Full name is required";
      if (!editingStudent.phone?.trim()) errors.phone = "Phone number is required";
      else if (!validatePhone(editingStudent.phone)) errors.phone = "Enter a valid 10-digit phone number";
      if (editingStudent.email && !validateEmail(editingStudent.email)) errors.email = "Enter a valid email address";
    } else if (step === 2) {
      if (editingStudent.status === "active" && (!editingStudent.seatNumber || editingStudent.seatNumber <= 0)) {
        errors.seatNumber = "Please assign a seat";
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };


  const validateEditStudentForm = () => {
    if (!editingStudent) return false;
    const errors: Record<string, string> = {};

    if (!editingStudent.name?.trim()) {
      errors.name = "Full name is required";
    }
    if (!editingStudent.phone?.trim()) {
      errors.phone = "Phone number is required";
    } else if (!validatePhone(editingStudent.phone)) {
      errors.phone = "Enter a valid 10-digit phone number";
    }
    if (editingStudent.email?.trim() && !validateEmail(editingStudent.email)) {
      errors.email = "Enter a valid email address";
    }

    if (editingStudent.status === "active" && (!editingStudent.seatNumber || editingStudent.seatNumber <= 0)) {
      errors.seatNumber = "Please assign a seat for an active student";
    }

    setFormErrors(errors);

    if (errors.name || errors.phone || errors.email) {
      setEditStudentStep(1);
      toast.error("Please fix errors in Personal Details");
      return false;
    }
    if (errors.seatNumber) {
      setEditStudentStep(2);
      toast.error("Please assign a seat for the active student");
      return false;
    }

    return Object.keys(errors).length === 0;
  };
  const [newStaff, setNewStaff] = useState({ name: '', email: '', phone: '', role: 'library-staff' as 'library-staff' });
  const [studentToDeactivate, setStudentToDeactivate] = useState<Student | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<UserProfile | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<{ id: string, name: string } | null>(null);
  const [billToDelete, setBillToDelete] = useState<any | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<any | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [editingStaff, setEditingStaff] = useState<UserProfile | null>(null);
  const [staffEmailError, setStaffEmailError] = useState<string | null>(null);
  const [addStaffNameError, setAddStaffNameError] = useState<string | null>(null);
  const [addStaffPhoneError, setAddStaffPhoneError] = useState<string | null>(null);
  const [addStaffEmailError, setAddStaffEmailError] = useState<string | null>(null);
  const [editStaffNameError, setEditStaffNameError] = useState<string | null>(null);
  const [editStaffPhoneError, setEditStaffPhoneError] = useState<string | null>(null);
  const [newStudent, setNewStudent] = useState({ 
    name: '', 
    email: '', 
    phone: '', 
    planType: 'custom_date' as 'monthly' | 'weekly' | 'quarterly' | 'daily' | 'custom_date', 
    seatNumber: 0,
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
    baseAmount: '' as string | number,
    discountType: 'flat' as 'flat' | 'percent',
    discountValue: '' as string | number,
    amount: '' as string | number,
    paymentMethod: '' as '' | 'cash' | 'online',
    paymentStatus: 'pending' as 'pending' | 'paid',
    planDuration: '6h' as string,
    studyDuration: 0,
    slotStartTime: '08:00 AM',
    slotEndTime: ''
  });

  // Quick Availability Search & Nested Seat Inspector States
  const [searchDuration, setSearchDuration] = useState<number>(0);
  const [searchStartTime, setSearchStartTime] = useState<string>('08:00 AM');
  const [inspectedSeatNum, setInspectedSeatNum] = useState<number | null>(null);
  const [newInquiry, setNewInquiry] = useState<{name: string, phone: string, source: string, followUpDate?: Date}>({ name: '', phone: '', source: 'walk-in' });
  const [inquiryFilter, setInquiryFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'all' | 'pending' | 'converted' | 'rejected'>('pending');
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceStatusFilter, setAttendanceStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [attendanceDate, setAttendanceDate] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [torchActive, setTorchActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [platformConfig, setPlatformConfig] = useState<{ upiId: string, name: string, razorpayKeyId?: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'paid' | 'verifying'>('all');
  const [remindingStudentId, setRemindingStudentId] = useState<string | null>(null);
  const [renewingStudent, setRenewingStudent] = useState<Student | null>(null);
  const [renewalForm, setRenewalForm] = useState({ startDate: '', endDate: '', amount: 0, discount: 0, paymentStatus: 'pending', paymentMethod: 'cash' });
  const [updatingInquiryId, setUpdatingInquiryId] = useState<string | null>(null);
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const [isProcessingApprove, setIsProcessingApprove] = useState(false);
  const [isProcessingReject, setIsProcessingReject] = useState(false);
  const [verifyingBill, setVerifyingBill] = useState<{bill: Bill, student: Student} | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [invoiceTxId, setInvoiceTxId] = useState('');
  const [invoiceScreenshot, setInvoiceScreenshot] = useState<string | null>(null);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isPaymentSimulating, setIsPaymentSimulating] = useState(false);
  const [expandedTabs, setExpandedTabs] = useState<Record<string, boolean>>({});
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
  const [convertingInquiryId, setConvertingInquiryId] = useState<string | null>(null);
  const [lastProcessedTime, setLastProcessedTime] = useState<Record<string, number>>({});
  const [expiredStudentModal, setExpiredStudentModal] = useState<{ open: boolean; studentName: string } | null>(null);
  const [selectedLeftStudent, setSelectedLeftStudent] = useState<Student | null>(null);
  const [leftStudentModalTab, setLeftStudentModalTab] = useState<'profile' | 'attendance' | 'payments' | 'subscriptions'>('profile');

  const handleExportLeftStudentData = (s: Student) => {
    const studentAttendance = attendance.filter(a => a.studentId === s.id || a.studentName === s.name);
    const studentBills = bills.filter(b => b.studentId === s.id || b.studentName === s.name);
    const payload = {
      profile: {
        id: s.id,
        customId: s.studentCustomId || 'N/A',
        name: s.name,
        email: s.email,
        phone: s.phone,
        joinDate: s.createdAt ? format(toJSDate(s.createdAt)!, 'yyyy-MM-dd') : 'N/A',
        leftDate: s.leftLibraryAt ? format(toJSDate(s.leftLibraryAt)!, 'yyyy-MM-dd') : 'N/A',
        lastSeatNumber: s.lastSeatNumber || s.seatNumber || 'N/A',
        planDuration: s.planDuration || 'N/A',
        unlinkedReason: s.unlinkedReason || 'Left Library'
      },
      attendanceCount: studentAttendance.length,
      billsCount: studentBills.length,
      attendanceHistory: studentAttendance.map(a => ({
        date: a.date,
        checkIn: a.checkInTime ? format(toJSDate(a.checkInTime)!, 'yyyy-MM-dd HH:mm:ss') : '--',
        checkOut: a.checkOutTime ? format(toJSDate(a.checkOutTime)!, 'yyyy-MM-dd HH:mm:ss') : '--',
        status: a.status
      })),
      paymentHistory: studentBills.map(b => ({
        billId: b.id,
        amount: b.amount,
        status: b.status,
        dueDate: b.dueDate,
        paidAt: b.paidAt
      }))
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute("href", dataStr);
    dl.setAttribute("download", `left_student_archive_${s.name.replace(/\s+/g, '_')}_${s.id.substring(0, 6)}.json`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
    toast.success(`Exported complete archived data for ${s.name}`);
  };

  const handleReactivateLeftStudent = (s: Student) => {
    setConfirmationModal({
      isOpen: true,
      title: `Reactivate ${s.name}?`,
      description: `This will reactivate ${s.name}'s membership in ${library?.name || 'the library'}. They will be allowed to log in and select a plan/seat.`,
      confirmText: 'Reactivate Member',
      cancelText: 'Cancel',
      variant: 'default',
      onConfirm: async () => {
        try {
          const batch = writeBatch(db);
          const studentRef = doc(db, 'students', s.id);
          const userRef = doc(db, 'users', s.id);

          batch.update(studentRef, {
            status: 'active',
            updatedAt: serverTimestamp(),
            unlinkedReason: deleteField()
          });

          batch.update(userRef, {
            libraryId: library?.id,
            status: 'active',
            updatedAt: serverTimestamp()
          });

          await batch.commit();
          toast.success(`${s.name} reactivated successfully.`);
          setConfirmationModal(prev => ({ ...prev, isOpen: false }));
          setSelectedLeftStudent(null);
        } catch (err) {
          console.error("Reactivate student error:", err);
          toast.error("Failed to reactivate student profile.");
        }
      }
    });
  };
  const isProcessingRef = useRef(false);

  const [overtimePage, setOvertimePage] = useState(1);
  const overtimePageLimit = 5;

  const isMobile = useMediaQuery("(max-width: 1023px)");
  const activeStudentsList = students.filter(s => s.status !== 'inactive' && s.status !== 'left' && s.status !== 'left_library');
  const disabledStudents = students.filter(s => s.status === 'inactive');
  const leftStudentsList = students.filter(s => s.status === 'left' || s.status === 'left_library');

  const filteredActiveStudentsList = useMemo(() => {
    if (!studentSearch) return activeStudentsList;
    const query = studentSearch.toLowerCase().trim();
    return activeStudentsList.filter(s => 
      (s.name && (s.name || '').toLowerCase().includes(query)) || 
      (s.phone && s.phone.includes(query)) || 
      (s.email && s.email.toLowerCase().includes(query)) ||
      (s.studentCustomId && s.studentCustomId.toLowerCase().includes(query)) ||
      (s.id && s.id.toLowerCase().includes(query))
    );
  }, [activeStudentsList, studentSearch]);

  const filteredDisabledStudentsList = useMemo(() => {
    if (!studentSearch) return disabledStudents;
    const query = studentSearch.toLowerCase().trim();
    return disabledStudents.filter(s => 
      (s.name && (s.name || '').toLowerCase().includes(query)) || 
      (s.phone && s.phone.includes(query)) || 
      (s.email && s.email.toLowerCase().includes(query)) ||
      (s.studentCustomId && s.studentCustomId.toLowerCase().includes(query)) ||
      (s.id && s.id.toLowerCase().includes(query))
    );
  }, [disabledStudents, studentSearch]);

  const filteredLeftStudentsList = useMemo(() => {
    if (!studentSearch) return leftStudentsList;
    const query = studentSearch.toLowerCase().trim();
    return leftStudentsList.filter(s => 
      (s.name && (s.name || '').toLowerCase().includes(query)) || 
      (s.phone && s.phone.includes(query)) || 
      (s.email && s.email.toLowerCase().includes(query)) ||
      (s.studentCustomId && s.studentCustomId.toLowerCase().includes(query)) ||
      (s.id && s.id.toLowerCase().includes(query))
    );
  }, [leftStudentsList, studentSearch]);

  // parsePlanLimitHours is defined globally

  const limitExhaustData = useMemo(() => {
    const exhausted: any[] = [];
    
    // Multi-key map for fast student lookup across id, uid, studentCustomId
    const studentsMap = new Map<string, Student>();
    students.forEach(s => {
      if (s.id) studentsMap.set(s.id, s);
      if (s.uid) studentsMap.set(s.uid, s);
      if (s.studentCustomId) studentsMap.set(s.studentCustomId, s);
    });
    
    // Group attendance by date and resolved student identifier
    const grouped: Record<string, Record<string, { duration: number; logs: any[] }>> = {};
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    
    attendance.forEach(log => {
      if (!log.dateString || !log.studentId) return;
      
      const matchedStudent = studentsMap.get(log.studentId);
      const studentKey = matchedStudent ? matchedStudent.id : log.studentId;

      if (!grouped[log.dateString]) grouped[log.dateString] = {};
      if (!grouped[log.dateString][studentKey]) {
        grouped[log.dateString][studentKey] = { duration: 0, logs: [] };
      }
      
      let durationMins = log.durationMinutes || 0;
      const loginT = log.loginTime ? toJSDate(log.loginTime) : null;
      const logoutT = log.logoutTime ? toJSDate(log.logoutTime) : null;

      if (loginT && logoutT) {
        const calculated = Math.round((logoutT.getTime() - loginT.getTime()) / 60000);
        if (calculated > 0) {
          durationMins = Math.max(durationMins, calculated);
        }
      } else if (log.status === 'active' && loginT) {
        if (log.dateString === todayStr) {
          durationMins = Math.max(0, Math.round((new Date().getTime() - loginT.getTime()) / 60000));
        } else {
          // For unclosed past sessions, do not fabricate 14 hours. Only use recorded durationMinutes if set.
          durationMins = log.durationMinutes || 0;
        }
      }
      
      grouped[log.dateString][studentKey].duration += durationMins;
      grouped[log.dateString][studentKey].logs.push(log);
    });
    
    // Find limit violations
    Object.keys(grouped).forEach(date => {
      Object.keys(grouped[date]).forEach(studentKey => {
        const student = studentsMap.get(studentKey);
        const sampleLog = grouped[date][studentKey].logs[0];
        
        const name = student?.name || sampleLog?.studentName || 'Student';
        const customId = student?.studentCustomId || sampleLog?.customId || studentKey.substring(0, 8);
        const seat = student?.seatNumber || sampleLog?.seatNumber || 'Unassigned';
        const planStr = student?.planDuration || sampleLog?.planDuration || '12h';
        
        const planHours = parsePlanLimitHours(planStr);
        // Only plans with limits under 24 hours can be exhausted in a single day
        if (planHours > 0 && planHours < 24) {
          const allowedMins = planHours * 60;
          const actualMins = grouped[date][studentKey].duration;
          if (actualMins > allowedMins) {
            const extraMins = actualMins - allowedMins;
            exhausted.push({
              studentId: studentKey,
              studentName: name,
              customId: customId,
              seatNumber: seat,
              selectedTimeSlot: `${planHours} Hours`,
              actualTimeUsed: `${Math.floor(actualMins / 60)}h ${actualMins % 60}m`,
              exceededBy: `${Math.floor(extraMins / 60)}h ${extraMins % 60}m`,
              date: date
            });
          }
        }
      });
    });
    
    // Sort by date desc
    const sorted = exhausted.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Apply student search filter if query exists
    if (!studentSearch) return sorted;
    const query = studentSearch.toLowerCase().trim();
    return sorted.filter(item => 
      (item.studentName && item.studentName.toLowerCase().includes(query)) ||
      (item.customId && item.customId.toLowerCase().includes(query)) ||
      (item.seatNumber && String(item.seatNumber).toLowerCase().includes(query))
    );
  }, [attendance, students, studentSearch]);

  // Pagination states
  const [limitAlertsEnabled, setLimitAlertsEnabled] = useState(true);
  const [activeLimitAlertStudent, setActiveLimitAlertStudent] = useState<any | null>(null);
  const [acknowledgedLimitAlerts, setAcknowledgedLimitAlerts] = useState<Record<string, boolean>>(() => {
    try {
      const savedGlobal = localStorage.getItem('acknowledged_limit_alerts_global');
      const savedLib = library?.id ? localStorage.getItem('acknowledged_limit_alerts_' + library.id) : null;
      const parsedGlobal = savedGlobal ? JSON.parse(savedGlobal) : {};
      const parsedLib = savedLib ? JSON.parse(savedLib) : {};
      return { ...parsedGlobal, ...parsedLib };
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (library?.id) {
      try {
        const saved = localStorage.getItem('acknowledged_limit_alerts_' + library.id);
        const savedGlobal = localStorage.getItem('acknowledged_limit_alerts_global');
        const parsed = saved ? JSON.parse(saved) : {};
        const parsedGlobal = savedGlobal ? JSON.parse(savedGlobal) : {};
        setAcknowledgedLimitAlerts(prev => ({ ...prev, ...parsedGlobal, ...parsed }));
      } catch {}
    }
  }, [library?.id]);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(acknowledgedLimitAlerts);
      localStorage.setItem('acknowledged_limit_alerts_global', serialized);
      if (library?.id) {
        localStorage.setItem('acknowledged_limit_alerts_' + library.id, serialized);
      }
    } catch {}
  }, [acknowledgedLimitAlerts, library?.id]);

  useEffect(() => {
    if (limitAlertsEnabled && limitExhaustData.length > 0) {
      const unacknowledged = limitExhaustData.find(item => !acknowledgedLimitAlerts[`${item.studentId}-${item.date}`]);
      if (unacknowledged && !activeLimitAlertStudent) {
        setActiveLimitAlertStudent(unacknowledged);
      }
    }
  }, [limitExhaustData, limitAlertsEnabled, acknowledgedLimitAlerts]);

  const [limitExhaustPage, setLimitExhaustPage] = useState(1);
  const [limitExhaustPageSize, setLimitExhaustPageSize] = useState(10);
  const [peoplePage, setPeoplePage] = useState(1);
  const [peoplePageSize, setPeoplePageSize] = useState(10);
  const [leftStudentsPage, setLeftStudentsPage] = useState(1);
  const [leftStudentsPageSize, setLeftStudentsPageSize] = useState(10);

  const [attendancePage, setAttendancePage] = useState(1);
  const [attendancePageSize, setAttendancePageSize] = useState(10);

  const [inquiriesPage, setInquiriesPage] = useState(1);
  const [inquiriesPageSize, setInquiriesPageSize] = useState(10);

  const [followupsPage, setFollowupsPage] = useState(1);
  const [followupsPageSize, setFollowupsPageSize] = useState(10);

  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(10);

  const [staffPage, setStaffPage] = useState(1);
  const [staffPageSize, setStaffPageSize] = useState(10);

  const [invoicesPage, setInvoicesPage] = useState(1);
  const [invoicesPageSize, setInvoicesPageSize] = useState(10);

  const [expensesPage, setExpensesPage] = useState(1);
  const [expensesPageSize, setExpensesPageSize] = useState(10);
  const [expenseSubTab, setExpenseSubTab] = useState('platform_revenue');
  const [reportDate, setReportDate] = useState(format(new Date(), 'yyyy-MM'));
  const [studentSubTab, setStudentSubTab] = useState('people');
  const [inquirySubTab, setInquirySubTab] = useState('inquiries');
  const [officeSubTab, setOfficeSubTab] = useState('staff');
  const [expiryDaysFilter, setExpiryDaysFilter] = useState(3);

  // Visual Seat Layout Designer state
  const [seatSearchQuery, setSeatSearchQuery] = useState('');
  const [debouncedSeatSearchQuery, setDebouncedSeatSearchQuery] = useState('');
  const [isFiltersCollapsed, setIsFiltersCollapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSeatSearchQuery(seatSearchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [seatSearchQuery]);
  const [seatFilterStatus, setSeatFilterStatus] = useState<'all' | 'free' | 'occupied' | 'partially_booked' | 'fully_occupied' | 'reserved' | 'maintenance'>('all');
  const [seatShiftFilter, setSeatShiftFilter] = useState<string>('all');
  const [seatsPerRow, setSeatsPerRow] = useState<number>(10);
  const [selectedSeatNum, setSelectedSeatNum] = useState<number | null>(null);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'info' | 'book'>('info');
  const [inspectorDuration, setInspectorDuration] = useState<number>(12);
  const [inspectorStartTime, setInspectorStartTime] = useState<string>('08:00 AM');

  useEffect(() => {
    if (selectedSeatNum !== null) {
      const activeSeatStudents = students.filter(s => s.seatNumber === selectedSeatNum && isStudentTrulyActive(s));
      if (activeSeatStudents.length > 0) {
        setExpandedStudentId(activeSeatStudents[0].id);
      } else {
        setExpandedStudentId(null);
      }
    } else {
      setExpandedStudentId(null);
    }
  }, [selectedSeatNum, students]);
  const [isSeatChangeOpen, setIsSeatChangeOpen] = useState(false);
  const [newTargetSeatNum, setNewTargetSeatNum] = useState<number>(0);
  const [isChangingSeatLoading, setIsChangingSeatLoading] = useState(false);
  const [isPrintSeatMapOpen, setIsPrintSeatMapOpen] = useState(false);

  // Enhanced Seat Layout Admin Panel states (Matching UI Spec)
  const [seatMode, setSeatMode] = useState<'view' | 'edit'>('view');
  const [seatLayoutPlanDuration, setSeatLayoutPlanDuration] = useState<number>(0);
  const [seatLayoutSlotStartTime, setSeatLayoutSlotStartTime] = useState<string>('');
  const [seatRows, setSeatRows] = useState<number>(5);
  const [seatCols, setSeatCols] = useState<number>(10);
  const [seatShape, setSeatShape] = useState<'seat' | 'square' | 'desk' | 'pill'>('seat');
  const [seatSize, setSeatSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [seatOverrides, setSeatOverrides] = useState<Record<string, { status: 'free' | 'occupied' | 'reserved' | 'maintenance'; customLabel?: string }>>({});
  const [seatMatrixMap, setSeatMatrixMap] = useState<Record<string, number>>({});
  const [draggedCellKey, setDraggedCellKey] = useState<string | null>(null);
  const [editingSeatItem, setEditingSeatItem] = useState<{ seatNum: number; cellKey: string; label: string; status: 'free' | 'occupied' | 'reserved' | 'maintenance' } | null>(null);
  const [isSeatPickerOpen, setIsSeatPickerOpen] = useState(false);
  const [isSeatFiltersOpen, setIsSeatFiltersOpen] = useState(false);

  // Tracking saved layout state for unsaved changes detection & discard
  const [savedLayout, setSavedLayout] = useState<{
    rows: number;
    cols: number;
    shape: 'seat' | 'square' | 'desk' | 'pill';
    size: 'sm' | 'md' | 'lg';
    overrides: Record<string, { status: 'free' | 'occupied' | 'reserved' | 'maintenance'; customLabel?: string }>;
    matrixMap: Record<string, number>;
  } | null>(null);
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);

  const hasUnsavedChanges = useMemo(() => {
    if (!savedLayout) return false;
    if (seatRows !== savedLayout.rows) return true;
    if (seatCols !== savedLayout.cols) return true;
    if (seatShape !== savedLayout.shape) return true;
    if (seatSize !== savedLayout.size) return true;
    if (JSON.stringify(seatOverrides) !== JSON.stringify(savedLayout.overrides)) return true;
    if (JSON.stringify(seatMatrixMap) !== JSON.stringify(savedLayout.matrixMap)) return true;
    return false;
  }, [savedLayout, seatRows, seatCols, seatShape, seatSize, seatOverrides, seatMatrixMap]);

  const discardUnsavedChanges = () => {
    if (savedLayout) {
      setSeatRows(savedLayout.rows);
      setSeatCols(savedLayout.cols);
      setSeatShape(savedLayout.shape);
      setSeatSize(savedLayout.size);
      setSeatOverrides(savedLayout.overrides);
      setSeatMatrixMap(savedLayout.matrixMap);
    }
    setSeatMode('view');
    setIsDiscardConfirmOpen(false);
    toast.info("Temporary changes discarded. Saved layout restored.");
  };

  const handleResetFilters = () => {
    setSeatFilterStatus('all');
    setSeatSearchQuery('');
    setSeatLayoutSlotStartTime('');
    setSeatLayoutPlanDuration(0);
    toast.info("Seat layout filters reset.");
  };

  // Helper function to sync seat matrix with current grid dimensions and quota
  const syncSeatMatrix = useCallback((rows: number, cols: number, totalSeats: number, currentMap: Record<string, number>): Record<string, number> => {
    const newMap: Record<string, number> = {};
    const placedSeats = new Set<number>();

    // 1. Preserve existing seat placements within new grid bounds (1 <= seatNumber <= totalSeats)
    Object.entries(currentMap || {}).forEach(([cellKey, seatNum]) => {
      const [rStr, cStr] = cellKey.split('-');
      const r = parseInt(rStr, 10);
      const c = parseInt(cStr, 10);
      if (r < rows && c < cols && seatNum >= 1 && seatNum <= totalSeats && !placedSeats.has(seatNum)) {
        newMap[cellKey] = seatNum;
        placedSeats.add(seatNum);
      }
    });

    // 2. Collect all seat numbers 1..totalSeats that are unplaced
    const unplacedSeats: number[] = [];
    for (let s = 1; s <= totalSeats; s++) {
      if (!placedSeats.has(s)) {
        unplacedSeats.push(s);
      }
    }

    // 3. Fill unplaced seats into available empty grid cells
    let unplacedIdx = 0;
    for (let r = 0; r < rows && unplacedIdx < unplacedSeats.length; r++) {
      for (let c = 0; c < cols && unplacedIdx < unplacedSeats.length; c++) {
        const cellKey = `${r}-${c}`;
        if (newMap[cellKey] === undefined) {
          newMap[cellKey] = unplacedSeats[unplacedIdx];
          unplacedIdx++;
        }
      }
    }

    return newMap;
  }, []);

  // Initialize or load seat layout from library
  useEffect(() => {
    if (library) {
      const total = library.totalSeats || 50;
      const initialRows = library.seatLayout?.rows || Math.max(5, Math.ceil(total / 10));
      const initialCols = library.seatLayout?.cols || 10;
      const initialShape = library.seatLayout?.shape || 'seat';
      const initialSize = library.seatLayout?.size || 'md';
      const initialOverrides = library.seatLayout?.overrides || {};
      const loadedMatrix = library.seatLayout?.matrixMap || {};
      const initialMatrix = syncSeatMatrix(initialRows, initialCols, total, loadedMatrix);
      
      setSeatRows(initialRows);
      setSeatCols(initialCols);
      setSeatShape(initialShape);
      setSeatSize(initialSize);
      setSeatOverrides(initialOverrides);
      setSeatMatrixMap(initialMatrix);

      setSavedLayout({
        rows: initialRows,
        cols: initialCols,
        shape: initialShape,
        size: initialSize,
        overrides: initialOverrides,
        matrixMap: initialMatrix
      });
    }
  }, [library, syncSeatMatrix]);

  // Sync seat matrix whenever rows, cols, or allocated quota change
  useEffect(() => {
    if (library) {
      const total = library.totalSeats || 50;
      setSeatMatrixMap(prev => syncSeatMatrix(seatRows, seatCols, total, prev));
    }
  }, [seatRows, seatCols, library, syncSeatMatrix]);

  const autoArrangeSeats = () => {
    const total = library?.totalSeats || 50;
    const newMap: Record<string, number> = {};
    let seatCount = 1;
    for (let r = 0; r < seatRows; r++) {
      for (let c = 0; c < seatCols; c++) {
        if (seatCount <= total) {
          newMap[`${r}-${c}`] = seatCount;
          seatCount++;
        }
      }
    }
    setSeatMatrixMap(newMap);
    toast.success(`Auto arranged ${seatCount - 1} seats into ${seatRows} rows × ${seatCols} columns!`);
  };

  const handleResetSeatLayout = () => {
    if (savedLayout) {
      discardUnsavedChanges();
    } else {
      autoArrangeSeats();
      setSeatOverrides({});
      toast.info("Seat layout reset to default.");
    }
  };

  const downloadSeatLayoutPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      });
      const pageWidth = doc.internal.pageSize.getWidth(); // 297
      const pageHeight = doc.internal.pageSize.getHeight(); // 210

      // 1. Header with subtle accent
      doc.setFillColor(15, 23, 42); // Slate 900
      doc.rect(15, 15, pageWidth - 30, 25, 'F'); // Dark header bar

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(library?.name || 'Library', 20, 26);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(library?.address || 'Floor Seating Layout Plan', 20, 34);

      // Right-aligned header info (Date & Stats)
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      const todayStr = format(new Date(), 'dd MMMM yyyy HH:mm');
      doc.text(`Generated: ${todayStr}`, pageWidth - 20, 26, { align: 'right' });

      const occupiedCount = students.filter(s => isStudentTrulyActive(s) && s.seatNumber && s.seatNumber > 0).length;
      const reservedCount = Object.values(seatOverrides).filter(o => o.status === 'reserved').length;
      const maintCount = Object.values(seatOverrides).filter(o => o.status === 'maintenance').length;
      const totalSeatsCount = library?.totalSeats || 0;
      const freeCount = Math.max(0, totalSeatsCount - occupiedCount - reservedCount - maintCount);

      doc.setFontSize(8);
      doc.text(`Total: ${totalSeatsCount} | Occupied: ${occupiedCount} | Free: ${freeCount} | Reserved: ${reservedCount} | Maintenance: ${maintCount}`, pageWidth - 20, 34, { align: 'right' });

      // 2. Legend
      let startX = 15;
      const legendY = 46;
      const legendWidth = 8;
      const legendHeight = 4;

      const drawLegendItem = (x: number, label: string, fill: [number, number, number], stroke: [number, number, number]) => {
        doc.setFillColor(fill[0], fill[1], fill[2]);
        doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
        doc.setLineWidth(0.3);
        doc.rect(x, legendY, legendWidth, legendHeight, 'FD');

        doc.setTextColor(51, 65, 85); // Slate 700
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text(label, x + legendWidth + 2, legendY + 3.2);
        return x + legendWidth + 2 + doc.getTextWidth(label) + 10;
      };

      startX = drawLegendItem(startX, 'FREE', [240, 253, 244], [187, 247, 208]);
      startX = drawLegendItem(startX, 'OCCUPIED', [254, 242, 242], [254, 205, 205]);
      startX = drawLegendItem(startX, 'RESERVED', [254, 252, 232], [254, 240, 138]);
      startX = drawLegendItem(startX, 'MAINTENANCE', [241, 245, 249], [226, 232, 240]);

      // 3. Grid Divider
      doc.setDrawColor(226, 232, 240); // Slate 200
      doc.setLineWidth(0.5);
      doc.line(15, 54, pageWidth - 15, 54);

      // 4. Seating Grid Drawing
      const gridXStart = 25;
      const gridYStart = 64;
      const gridWidthAvailable = pageWidth - 15 - gridXStart; // 257mm
      const gridHeightAvailable = pageHeight - 15 - gridYStart; // 131mm

      const gap = 1.5;
      let colWidth = (gridWidthAvailable - (seatCols - 1) * gap) / seatCols;
      let rowHeight = (gridHeightAvailable - (seatRows - 1) * gap) / seatRows;

      // Cap sizes to look balanced on smaller grids
      if (colWidth > 35) colWidth = 35;
      if (rowHeight > 22) rowHeight = 22;

      const finalGridWidth = seatCols * colWidth + (seatCols - 1) * gap;
      const finalGridHeight = seatRows * rowHeight + (seatRows - 1) * gap;

      const startXOffset = gridXStart + (gridWidthAvailable - finalGridWidth) / 2;
      const startYOffset = gridYStart + (gridHeightAvailable - finalGridHeight) / 2;

      // Draw Column Header Numbers
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(148, 163, 184); // Slate 400
      for (let c = 0; c < seatCols; c++) {
        const cx = startXOffset + c * (colWidth + gap) + colWidth / 2;
        const cy = startYOffset - 3;
        doc.text((c + 1).toString(), cx, cy, { align: 'center' });
      }

      // Draw rows & seat cards
      for (let r = 0; r < seatRows; r++) {
        const rowLetter = String.fromCharCode(65 + r);
        const ry = startYOffset + r * (rowHeight + gap);

        // Draw Left Row Letter Label
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(71, 85, 105); // Slate 600
        doc.text(rowLetter, startXOffset - 6, ry + rowHeight / 2 + 1.5, { align: 'center' });

        for (let c = 0; c < seatCols; c++) {
          const rx = startXOffset + c * (colWidth + gap);
          const cellKey = `${r}-${c}`;
          const seatNum = seatMatrixMap[cellKey];

          if (seatNum !== undefined) {
            let status: 'free' | 'occupied' | 'reserved' | 'maintenance' = 'free';
            let seatStudent: any = undefined;
            if (seatLayoutPlanDuration > 0 || (seatLayoutSlotStartTime && seatLayoutSlotStartTime !== 'all')) {
              const operatingInfo = getLibraryOperatingHours(library);
              const isAvailable = checkSeatAvailability(seatNum, students, seatLayoutPlanDuration, seatLayoutSlotStartTime, undefined, operatingInfo);
              if (!isAvailable) status = 'occupied';
            } else {
              seatStudent = students.find(s => s.seatNumber === seatNum && isStudentTrulyActive(s));
              if (seatStudent) {
                status = 'occupied';
              }
            }
            
            if (status === 'free' && seatOverrides[seatNum]?.status) {
              status = seatOverrides[seatNum].status;
            }

            const displayNum = seatOverrides[seatNum]?.customLabel || seatNum.toString();

            // Set colors based on status
            let fill: [number, number, number] = [240, 253, 244];
            let stroke: [number, number, number] = [187, 247, 208];
            let textHex = '#065f46';
            let subTextHex = '#047857';

            if (status === 'occupied') {
              fill = [254, 242, 242];
              stroke = [254, 205, 205];
              textHex = '#991b1b';
              subTextHex = '#be123c';
            } else if (status === 'reserved') {
              fill = [254, 252, 232];
              stroke = [254, 240, 138];
              textHex = '#92400e';
              subTextHex = '#b45309';
            } else if (status === 'maintenance') {
              fill = [241, 245, 249];
              stroke = [226, 232, 240];
              textHex = '#475569';
              subTextHex = '#64748b';
            }

            doc.setFillColor(fill[0], fill[1], fill[2]);
            doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
            doc.setLineWidth(0.3);

            const isPill = seatShape === 'pill';
            if (isPill) {
              const radius = Math.min(colWidth, rowHeight) / 2;
              doc.roundedRect(rx, ry, colWidth, rowHeight, radius, radius, 'FD');
            } else {
              doc.roundedRect(rx, ry, colWidth, rowHeight, 3, 3, 'FD');
            }

            // Seat Number text
            doc.setFontSize(8);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(textHex);
            doc.text(`#${displayNum}`, rx + colWidth / 2, ry + rowHeight / 2 - 1, { align: 'center' });

            // Occupant Name or Status text
            doc.setFontSize(6.5);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(subTextHex);
            const displayStatusText = seatStudent ? seatStudent.name : status.toUpperCase();

            let truncatedText = displayStatusText;
            const maxTextWidth = colWidth - 2;
            if (doc.getTextWidth(truncatedText) > maxTextWidth) {
              while (truncatedText.length > 0 && doc.getTextWidth(truncatedText + '...') > maxTextWidth) {
                truncatedText = truncatedText.substring(0, truncatedText.length - 1);
              }
              truncatedText = truncatedText + '...';
            }
            doc.text(truncatedText, rx + colWidth / 2, ry + rowHeight / 2 + 3, { align: 'center' });
          } else {
            // Empty Cell
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(241, 245, 249);
            doc.setLineWidth(0.2);
            doc.roundedRect(rx, ry, colWidth, rowHeight, 3, 3, 'FD');
          }
        }
      }

      doc.save(`${library?.name || 'Library'}_Seat_Layout_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
      toast.success("Seat layout PDF downloaded successfully.");
    } catch (err) {
      console.error("Failed to generate seat layout PDF", err);
      toast.error("An error occurred while generating the PDF");
    }
  };

  const handleSaveSeatLayout = async () => {
    if (!library?.id) {
      toast.error("Library record not found");
      return;
    }
    try {
      setIsSubmitting(true);
      const libRef = doc(db, 'libraries', library.id);
      const libSnap = await getDoc(libRef);
      const oldData = libSnap.exists() ? libSnap.data() : null;
      
      const newData = {
        seatLayout: {
          rows: seatRows,
          cols: seatCols,
          shape: seatShape,
          size: seatSize,
          overrides: seatOverrides,
          matrixMap: seatMatrixMap,
          updatedAt: serverTimestamp()
        }
      };

      await updateDoc(libRef, newData);
      
      await logAudit(
        'UPDATE_SEAT_LAYOUT', 
        { libraryId: library.id }, 
        'library', 
        library.id, 
        oldData?.seatLayout, 
        newData.seatLayout
      );
      setSavedLayout({
        rows: seatRows,
        cols: seatCols,
        shape: seatShape,
        size: seatSize,
        overrides: seatOverrides,
        matrixMap: seatMatrixMap
      });
      setSeatMode('view');
      toast.success("Seat layout configuration saved successfully!");
    } catch (err) {
      console.error("Save seat layout error:", err);
      toast.error("Failed to save seat layout");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDropSeatOnCell = (srcKey: string, tgtKey: string) => {
    if (!srcKey || srcKey === tgtKey) return;
    setSeatMatrixMap(prev => {
      const copy = { ...prev };
      const srcVal = copy[srcKey];
      const tgtVal = copy[tgtKey];

      if (srcVal !== undefined) {
        if (tgtVal !== undefined) {
          copy[srcKey] = tgtVal;
          copy[tgtKey] = srcVal;
        } else {
          copy[tgtKey] = srcVal;
          delete copy[srcKey];
        }
      }
      return copy;
    });
    setDraggedCellKey(null);
    toast.success("Seat position rearranged!");
  };

  const [inquiryActionModal, setInquiryActionModal] = useState<{
    open: boolean;
    type: 'follow_up' | 'convert' | 'reject' | 'view_history';
    inquiry: Inquiry | null;
  }>({ 
    open: false, 
    type: 'follow_up', 
    inquiry: null 
  });
  const [followUpChoice, setFollowUpChoice] = useState<'joined' | 'reschedule' | 'not_interested' | null>(null);
  const [actionComment, setActionComment] = useState('');
  const [actionFollowUpDate, setActionFollowUpDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);

  const downloadInvoicePDF = (invoice: Invoice, library: Library) => {
    if (user.role !== 'library-admin' && user.role !== 'library-staff' && user.role !== 'super-admin') {
      toast.error('Unauthorized');
      return;
    }
    try {
      downloadInvoicePDFUtil(invoice, library);
    } catch (e: any) {
      console.error("PDF Download error:", e);
      toast.error('Failed to generate PDF: ' + e.message);
    }
  };

  const logAction = async (action: string, details: any) => {
    try {
      await addDoc(collection(db, 'audit_logs'), {
        libraryId: library?.id,
        adminUid: user.uid,
        adminName: user.name,
        action,
        details,
        timestamp: serverTimestamp()
      });
    } catch (e) {
      console.error('Failed to log action', e);
    }
  };

  useEffect(() => {
    let unsub: (() => void) | undefined;

    const initLibrary = async () => {
      setIsLibraryLoading(true);
      try {
        if (!user.libraryId && user.role === 'library-admin') {
          // Find library owned by this user
          const q = query(collection(db, 'libraries'), where('ownerUid', '==', user.uid));
          unsub = onSnapshot(q, (snap) => {
            if (!snap.empty) {
              setLibrary({ id: snap.docs[0].id, ...snap.docs[0].data() } as Library);
            } else {
              setLibrary(null);
            }
            setIsLibraryLoading(false);
          }, (err) => {
            console.error("Library query snap error:", err);
            setIsLibraryLoading(false);
          });
        } else if (user.libraryId) {
          unsub = onSnapshot(doc(db, 'libraries', user.libraryId), (docSnap) => {
            if (docSnap.exists()) {
              setLibrary({ id: docSnap.id, ...docSnap.data() } as Library);
            } else {
              setLibrary(null);
            }
            setIsLibraryLoading(false);
          }, (err) => {
            console.error("Library listener error:", err);
            handleFirestoreError(err, OperationType.GET, `libraries/${user.libraryId}`, false);
            setIsLibraryLoading(false);
          });
        } else {
          setIsLibraryLoading(false);
        }
      } catch (err) {
        console.error("initLibrary error:", err);
        setIsLibraryLoading(false);
      }
    };

    initLibrary().catch(err => console.error("initLibrary error in useEffect:", err));

    return () => {
      if (unsub) unsub();
    };
  }, [user.uid, user.libraryId]);

  useEffect(() => {
    if (!library) return;

    setIsStudentsLoading(true);
    setIsStaffLoading(true);
    setIsAttendanceLoading(true);
    setIsInquiriesLoading(true);
    setIsBillsLoading(true);

    const qStudents = query(collection(db, 'students'), where('libraryId', '==', library.id));
    const unsubStudents = onSnapshot(qStudents, (snap) => {
      setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() } as Student)));
      setIsStudentsLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'students', false);
      setIsStudentsLoading(false);
    });

    const qStaff = query(collection(db, 'users'), where('libraryId', '==', library.id), where('role', 'in', ['library-staff', 'library-admin']));
    const unsubStaff = onSnapshot(qStaff, (snap) => {
      setStaff(snap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
      setIsStaffLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'users-staff', false);
      setIsStaffLoading(false);
    });

    const qAttendance = query(collection(db, 'attendance_logs'), where('libraryId', '==', library.id));
    const unsubAttendance = onSnapshot(qAttendance, (snap) => {
      setAttendance(snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceLog)));
      setIsAttendanceLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'attendance_logs', false);
      setIsAttendanceLoading(false);
    });

    const qInquiries = query(collection(db, 'inquiries'), where('libraryId', '==', library.id));
    const unsubInquiries = onSnapshot(qInquiries, (snap) => {
      setInquiries(snap.docs.map(d => ({ id: d.id, ...d.data() } as Inquiry)));
      setIsInquiriesLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'inquiries', false);
      setIsInquiriesLoading(false);
    });

    const qBills = query(collection(db, 'bills'), where('libraryId', '==', library.id));
    const unsubBills = onSnapshot(qBills, (snap) => {
      setBills(snap.docs.map(d => ({ id: d.id, ...d.data() } as Bill)));
      setIsBillsLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'bills', false);
      setIsBillsLoading(false);
    });

    const qInvoices = query(collection(db, 'invoices'), where('libraryId', '==', library.id));
    const unsubInvoices = onSnapshot(qInvoices, (snap) => {
      setMyInvoices(snap.docs.map(d => ({ id: d.id, ...d.data() } as Invoice)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'invoices', false);
    });

    const qExpenses = query(collection(db, 'expenses'), where('libraryId', '==', library.id));
    const unsubExpenses = onSnapshot(qExpenses, (snap) => {
      setExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() } as Expense)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'expenses', false);
    });

    const unsubConfig = onSnapshot(doc(db, 'public_settings', 'payment'), (docSnap) => {
      if (docSnap.exists()) {
        setPlatformConfig(docSnap.data() as any);
      } else {
        getDoc(doc(db, 'public_settings', 'main')).then(mSnap => {
          if (mSnap.exists()) {
            setPlatformConfig(mSnap.data() as any);
          }
        });
      }
    }, (err) => {
      console.error("Platform config listener error:", err);
    });

    return () => {
      unsubConfig();
      unsubStudents();
      unsubStaff();
      unsubAttendance();
      unsubInquiries();
      unsubBills();
      unsubInvoices();
      unsubExpenses();
    };
  }, [library]);

  const validateStudentForm = (data: any) => {
    const errors: Record<string, string> = {};
    if (!data.name?.trim()) errors.name = 'Full name is required';
    if (!data.phone?.trim()) errors.phone = 'Phone number is required';
    else if (!validatePhone(data.phone)) errors.phone = 'Enter a valid 10-digit phone number';
    if (!data.email?.trim() || !validateEmail(data.email)) errors.email = 'A valid email is required for login';
    if (!data.seatNumber) errors.seatNumber = 'Please select a seat';
    if (!data.paymentMethod) errors.paymentMethod = 'Please select a payment method';
    if (!data.baseAmount || Number(data.baseAmount) <= 0) {
      errors.baseAmount = 'Base Amount is required.';
    }
    if (data.amount === '' || data.amount === null || Number(data.amount) <= 0) {
      errors.amount = 'Payment Amount is required.';
    }
    
    // Normalize Joining/Start Date
    let startValStr = '';
    if (data.startDate) {
      startValStr = data.startDate;
    } else if (data.joiningDate) {
      const startD = toJSDate(data.joiningDate);
      if (startD) startValStr = format(startD, 'yyyy-MM-dd');
    }

    // Normalize Expiry/End Date
    let endValStr = '';
    if (data.endDate) {
      endValStr = data.endDate;
    } else if (data.expiryDate) {
      const endD = toJSDate(data.expiryDate);
      if (endD) endValStr = format(endD, 'yyyy-MM-dd');
    }

    // Ensure Expiry/End Date is greater than or equal to Joining/Start Date
    if (startValStr && endValStr && endValStr < startValStr) {
      errors.endDate = 'Expiry date cannot be before Joining date';
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleResetAddStudentForm = () => {
    setNewStudent({ 
      name: '', 
      email: '', 
      phone: '', 
      planType: 'custom_date', 
      seatNumber: 0,
      startDate: format(new Date(), 'yyyy-MM-dd'),
      endDate: format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
      baseAmount: '',
      discountType: 'flat',
      discountValue: '',
      amount: '',
      paymentMethod: '',
      paymentStatus: 'pending',
      planDuration: '6h',
      studyDuration: 0,
      slotStartTime: '08:00 AM',
      slotEndTime: ''
    });
    setAddStudentStep(1);
    setFormErrors({});
  };

  const handleAddStudent = async (isReactivationConfirm = false) => {
    if (!library) return;

    if (library.strictMode && ['payment_due', 'overdue', 'expired'].includes(library.subscriptionStatus || '')) {
      toast.error("Operation restricted: Subscription payment is pending in Strict Mode. Please settle your invoice in the Payments tab to resume.");
      return;
    }

    const initialStudentStatus = newStudent.paymentStatus === 'paid' ? 'active' : 'pending';
    if (initialStudentStatus === 'active') {
      const activeCount = students.filter(s => s.status === 'active').length;
      const seatLimit = library.subscriptionPlan?.seatLimit || library.totalSeats || 50;
      if (activeCount >= seatLimit) {
        toast.error(`Active seat limit reached (${activeCount}/${seatLimit} seats). Please upgrade your subscription plan or deactivate an active student to activate this student.`);
        return;
      }
    }

    if (!validateStudentForm(newStudent)) {
      if (!newStudent.name?.trim() || !newStudent.phone?.trim() || !validatePhone(newStudent.phone) || !newStudent.email?.trim() || !validateEmail(newStudent.email)) {
        setAddStudentStep(1);
      } else if (!newStudent.seatNumber || newStudent.seatNumber <= 0 || !newStudent.startDate || !newStudent.endDate) {
        setAddStudentStep(2);
      } else if (!newStudent.paymentMethod || newStudent.amount === '' || newStudent.amount === null || Number(newStudent.amount) <= 0) {
        setAddStudentStep(3);
      }
      return;
    }
    
    setIsSubmitting(true);
    
    // Duplicate check
    const errors: Record<string, string> = { ...formErrors };
    let hasDuplicate = false;

    // Check if student already exists in this library
    const qEmail = query(collection(db, 'students'), where('libraryId', '==', library.id), where('email', '==', newStudent.email.trim().toLowerCase()));
    const snapEmail = await getDocs(qEmail);
    const qPhone = query(collection(db, 'students'), where('libraryId', '==', library.id), where('phone', '==', newStudent.phone.trim()));
    const snapPhone = await getDocs(qPhone);

    const existingEmailDoc = !snapEmail.empty ? snapEmail.docs[0] : null;
    const existingPhoneDoc = !snapPhone.empty ? snapPhone.docs[0] : null;
    const existingInLibDoc = existingEmailDoc || existingPhoneDoc;

    if (existingInLibDoc) {
      const existingData = existingInLibDoc.data();
      if (existingData.status === 'active' || existingData.status === 'pending' || existingData.status === 'expired') {
        if (existingEmailDoc) {
          errors.email = "This email is already registered in this library.";
        }
        if (existingPhoneDoc) {
          errors.phone = "This phone number is already registered in this library.";
        }
        hasDuplicate = true;
      } else if (!isReactivationConfirm && (existingData.status === 'left' || existingData.status === 'left_library')) {
        setReactivateStudentDoc({ id: existingInLibDoc.id, ...existingData });
        setShowReactivateConfirm(true);
        setIsSubmitting(false);
        return;
      }
    }

    if (hasDuplicate) {
        setFormErrors(errors);
        setIsSubmitting(false);
        if (errors.email || errors.phone) setAddStudentStep(1);
        return;
    }

    const operatingInfo = getLibraryOperatingHours(library);
    const studyDur = newStudent.studyDuration || parsePlanLimitHours(newStudent.planDuration, undefined, operatingInfo);
    const slotStart = newStudent.slotStartTime || operatingInfo.openTime;
    const slotEnd = newStudent.slotEndTime || calculateEndTime(slotStart, studyDur);
    const seatOccupied = students.some(
      s => isStudentTrulyActive(s) &&
           s.seatNumber === newStudent.seatNumber &&
           checkTimeSlotOverlap(
             slotStart,
             slotEnd,
             s.slotStartTime || operatingInfo.openTime,
             s.slotEndTime || calculateEndTime(s.slotStartTime || operatingInfo.openTime, getStudentActualDuration(s, operatingInfo))
           )
    );
    if (seatOccupied && Number(newStudent.seatNumber) > 0) {
      toast.error(`This slot has just been booked by another user or has an overlapping booking for Seat #${newStudent.seatNumber} (${slotStart} - ${slotEnd}). Please select another available slot.`);
      setIsSubmitting(false);
      setAddStudentStep(2);
      return;
    }

    try {
      let targetUid = '';
      let isNewUser = false;
      const tempPassword = `lib${newStudent.phone.substring(0, 5)}!`;

      if (existingInLibDoc && (existingInLibDoc.data().status === 'left' || existingInLibDoc.data().status === 'left_library')) {
        // Re-enrolling/reactivating a student who previously left THIS library
        targetUid = existingInLibDoc.id;
        toast.info(`Re-enrolling left student profile (${existingInLibDoc.data().name || newStudent.name})...`);
      } else {
        // Check 'users' collection scoped to this library
        let existingGlobalUser: any = null;
        try {
          const userQ = query(collection(db, 'users'), where('libraryId', '==', library.id), where('email', '==', newStudent.email.trim().toLowerCase()));
          const userSnap = await getDocs(userQ);
          if (!userSnap.empty) {
            existingGlobalUser = userSnap.docs[0];
          } else {
            const userPhoneQ = query(collection(db, 'users'), where('libraryId', '==', library.id), where('phone', '==', newStudent.phone.trim()));
            const userPhoneSnap = await getDocs(userPhoneQ);
            if (!userPhoneSnap.empty) {
              existingGlobalUser = userPhoneSnap.docs[0];
            }
          }
        } catch (e) {
          console.warn("User lookup notice:", e);
        }

        if (existingGlobalUser) {
          targetUid = existingGlobalUser.id;
          toast.info(`Linking student profile for ${existingGlobalUser.data().name || newStudent.name}...`);
        } else {
          // Create new Auth user using secondary app
          const authRes = await createUserWithEmailAndPassword(secondaryAuth, newStudent.email.trim().toLowerCase(), tempPassword);
          targetUid = authRes.user.uid;
          isNewUser = true;
          await signOut(secondaryAuth);
        }
      }

      // 3. Atomically create profile, student document, and log mappings using writeBatch
      const initialStudentStatus = newStudent.paymentStatus === 'paid' ? 'active' : 'pending';

      const userProfile: UserProfile = {
        uid: targetUid,
        email: newStudent.email.trim().toLowerCase(),
        name: newStudent.name,
        role: 'student',
        phone: newStudent.phone.trim(),
        approvalStatus: 'approved',
        libraryId: library.id,
        memberships: {
          [library.id]: {
            role: 'student',
            status: initialStudentStatus,
            libraryName: library?.name
          }
        }
      };

      const joiningDate = new Date(newStudent.startDate);
      let expiryDate = new Date(joiningDate);
      
      if (newStudent.planType === 'weekly') {
        expiryDate.setDate(expiryDate.getDate() + 7);
      } else if (newStudent.planType === 'monthly') {
        expiryDate.setMonth(expiryDate.getMonth() + 1);
      } else if (newStudent.planType === 'quarterly') {
        expiryDate.setMonth(expiryDate.getMonth() + 3);
      } else if (newStudent.planType === 'custom_date') {
        expiryDate = new Date(newStudent.endDate);
      }
      
      const libPrefix = library?.name.replace(/\s+/g, '').substring(0, 4).toUpperCase();
      const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
      const customId = `${libPrefix}-${randomPart}`;

      const currentMonthLabel = format(new Date(), 'MMMM yyyy');

      // Initialize atomic transaction batch
      const batch = writeBatch(db);

      // Add to 'users' collection
      batch.set(doc(db, 'users', targetUid), userProfile, { merge: true });

      // Add to 'students' tracking collection
      batch.set(doc(db, 'students', targetUid), {
        ...newStudent,
        studentCustomId: existingInLibDoc?.data()?.studentCustomId || customId,
        libraryId: library.id,
        joiningDate: joiningDate,
        expiryDate: expiryDate,
        status: initialStudentStatus,
        lastPayment: newStudent.paymentStatus === 'paid' ? serverTimestamp() : null
      }, { merge: true });

      // Generate doc references for bills & payments
      const billRef = doc(collection(db, 'bills'));
      batch.set(billRef, {
        studentUid: targetUid,
        libraryId: library.id,
        amount: Number(newStudent.amount),
        status: newStudent.paymentStatus,
        billingMonth: currentMonthLabel,
        createdAt: serverTimestamp(),
        paidAt: newStudent.paymentStatus === 'paid' ? serverTimestamp() : null,
      });

      const paymentRef = doc(collection(db, 'student_payments'));
      batch.set(paymentRef, {
        studentUid: targetUid,
        libraryId: library.id,
        amount: Number(newStudent.amount),
        method: newStudent.paymentMethod,
        status: newStudent.paymentStatus,
        billId: billRef.id,
        paidAt: newStudent.paymentStatus === 'paid' ? serverTimestamp() : null,
        createdAt: serverTimestamp()
      });

      // Update inquiry if onboarding from one
      if (convertingInquiryId) {
        batch.update(doc(db, 'inquiries', convertingInquiryId), {
          status: 'converted'
        });
      }

      // Add welcome notification
      const notificationRef = doc(collection(db, 'notifications'));
      batch.set(notificationRef, {
        user_uid: targetUid,
        title: 'Welcome to ' + library?.name,
        message: 'Your account has been created. We are excited to have you!',
        type: 'student',
        read: false,
        created_at: serverTimestamp()
      });

      // Commit entire onboarding transaction batch atomically
      await batch.commit();

      // Log the audit action successfully
      await logAction('ADD_STUDENT', { studentId: targetUid, name: newStudent.name });
      
      if (convertingInquiryId) {
        setConvertingInquiryId(null);
      }
      
      setIsAddingStudent(false);
      setNewStudent({ 
        name: '', 
        email: '', 
        phone: '', 
        planType: 'custom_date', 
        seatNumber: 0, 
        startDate: format(new Date(), 'yyyy-MM-dd'),
        endDate: format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
        baseAmount: '',
        discountType: 'flat',
        discountValue: '',
        amount: '',
        paymentMethod: '',
        paymentStatus: 'pending',
        planDuration: '6h',
        studyDuration: 0,
        slotStartTime: '08:00 AM',
        slotEndTime: ''
      });
      setFormErrors({});
      toast.success(`Student registered! Temp Password: ${tempPassword}`, { duration: 10000 });
    } catch (error: any) {
      console.error(error);
      toast.error(getFriendlyErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (newStaff.email && newStaff.email.includes('@') && newStaff.email.includes('.')) {
      const checkEmail = async () => {
        const q = query(collection(db, 'users'), where('email', '==', newStaff.email.trim()));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const u = snap.docs[0].data() as UserProfile;
          if (u.libraryId && u.libraryId !== library?.id && u.role === 'library-staff') {
            setStaffEmailError("This staff account is already assigned to another library. A staff member can only belong to one active library at a time. Please ask the current library administrator to remove the staff before assigning them to another library.");
          } else {
            setStaffEmailError(null);
          }
        } else {
          setStaffEmailError(null);
        }
      };
      checkEmail().catch(err => console.error("checkEmail error:", err));
    } else {
      setStaffEmailError(null);
    }
  }, [newStaff.email, library?.id]);

  useEffect(() => {
    if (!isAddingStaff) {
      setAddStaffNameError(null);
      setAddStaffPhoneError(null);
      setAddStaffEmailError(null);
    }
  }, [isAddingStaff]);

  useEffect(() => {
    if (!editingStaff) {
      setEditStaffNameError(null);
      setEditStaffPhoneError(null);
    }
  }, [editingStaff]);

  const validateStaffName = (name: string): string | null => {
    if (!name.trim()) return "Name is required";
    const nameRegex = /^[A-Za-z\s]+$/;
    if (!nameRegex.test(name.trim())) {
      return "Name can only contain alphabetic characters and spaces";
    }
    return null;
  };

  const validateStaffPhone = (phone: string): string | null => {
    if (!phone.trim()) return "Phone number is required";
    const phoneRegex = /^[6-9]\d{9}$/;
    if (!phoneRegex.test(phone.trim())) {
      return "Please enter a valid 10-digit Indian mobile number (starts with 6-9)";
    }
    return null;
  };

  const validateStaffEmail = (email: string): string | null => {
    if (!email.trim()) return "Email is required";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim().toLowerCase())) {
      return "Please enter a valid email address";
    }
    return null;
  };

  const handleAddStaff = async () => {
    if (!library) return;

    // Run all validations
    const nameErr = validateStaffName(newStaff.name);
    const phoneErr = validateStaffPhone(newStaff.phone);
    const emailErr = validateStaffEmail(newStaff.email);

    if (nameErr || phoneErr || emailErr) {
      setAddStaffNameError(nameErr);
      setAddStaffPhoneError(phoneErr);
      setAddStaffEmailError(emailErr);
      toast.error('Please fix the validation errors first');
      return;
    }

    if (staffEmailError) {
      toast.error(staffEmailError);
      return;
    }
    
    setIsSubmitting(true);
    const activeRole = officeSubTab === 'library-admin' ? 'library-admin' : 'library-staff';
    const activeRoleLabel = activeRole === 'library-admin' ? 'Library Admin' : 'Library Staff';

    // Enforce "Each library should have only one active Library Admin"
    if (activeRole === 'library-admin') {
      const activeAdmins = staff.filter(s => s.role === 'library-admin' && s.approvalStatus !== 'disabled');
      if (activeAdmins.length >= 1) {
        toast.error("Each library is allowed only one active Library Admin. This library already has an active Library Admin.");
        setIsSubmitting(false);
        return;
      }
    }

    try {
      // 1. Check if user exists in this library by email or phone
      let existingUser: UserProfile | null = null;
      try {
        const userQ = query(collection(db, 'users'), where('libraryId', '==', library.id), where('email', '==', newStaff.email.trim().toLowerCase()));
        const userSnap = await getDocs(userQ);
        if (!userSnap.empty) {
          existingUser = userSnap.docs[0].data() as UserProfile;
        } else {
          const qPhone = query(collection(db, 'users'), where('libraryId', '==', library.id), where('phone', '==', newStaff.phone.trim()));
          const snapPhone = await getDocs(qPhone);
          if (!snapPhone.empty) {
            existingUser = snapPhone.docs[0].data() as UserProfile;
          }
        }
      } catch (e) {
        console.warn("Staff lookup notice:", e);
      }

      if (existingUser) {
        setConfirmationModal({
          isOpen: true,
          title: 'Add Existing User',
          description: `${existingUser.name || 'User'} already has an account on LibStack. Add them to this library? Note: They will be de-associated from any previous library membership.`,
          confirmText: `Add as ${activeRoleLabel}`,
          onConfirm: async () => {
            setConfirmationModal(prev => ({ ...prev, isLoading: true }));
            try {
              // Strictly Enforce Single Library Rule:
              // 1. Clear ALL existing memberships for this user
              const membershipsQ = query(collection(db, 'memberships'), where('userId', '==', existingUser.uid));
              const membershipsSnap = await getDocs(membershipsQ);
              const batch = writeBatch(db);
              membershipsSnap.docs.forEach(mDoc => {
                batch.delete(mDoc.ref);
              });
              
              // 2. Create the NEW membership
              const newMemRef = doc(db, 'memberships', `${existingUser.uid}_${library.id}`);
              batch.set(newMemRef, {
                userId: existingUser.uid,
                libraryId: library.id,
                libraryName: library.name,
                role: activeRole,
                status: 'active',
                joinedAt: serverTimestamp(),
                permissions: DEFAULT_ROLE_PERMISSIONS[activeRole] || []
              });

              // 3. Update the user profile
              const userRef = doc(db, 'users', existingUser.uid);
              batch.update(userRef, {
                libraryId: library.id,
                role: activeRole,
                memberships: {
                  [library.id]: {
                    role: activeRole,
                    status: 'active',
                    libraryName: library?.name
                  }
                }
              });

              await batch.commit();

              // Audit logging
              await logAudit(
                'STAFF_TRANSFERRED', 
                { 
                  libraryId: library.id, 
                  prevLibraryId: existingUser.libraryId || null,
                  role: activeRole 
                }, 
                'user', 
                existingUser.uid, 
                { libraryId: existingUser.libraryId, role: existingUser.role },
                { libraryId: library.id, role: activeRole }
              );

              toast.success(`User transferred and added to library as ${activeRoleLabel} successfully.`);
              setIsSubmitting(false);
              setNewStaff({ name: '', email: '', role: 'library-staff', phone: '' });
              setIsAddingStaff(false);
            } catch (err) {
              toast.error('Failed to transfer user');
            } finally {
              setConfirmationModal(prev => ({ ...prev, isOpen: false, isLoading: false }));
            }
          }
        });
        setIsSubmitting(false);
        return;
      }

      const libNamePart = (library?.name || 'lib').replace(/\s+/g, '').toLowerCase().substring(0, 4);
      const tempPassword = `${libNamePart}1234`;
      const authRes = await createUserWithEmailAndPassword(secondaryAuth, newStaff.email.trim().toLowerCase(), tempPassword);
      const newStaffUid = authRes.user.uid;
      await signOut(secondaryAuth);

      const userProfile: UserProfile = {
        uid: newStaffUid,
        email: newStaff.email.trim().toLowerCase(),
        name: newStaff.name,
        phone: newStaff.phone.trim(),
        role: activeRole,
        approvalStatus: 'approved',
        accountStatus: 'active',
        libraryId: library.id,
        memberships: {
          [library.id]: {
            role: activeRole,
            status: 'active',
            libraryName: library?.name
          }
        }
      };

      const newStaffBatch = writeBatch(db);
      newStaffBatch.set(doc(db, 'users', newStaffUid), userProfile);
      newStaffBatch.set(doc(db, 'memberships', `${newStaffUid}_${library.id}`), {
        userId: newStaffUid,
        libraryId: library.id,
        libraryName: library?.name || 'Library',
        role: activeRole,
        status: 'active',
        joinedAt: serverTimestamp(),
        permissions: DEFAULT_ROLE_PERMISSIONS[activeRole] || []
      });
      await newStaffBatch.commit();

      // Send password reset email
      await sendPasswordResetEmail(auth, newStaff.email.trim().toLowerCase());

      await logAction('ADD_STAFF', { staffUid: newStaffUid, name: newStaff.name, role: activeRole });
      
      setIsAddingStaff(false);
      setNewStaff({ name: '', email: '', phone: '', role: 'library-staff' });
      toast.success(`${activeRoleLabel} added successfully!`, {
        description: `Temporary password: ${tempPassword}. A password reset link has been sent.`,
        duration: 10000,
      });
    } catch (error: any) {
      console.error('Registration Error details:', error);
      toast.error(`Failed to add staff: ${getFriendlyErrorMessage(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStaff = async () => {
    if (!editingStaff) return;

    // Run validation for edit
    const nameErr = validateStaffName(editingStaff.name || '');
    const phoneErr = validateStaffPhone(editingStaff.phone || '');

    if (nameErr || phoneErr) {
      setEditStaffNameError(nameErr);
      setEditStaffPhoneError(phoneErr);
      toast.error('Please fix the validation errors first');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'users', editingStaff.uid), {
        name: editingStaff.name,
        phone: editingStaff.phone?.trim() || '',
        role: editingStaff.role
      });
      toast.success('Staff updated successfully');
      setEditingStaff(null);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, 'users-staff');
      toast.error('Failed to update staff');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStaffStatus = async (staffMember: UserProfile) => {
    const newStatus = staffMember.approvalStatus === 'disabled' ? 'approved' : 'disabled';
    try {
      await updateDoc(doc(db, 'users', staffMember.uid), {
        approvalStatus: newStatus
      });
      toast.success(`Staff ${newStatus === 'approved' ? 'enabled' : 'disabled'} successfully`);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, 'users-staff-status');
      toast.error('Failed to update staff status');
    }
  };

  const handleSendReminderAll = async () => {
    const expiringStudents = activeStudentsList.filter(s => {
      const daysLeft = toJSDate(s.expiryDate) ? differenceInDays(toJSDate(s.expiryDate)!, new Date()) : -1;
      return daysLeft >= 0 && daysLeft <= expiryDaysFilter;
    });

    if (expiringStudents.length === 0) {
      toast.error('No students found to remind in this period');
      return;
    }

    setConfirmationModal({
      isOpen: true,
      title: 'Send Batch Reminders',
      description: `Are you sure you want to send reminders to ${expiringStudents.length} students?`,
      confirmText: 'Send Reminders',
      onConfirm: async () => {
        setConfirmationModal(prev => ({ ...prev, isLoading: true }));
        try {
          setIsProcessing(true);
          for (const student of expiringStudents) {
            await addDoc(collection(db, 'notifications'), {
              user_uid: student.id || student.uid,
              title: 'Membership Expiry Reminder',
              message: `Your membership at ${library?.name} is expiring soon (within ${expiryDaysFilter} days). Please renew it to continue using our services.`,
              type: 'reminder',
              created_at: serverTimestamp(),
              read: false,
              libraryId: library?.id
            });
          }
          toast.success(`Reminders sent to ${expiringStudents.length} students`);
        } catch (e) {
          toast.error('Failed to send reminders');
        } finally {
          setIsProcessing(false);
          setConfirmationModal(prev => ({ ...prev, isOpen: false, isLoading: false }));
        }
      }
    });
  };

  const handleSendReminder = async (student: Student) => {
    const studentId = student.id || student.uid || '';
    if (!studentId) return;
    setRemindingStudentId(studentId);
    try {
      await addDoc(collection(db, 'notifications'), {
        user_uid: studentId,
        title: 'Membership Expiry Reminder',
        message: `Your membership at ${library?.name} is expiring soon. Please renew it to continue using the services.`,
        type: 'reminder',
        created_at: serverTimestamp(),
        read: false,
        libraryId: library?.id
      });
      toast.success(`Reminder sent to ${student.name}`);
    } catch (e) {
      toast.error('Failed to send reminder');
    } finally {
      setRemindingStudentId(null);
    }
  };

  const handleGenerateMonthlyBills = async () => {
    if (!library) return;
    setIsProcessing(true);
    try {
      const currentMonthLabel = format(new Date(), 'MMMM yyyy');
      let createdCount = 0;
      let skippedCount = 0;

      for (const student of students) {
        if (student.status !== 'active') {
          skippedCount++;
          continue;
        }

        // Check if bill already exists (any status) for this month OR is pending/rejected
        const hasBill = bills.some(b => 
          (b.studentUid === student.id || b.studentUid === student.uid) && 
          (b.billingMonth === currentMonthLabel || 
           (b.createdAt && toJSDate(b.createdAt) && isSameMonth(toJSDate(b.createdAt)!, new Date())) ||
           b.status === 'pending' || b.status === 'rejected')
        );

        if (!hasBill) {
          await addDoc(collection(db, 'bills'), {
            studentUid: student.id || student.uid,
            libraryId: library.id,
            amount: student.amount || 0, // Fallback to student's default amount if set
            status: 'pending',
            billingMonth: currentMonthLabel,
            createdAt: serverTimestamp()
          });

          // Notify student
          await addDoc(collection(db, 'notifications'), {
            user_uid: student.id || student.uid,
            title: 'Monthly Bill Generated',
            message: `Please pay your bill.`,
            type: 'bill',
            created_at: serverTimestamp(),
            read: false,
            libraryId: library.id
          });

          createdCount++;
        } else {
          skippedCount++;
        }
      }

      toast.success(`Generated ${createdCount} bills. Skipped ${skippedCount} existing/inactive.`);
      await logAction('GENERATE_MONTHLY_BILLS', { count: createdCount, month: currentMonthLabel });
    } catch (error) {
      toast.error('Failed to generate monthly bills');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBatchRenewAllDue = async () => {
    if (!library) return;
    
    setConfirmationModal({
      isOpen: true,
      title: 'Batch Renew Expired Students',
      description: 'Are you sure you want to generate renewal bills for all students whose membership has expired?',
      confirmText: 'Generate Bills',
      onConfirm: async () => {
        setConfirmationModal(prev => ({ ...prev, isLoading: true }));
        let createdCount = 0;
        try {
            setIsProcessing(true);
            for (const student of students) {
                const expiry = toJSDate(student.expiryDate);
                if (expiry && expiry <= new Date()) {
                    // Check if pending bill already exists
                    const existingBill = bills.find(b => 
                      (b.studentUid === student.id || b.studentUid === student.uid) && 
                      (b.status === 'pending' || b.status === 'rejected')
                    );
                    
                    if (existingBill) {
                      // Update existing instead of creating duplicate
                      await updateDoc(doc(db, 'bills', existingBill.id), {
                        amount: student.amount || 0,
                        status: 'pending',
                        transactionId: null,
                        screenshotUrl: null,
                        createdAt: serverTimestamp(),
                        isRenewal: true
                      });
                    } else {
                      await addDoc(collection(db, 'bills'), {
                          studentUid: student.id || student.uid,
                          libraryId: library.id,
                          amount: student.amount || 0,
                          status: 'pending',
                          billingMonth: format(new Date(), 'MMMM yyyy'),
                          createdAt: serverTimestamp(),
                          isRenewal: true
                      });
                    }

                    // Notify student
                    await addDoc(collection(db, 'notifications'), {
                        user_uid: student.id || student.uid,
                        title: 'Membership Expired',
                        message: 'Please pay your renewal bill.',
                        type: 'bill',
                        created_at: serverTimestamp(),
                        read: false,
                        libraryId: library.id
                    });
                    createdCount++;
                }
            }
            toast.success(`Generated/updated bills for ${createdCount} expired students.`);
        } catch (e) {
            toast.error('Failed to batch generate renewal bills');
        } finally {
            setIsProcessing(false);
            setConfirmationModal(prev => ({ ...prev, isOpen: false, isLoading: false }));
        }
      }
    });
  };

  const openRenewalForm = (student: Student) => {
    if (!library) return;
    
    const performOpen = () => {
      // Default dates
      const _expJS = student.expiryDate ? toJSDate(student.expiryDate) : null; 
      const startDate = _expJS || new Date();
      
      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + 1);
      
      setRenewalForm({
        startDate: format(startDate, 'yyyy-MM-dd'),
        endDate: format(endDate, 'yyyy-MM-dd'),
        amount: student.amount || 0,
        discount: 0,
        paymentStatus: 'pending',
        paymentMethod: 'cash'
      });
      setRenewingStudent(student);
    };

    const expiryJS = student.expiryDate ? toJSDate(student.expiryDate) : null; 
    const isExpired = student.status === "expired" || (expiryJS && expiryJS < new Date());
    
    if (!isExpired) {
        setConfirmationModal({
          isOpen: true,
          title: 'Confirm Renewal',
          description: 'This student already has an active membership. Do you want to continue with the renewal and create an advance invoice?',
          confirmText: 'Continue Renewal',
          onConfirm: () => {
            performOpen();
            setConfirmationModal(prev => ({ ...prev, isOpen: false }));
          }
        });
        return;
    }
    
    performOpen();
  };

  const submitRenewalForm = async () => {
    if (!library || !renewingStudent) return;
    setIsProcessing(true);
    
    try {
      const payableAmount = Math.max(0, renewalForm.amount - renewalForm.discount);
      const startDate = new Date(renewalForm.startDate);
      const endDate = new Date(renewalForm.endDate);

      const expiryJS = renewingStudent.expiryDate ? toJSDate(renewingStudent.expiryDate) : null;
      if (expiryJS && expiryJS > new Date() && startDate < expiryJS) {
        toast.error('Renewal start date must be after or on the current expiry date (' + format(expiryJS, 'MMM dd, yyyy') + ')');
        setIsProcessing(false);
        return;
      }
      if (endDate <= startDate) {
        toast.error('End date must be after the start date.');
        setIsProcessing(false);
        return;
      }
      
      const existingBill = bills.find(b => 
        (b.studentUid === renewingStudent.id || b.studentUid === renewingStudent.uid) && 
        (b.status === 'pending' || b.status === 'rejected')
      );

      const billData = {
        studentUid: renewingStudent.id || renewingStudent.uid,
        libraryId: library.id,
        amount: payableAmount,
        status: renewalForm.paymentStatus,
        billingMonth: format(startDate, 'MMMM yyyy'),
        paidAt: renewalForm.paymentStatus === 'paid' ? serverTimestamp() : null,
        isRenewal: true,
      };

      let currentBillId = '';

      if (existingBill) {
        await updateDoc(doc(db, 'bills', existingBill.id), {
          ...billData,
          transactionId: null,
          screenshotUrl: null,
          updatedAt: serverTimestamp()
        });
        currentBillId = existingBill.id;
        toast.success(`Existing pending bill updated for ${renewingStudent.name}`);
      } else {
        const billRef = await addDoc(collection(db, 'bills'), {
          ...billData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        currentBillId = billRef.id;
        toast.success(`Renewal bill generated for ${renewingStudent.name}`);
      }
      
      // Update student expiry date and status immediately if paid
      const studentUpdateData: any = {
        expiryDate: endDate,
        joiningDate: startDate // Sometimes they update joining date on renewal to align? Actually better just update expiryDate
      };
      
      if (renewalForm.paymentStatus === 'paid') {
        studentUpdateData.paymentStatus = 'paid';
        studentUpdateData.status = 'active';
        studentUpdateData.lastPayment = serverTimestamp();
        
        if (renewingStudent.seatNumber) {
          const seatOccupied = students.some(
            s => s.id !== renewingStudent.id && 
                 isStudentTrulyActive(s) && 
                 s.seatNumber === renewingStudent.seatNumber
          );
          if (seatOccupied) {
            studentUpdateData.seatNumber = null;
            toast.warning(`Seat ${renewingStudent.seatNumber} is occupied. Student is active but unassigned. Please assign a new seat.`);
          }
        }

        // Check for existing payment
        const qP = query(collection(db, 'student_payments'), where('billId', '==', currentBillId));
        const pSnap = await getDocs(qP);
        if (!pSnap.empty) {
          const pRef = doc(db, 'student_payments', pSnap.docs[0].id);
          const pSnapDoc = await getDoc(pRef);
          const oldPayment = pSnapDoc.exists() ? pSnapDoc.data() : null;
          const pUpdate = {
            amount: payableAmount,
            method: renewalForm.paymentMethod,
            status: 'paid',
            paidAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          await updateDoc(pRef, pUpdate);
          await logAudit('UPDATE_PAYMENT', { billId: currentBillId }, 'payment', pRef.id, oldPayment, pUpdate);
        } else {
          await addDoc(collection(db, 'student_payments'), {
            studentUid: renewingStudent.id || renewingStudent.uid,
            libraryId: library.id,
            amount: payableAmount,
            method: renewalForm.paymentMethod,
            status: 'paid',
            paidAt: serverTimestamp(),
            billId: currentBillId,
            createdAt: serverTimestamp()
          });
        }
      }
      
      await updateDoc(doc(db, 'students', renewingStudent.id), studentUpdateData);

      // Notify student
      await addDoc(collection(db, 'notifications'), {
        user_uid: renewingStudent.id || renewingStudent.uid,
        title: 'New Bill Generated',
        message: renewalForm.paymentStatus === 'paid' ? 'Your membership has been renewed.' : 'Please pay your renewal bill.',
        type: 'bill',
        created_at: serverTimestamp(),
        read: false,
        libraryId: library.id
      });
      
      setRenewingStudent(null);
    } catch (e) {
      console.error(e);
      toast.error('Failed to process renewal');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeactivateStudent = async () => {
    if (!studentToDeactivate) return;
    setIsDeactivating(true);
    try {
      const studentId = studentToDeactivate.id;
      const studentName = studentToDeactivate.name;
      await updateDoc(doc(db, 'students', studentId), { status: 'inactive' });
      await logAction('DISABLE_STUDENT', { studentId, name: studentName });
      setStudentToDeactivate(null);
      toast.success('Student disabled');
    } catch (error) {
      toast.error('Failed to disable student');
    } finally {
      setIsDeactivating(false);
    }
  };

  const handlePermanentlyDeleteStudent = (studentId: string, studentName: string) => {
    setStudentToDelete({ id: studentId, name: studentName });
  };

  const confirmPermanentlyDeleteStudent = async () => {
    if (!studentToDelete) return;
    const { id: studentId, name: studentName } = studentToDelete;
    setStudentToDelete(null);
    setIsDeactivating(true);
    try {
      // 1. Delete from students collection
      await deleteDoc(doc(db, 'students', studentId));
      
      // 2. Delete from users collection
      await deleteDoc(doc(db, 'users', studentId));
      
      // 3. Delete from bills
      const billsSnap = await getDocs(query(collection(db, 'bills'), where('studentUid', '==', studentId)));
      const batch = writeBatch(db);
      billsSnap.docs.forEach(d => batch.delete(d.ref));
      
      // 4. Delete from student_payments
      const paymentsSnap = await getDocs(query(collection(db, 'student_payments'), where('studentUid', '==', studentId)));
      paymentsSnap.docs.forEach(d => batch.delete(d.ref));
      
      // 5. Delete from attendance_logs
      const attendanceSnap = await getDocs(query(collection(db, 'attendance_logs'), where('studentId', '==', studentId)));
      attendanceSnap.docs.forEach(d => batch.delete(d.ref));

      await batch.commit();
      
      await logAction('DELETE_STUDENT', { studentId, name: studentName });
      toast.success('Student and all associated records permanently deleted');
    } catch (error) {
      console.error(error);
      toast.error('Failed to permanently delete student: ' + (error instanceof Error ? error.message : String(error)));
    } finally {
      setIsDeactivating(false);
    }
  };

  const confirmDeleteBill = async () => {
    if (!billToDelete) return;
    const billId = billToDelete.id;
    setBillToDelete(null);
    try {
      await deleteDoc(doc(db, 'bills', billId));
      toast.success('Bill deleted successfully!');
    } catch (e) {
      toast.error('Failed to delete bill');
    }
  };

  const confirmDeleteExpense = async () => {
    if (!expenseToDelete) return;
    const expId = expenseToDelete.id;
    setExpenseToDelete(null);
    setDeletingExpenseId(expId);
    try {
      await deleteDoc(doc(db, 'expenses', expId));
      toast.success('Expense deleted');
    } catch (e) {
      toast.error('Failed to delete expense');
    } finally {
      setDeletingExpenseId(null);
    }
  };

  const handleEnableStudent = async (student: Student) => {
    if (library?.strictMode && ['payment_due', 'overdue', 'expired'].includes(library?.subscriptionStatus || '')) {
      toast.error("Operation restricted: Subscription payment is pending in Strict Mode. Please settle your invoice in the Payments tab to resume.");
      return;
    }

    const activeCount = students.filter(s => s.status === 'active').length;
    const seatLimit = library?.subscriptionPlan?.seatLimit || library?.totalSeats || 50;
    if (activeCount >= seatLimit) {
      toast.error(`Active seat limit reached (${activeCount}/${seatLimit} seats). Please upgrade your subscription plan or deactivate an active student to activate this student.`);
      return;
    }

    try {
      let updateData: any = { status: 'active' };
      if (student.seatNumber) {
        const seatOccupied = students.some(
          s => s.id !== student.id && 
               isStudentTrulyActive(s) && 
               s.seatNumber === student.seatNumber
        );
        if (seatOccupied) {
          updateData.seatNumber = null;
          toast.warning(`Seat ${student.seatNumber} is occupied. Student is active but unassigned. Please assign a new seat.`);
        }
      }
      await updateDoc(doc(db, 'students', student.id), updateData);
      await logAction('ENABLE_STUDENT', { studentId: student.id, name: student.name });

      // Check seat utilization notice
      const newActiveCount = activeCount + 1;
      if (newActiveCount >= Math.floor(seatLimit * 0.9)) {
        try {
          if (library?.ownerUid) {
            await sendNotification({
              userUid: library.ownerUid,
              title: newActiveCount >= seatLimit ? 'Seat Limit Reached (100%)' : 'High Seat Capacity Warning (90%)',
              message: `Your active student count is now ${newActiveCount}/${seatLimit} seats (${Math.round((newActiveCount / seatLimit) * 100)}%). ${newActiveCount >= seatLimit ? 'Please upgrade your plan to activate more students.' : 'Consider upgrading your plan soon.'}`,
              type: 'seat',
              libraryId: library.id,
            });
          }
        } catch (notifErr) {
          console.error("Failed to send seat notice:", notifErr);
        }
      }

      toast.success('Student enabled');
    } catch (error) {
      toast.error('Failed to enable student');
    }
  };

  const handleDeleteStaff = async () => {
    if (!staffToDelete) return;
    setIsDeleting(true);
    try {
      const staffUid = staffToDelete.uid;
      const staffName = staffToDelete.name;
      // Library admin can only release library staff
      if (!isAdmin) {
        toast.error('Access Denied: Only Library Admins can remove staff');
        setIsDeleting(false);
        return;
      }
      
      // Update staff doc instead of deleting
      const staffRef = doc(db, 'users', staffUid);
      const staffSnap = await getDoc(staffRef);
      const oldData = staffSnap.exists() ? staffSnap.data() : null;

      const updates = {
        libraryId: deleteField(),
        accountStatus: 'released',
        approvalStatus: 'disabled',
        updatedAt: serverTimestamp()
      };

      await updateDoc(staffRef, updates);

      await logAudit(
        'RELEASE_STAFF', 
        { staffUid, name: staffName }, 
        'user', 
        staffUid, 
        oldData, 
        updates
      );
      setStaffToDelete(null);
      toast.success('Staff removed successfully');
    } catch (error) {
      toast.error('Failed to remove staff');
    } finally {
      setIsDeleting(false);
    }
  };

  const startEditingStudent = async (s: Student) => {
    setEditStudentStep(1);
    let emailVal = s.email || '';
    if (!emailVal && (s.uid || s.id)) {
      try {
        const uDoc = await getDoc(doc(db, 'users', s.uid || s.id));
        if (uDoc.exists()) {
          emailVal = uDoc.data().email || '';
        }
      } catch (e) {
        console.warn('Error fetching user email for student edit:', e);
      }
    }
    const derivedDuration = s.studyDuration || parsePlanLimitHours(s.planDuration);
    setEditingStudent({
      ...s,
      email: emailVal,
      amount: s.amount ?? 0,
      paymentMethod: ((s as any).paymentMethod as any) || 'cash',
      paymentStatus: (s as any).paymentStatus || (s.status === 'active' ? 'paid' : 'pending'),
      studyDuration: derivedDuration,
      planDuration: `${derivedDuration}h`,
      slotStartTime: s.slotStartTime || '08:00 AM',
      slotEndTime: s.slotEndTime || calculateEndTime(s.slotStartTime || '08:00 AM', derivedDuration)
    });
  };

  const handleUpdateStudent = async () => {
    if (!editingStudent) return;
    if (!validateEditStudentForm()) return;
    setIsSubmitting(true);
    try {
      // Phone Uniqueness Check
      if (editingStudent.phone && library?.id) {
        const qPhone = query(collection(db, 'students'), where('libraryId', '==', library.id), where('phone', '==', editingStudent.phone.trim()));
        const snapPhone = await getDocs(qPhone);
        if (!snapPhone.empty) {
          const conflict = snapPhone.docs[0].data();
          if (conflict.uid !== editingStudent.uid && conflict.id !== editingStudent.id && snapPhone.docs[0].id !== editingStudent.id) {
            toast.error('This mobile number is already associated with another student in this library.');
            logAudit('student_update_failed_duplicate_phone', { phone: editingStudent.phone, id: editingStudent.id });
            setIsSubmitting(false);
            return;
          }
        }
      }

      const { id, amount, paymentMethod, paymentStatus, startDate, uid, studentCustomId, joiningDate, expiryDate, ...restData } = editingStudent;
      
      const updateData: any = { ...restData };
      if (editingStudent.studyDuration) {
        updateData.planDuration = `${editingStudent.studyDuration}h`;
      }
      
      if (joiningDate) {
        updateData.joiningDate = toJSDate(joiningDate);
      }
      if (expiryDate) {
        updateData.expiryDate = toJSDate(expiryDate);
      }
      
      if (paymentStatus) {
        updateData.paymentStatus = paymentStatus;
      }
      
      if (paymentStatus === 'paid') {
        updateData.status = 'active';
        updateData.lastPayment = serverTimestamp();
      }

      if (updateData.status === 'active' && updateData.seatNumber) {
        const operatingInfo = getLibraryOperatingHours(library);
        const selectedStart = updateData.slotStartTime || operatingInfo.openTime;
        const selectedEnd = updateData.slotEndTime || calculateEndTime(selectedStart, updateData.studyDuration || 12);

        const seatOccupied = students.some(
          s => s.id !== id && 
               isStudentTrulyActive(s) && 
               s.seatNumber === updateData.seatNumber &&
               checkTimeSlotOverlap(
                 selectedStart,
                 selectedEnd,
                 s.slotStartTime || operatingInfo.openTime,
                 s.slotEndTime || calculateEndTime(s.slotStartTime || operatingInfo.openTime, getStudentActualDuration(s, operatingInfo))
               )
        );
        if (seatOccupied) {
          toast.error(`This slot has just been booked by another user or has an overlapping booking for Seat #${updateData.seatNumber} (${selectedStart} - ${selectedEnd}). Please select another available slot.`);
          setIsSubmitting(false);
          return;
        }
      }

      const studentDoc = await getDoc(doc(db, 'students', id));
      const oldData = studentDoc.exists() ? studentDoc.data() : null;

      await updateDoc(doc(db, 'students', id), updateData);
      
      // Audit logging for student update
      await logAudit(
        'UPDATE_STUDENT', 
        { studentId: id, name: editingStudent.name }, 
        'student', 
        id, 
        oldData, 
        updateData
      );

      // Sync with users collection if linked
      if (uid) {
        await updateDoc(doc(db, 'users', uid), {
          name: updateData.name || editingStudent.name,
          phone: updateData.phone || editingStudent.phone,
          email: updateData.email || editingStudent.email
        });
      }
      
      const originalStudent = students.find(s => s.id === id);
      const origPaymentStatus = originalStudent ? ((originalStudent as any).paymentStatus || (originalStudent.status === 'active' ? 'paid' : 'pending')) : 'pending';
      
      const isPaidTransition = origPaymentStatus !== 'paid' && paymentStatus === 'paid';
      const isPendingAmountChange = origPaymentStatus !== 'paid' && originalStudent && originalStudent.amount !== amount;
      const hasPendingBill = bills.some(b => b.studentUid === id && b.status === 'pending');
      
      const shouldUpdateBilling = amount && paymentStatus && (
        isPaidTransition || 
        isPendingAmountChange || 
        (origPaymentStatus !== 'paid' && !hasPendingBill)
      );

      if (shouldUpdateBilling) {
        // Find existing PENDING bill for this student in the current month
        const currentMonthLabel = format(new Date(), 'MMMM yyyy');
        const existingBill = bills.find(b => 
          b.studentUid === id && 
          b.status === 'pending' &&
          (b.billingMonth === currentMonthLabel || 
           (b.createdAt && toJSDate(b.createdAt) && isSameMonth(toJSDate(b.createdAt)!, new Date())))
        );

        if (existingBill) {
          // Update existing pending bill instead of creating new one
          await updateDoc(doc(db, 'bills', existingBill.id), {
            amount: amount,
            status: paymentStatus,
            billingMonth: currentMonthLabel,
            paidAt: paymentStatus === 'paid' ? serverTimestamp() : null
          });
          
          if (paymentStatus === 'paid') {
            const qP = query(collection(db, 'student_payments'), where('billId', '==', existingBill.id));
            const pSnap = await getDocs(qP);
            if (!pSnap.empty) {
              await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {
                amount: amount,
                method: paymentMethod || 'cash',
                status: 'paid',
                paidAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            } else {
              await addDoc(collection(db, 'student_payments'), {
                studentUid: id,
                libraryId: library?.id,
                amount: amount,
                method: paymentMethod || 'cash',
                status: 'paid',
                paidAt: serverTimestamp(),
                billId: existingBill.id,
                createdAt: serverTimestamp()
              });
            }
          }
          
          toast.info('Existing pending bill updated.');
        } else {
          // Create new bill
          const billRef = await addDoc(collection(db, 'bills'), {
            studentUid: id,
            libraryId: library?.id,
            amount: amount,
            status: paymentStatus,
            billingMonth: currentMonthLabel,
            createdAt: serverTimestamp(),
            paidAt: paymentStatus === 'paid' ? serverTimestamp() : null,
          });

          if (paymentStatus === 'paid') {
            const qP = query(collection(db, 'student_payments'), where('billId', '==', billRef.id));
            const pSnap = await getDocs(qP);
            if (!pSnap.empty) {
              await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {
                amount: amount,
                method: paymentMethod || 'cash',
                status: 'paid',
                paidAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            } else {
              await addDoc(collection(db, 'student_payments'), {
                studentUid: id,
                libraryId: library?.id,
                amount: amount,
                method: paymentMethod || 'cash',
                status: 'paid',
                paidAt: serverTimestamp(),
                billId: billRef.id,
                createdAt: serverTimestamp()
              });
            }
          }
        }
      }

      await logAction('UPDATE_STUDENT', { studentId: id, name: editingStudent.name });
      setEditingStudent(null);
      setFormErrors({});
      toast.success('Student updated successfully');
    } catch (error) {
      console.error('Failed to update student:', error);
      toast.error('Failed to update student: ' + getFriendlyErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddInquiry = async () => {
    if (!library) return;
    const errors: Record<string, string> = {};
    if (!newInquiry.name.trim()) errors.inqName = 'Name is required';
    if (!newInquiry.phone.trim()) errors.inqPhone = 'Phone is required';
    else if (!validatePhone(newInquiry.phone)) errors.inqPhone = 'Invalid phone number';
    
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const inquiryRef = await addDoc(collection(db, 'inquiries'), {
        ...newInquiry,
        libraryId: library.id,
        createdAt: serverTimestamp(),
        status: 'pending',
        followUpDate: newInquiry.followUpDate ? newInquiry.followUpDate : null,
        history: [{
          date: new Date(),
          comment: 'Inquiry created',
          type: 'create'
        }]
      });

      // Send notification to assigned admin/staff
      await addDoc(collection(db, 'notifications'), {
        user_uid: user.uid,
        title: 'New Inquiry Received',
        message: `${newInquiry.name} was added as a new inquiry.`,
        type: 'inquiry',
        targetId: inquiryRef.id,
        read: false,
        created_at: serverTimestamp(),
        libraryId: library.id
      });

      setIsAddingInquiry(false);
      setNewInquiry({ name: '', phone: '', source: 'walk-in' });
      setFormErrors({});
      toast.success('Inquiry added successfully');
    } catch (error) {
      toast.error('Failed to add inquiry');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateInquiry = async (id: string, updates: Partial<Inquiry>) => {
    setUpdatingInquiryId(id);
    try {
      const inquiryRef = doc(db, 'inquiries', id);
      const inquirySnap = await getDoc(inquiryRef);
      const oldData = inquirySnap.exists() ? inquirySnap.data() : null;

      await updateDoc(inquiryRef, updates);

      await logAudit(
        'UPDATE_INQUIRY', 
        { inquiryId: id }, 
        'inquiry', 
        id, 
        oldData, 
        updates
      );

      toast.success('Inquiry updated');
    } catch (error) {
      toast.error('Failed to update inquiry');
    } finally {
      setUpdatingInquiryId(null);
    }
  };

  const handleProcessInquiryAction = async () => {
    if (!inquiryActionModal.inquiry) return;
    
    // Validate based on type/choice
    if (inquiryActionModal.type === 'follow_up') {
      if (!followUpChoice) {
        toast.error('Please select an outcome');
        return;
      }
      if (!actionComment.trim()) {
        toast.error('Notes/Comment is mandatory');
        return;
      }
      if (followUpChoice === 'reschedule' && !actionFollowUpDate) {
        toast.error('Next follow-up date is required');
        return;
      }
    } else if (inquiryActionModal.type !== 'view_history' && !actionComment.trim()) {
      toast.error('Comment is mandatory');
      return;
    }

    const inq = inquiryActionModal.inquiry;
    const isHistoryView = inquiryActionModal.type === 'view_history';
    
    setIsSubmitting(true);
    try {
      if (!isHistoryView) {
        const historyItem = {
          date: new Date(),
          comment: actionComment,
          type: inquiryActionModal.type as any
        };

        if (inquiryActionModal.type === 'follow_up') {
          if (followUpChoice === 'joined') {
            // Option A: Student Joined -> Redirect to onboarding
            await updateDoc(doc(db, 'inquiries', inq.id), {
              history: [...(inq.history || []), { ...historyItem, type: 'convert' }]
            });
            
            handleTabChange('students_group');
            setStudentSubTab('people');
            setIsAddingStudent(true);
            setConvertingInquiryId(inq.id);
            setNewStudent({
              ...newStudent,
              name: inq.name,
              phone: inq.phone,
              email: inq.email || ''
            });
            toast.info('Complete the student registration to finish conversion');
          } else if (followUpChoice === 'reschedule') {
            // Option B: Schedule Next Follow-up
            await updateDoc(doc(db, 'inquiries', inq.id), {
              history: [...(inq.history || []), { ...historyItem, type: 'follow_up' }],
              followUpDate: new Date(actionFollowUpDate),
              status: 'pending' // Remains pending
            });
            toast.success('Next follow-up scheduled');
          } else if (followUpChoice === 'not_interested') {
            // Option C: Not Interested
            await updateDoc(doc(db, 'inquiries', inq.id), {
              history: [...(inq.history || []), { ...historyItem, type: 'reject' }],
              status: 'closed',
              closingReason: actionComment
            });
            toast.success('Inquiry closed');
          }
        } else if (inquiryActionModal.type === 'reject') {
          await updateDoc(doc(db, 'inquiries', inq.id), {
            history: [...(inq.history || []), historyItem],
            status: 'rejected'
          });
          toast.success('Inquiry rejected');
        } else if (inquiryActionModal.type === 'convert') {
          // Direct convert from list (old logic, keeping for compat if triggered)
          await updateDoc(doc(db, 'inquiries', inq.id), {
            history: [...(inq.history || []), historyItem]
          });
          
          handleTabChange('students_group');
          setStudentSubTab('people');
          setIsAddingStudent(true);
          setConvertingInquiryId(inq.id);
          setNewStudent({
            ...newStudent,
            name: inq.name,
            phone: inq.phone,
            email: inq.email || ''
          });
          toast.info('Complete the student registration to finish conversion');
        }
      }
      
      setInquiryActionModal({ ...inquiryActionModal, open: false });
      setActionComment('');
      setFollowUpChoice(null);
    } catch (err) {
      toast.error('Failed to process action');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConvertInquiry = (inquiry: Inquiry) => {
    setInquiryActionModal({
      open: true,
      type: 'convert',
      inquiry: inquiry
    });
  };

  const processAttendanceRecord = async (val: string) => {
    if (isProcessingRef.current) return; 
    isProcessingRef.current = true;
    setIsProcessing(true);
    
    try {
      const student = students.find(s => s.id === val || s.studentCustomId === val || s.phone === val);
      if (!student) {
        toast.error('Student not found.');
        return;
      }

      // Validate subscription status before processing the scan
      if (!isStudentTrulyActive(student)) {
        await stopScanner();
        setExpiredStudentModal({
          open: true,
          studentName: student.name
        });
        toast.error("Your subscription has expired. Please renew your subscription to continue.");
        return;
      }

      const now = Date.now();
      const lastTime = lastProcessedTime[student.id] || 0;
      if (now - lastTime < 10000) {
        toast.info(`Duplicate scan ignored for ${student.name}`);
        return;
      }
      setLastProcessedTime(prev => ({ ...prev, [student.id]: now }));

      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const studentActiveSessions = attendance.filter(a => a.studentId === student.id && a.logoutTime === null && a.dateString === todayStr);
      
      if (studentActiveSessions.length > 0) {
        const activeRecord = studentActiveSessions.sort((a, b) => {
          const bTime = toJSDate(b.loginTime)?.getTime() || 0;
          const aTime = toJSDate(a.loginTime)?.getTime() || 0;
          return bTime - aTime;
        })[0];
        
        const logoutTime = new Date();
        const loginTime = toJSDate(activeRecord.loginTime);
        if (!loginTime) {
          toast.error("Failed to calculate session time.");
          return;
        }
        const duration = differenceInMinutes(logoutTime, loginTime);

        const attendanceRef = doc(db, 'attendance_logs', activeRecord.id);
        const attendanceSnap = await getDoc(attendanceRef);
        const oldAttendance = attendanceSnap.exists() ? attendanceSnap.data() : null;
        
        const attendanceUpdates = {
          logoutTime: logoutTime,
          status: 'completed',
          durationMinutes: duration
        };

        await updateDoc(attendanceRef, attendanceUpdates);
        
        await logAudit(
          'STUDENT_LOGOUT', 
          { studentId: student.id, name: student.name }, 
          'attendance', 
          activeRecord.id, 
          oldAttendance, 
          attendanceUpdates
        );

        const planLimitHours = parsePlanLimitHours(student.planDuration);
        if (planLimitHours > 0) {
          const totalMinsToday = attendance
            .filter(a => a.studentId === student.id && a.dateString === activeRecord.dateString)
            .reduce((sum, log) => {
              let mins = log.durationMinutes || 0;
              const loginT = log.loginTime ? toJSDate(log.loginTime) : null;
              if (log.logoutTime) {
                const logoutT = toJSDate(log.logoutTime);
                if (loginT && logoutT) {
                  const calc = Math.round((logoutT.getTime() - loginT.getTime()) / 60000);
                  if (calc > 0) mins = Math.max(mins, calc);
                }
              }
              return sum + mins;
            }, 0) + duration;
          
          if (totalMinsToday > planLimitHours * 60) {
            const extraMins = totalMinsToday - (planLimitHours * 60);
            await addDoc(collection(db, 'notifications'), {
              user_uid: user.uid,
              title: 'Overtime Alert',
              message: `${student.name} exceeded their ${planLimitHours}h plan by ${extraMins} mins today.`,
              type: 'system',
              read: false,
              created_at: serverTimestamp(),
              libraryId: library?.id
            });
            toast.warning(`${student.name} has exceeded their plan limit!`);
          }
        }

        toast.success(`Check-out successful for ${student.name}. (${duration} mins)`);
      } else {
        await addDoc(collection(db, 'attendance_logs'), {
          studentId: student.id,
          libraryId: library?.id,
          loginTime: serverTimestamp(),
          logoutTime: null,
          dateString: format(new Date(), 'yyyy-MM-dd'),
          status: 'active'
        });
        toast.success(`Check-in successful for ${student.name}`);
      }
      
      await stopScanner();
      
    } catch (e) {
      console.error('Attendance processing error:', e);
      toast.error('Failed to process attendance');
    } finally {
      setIsProcessing(false);
      isProcessingRef.current = false;
    }
  };

  const startScanner = async () => {
    setScanning(true);
    setCameraActive(true);
    setShowManualEntry(false);
    
    // Clear existing scanner instance if present
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop();
        }
        html5QrCodeRef.current.clear();
      } catch (e) {}
      html5QrCodeRef.current = null;
    }

    // Auto-start camera after DOM element #reader is mounted
    setTimeout(async () => {
      try {
        const readerElem = document.getElementById("reader");
        if (!readerElem) {
          console.error("Reader element #reader not found in DOM");
          setCameraActive(false);
          return;
        }

        const scanner = new Html5Qrcode("reader");
        html5QrCodeRef.current = scanner;
        
        await scanner.start(
          { facingMode: facingMode },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 }
          },
          async (decodedText) => {
            await processAttendanceRecord(decodedText.trim());
          },
          () => {} // Silent scan failures
        );
        
        // Check torch support
        try {
          const track = (scanner as any).getRunningTrack();
          if (track) {
            const capabilities = (track.getCapabilities ? track.getCapabilities() : {}) as any;
            setHasTorch(!!capabilities.torch);
          }
        } catch (e) {
          setHasTorch(false);
        }
      } catch (err: any) {
        console.error("Scanner failed to start", err);
        setCameraActive(false);
        const msg = String(err?.message || err || '');
        if (msg.includes('NotAllowedError') || msg.toLowerCase().includes('permission')) {
          toast.error("Camera access denied. Please allow camera permissions in browser settings.");
        } else {
          toast.error("Could not start camera. Please verify device camera and permissions.");
        }
      }
    }, 300);
  };

  const stopScanner = async () => {
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop();
        }
        html5QrCodeRef.current.clear();
      } catch (err) {
        console.error("Failed to stop scanner", err);
      }
      html5QrCodeRef.current = null;
    }
    setScanning(false);
    setCameraActive(false);
    setTorchActive(false);
    setHasTorch(false);
  };

  const toggleTorch = async () => {
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning && hasTorch) {
      try {
        const newState = !torchActive;
        await html5QrCodeRef.current.applyVideoConstraints({
          //@ts-ignore
          advanced: [{ torch: newState }]
        });
        setTorchActive(newState);
      } catch (err) {
        console.error("Failed to toggle torch", err);
        toast.error("Flashlight control not supported on this device/camera.");
      }
    }
  };

  const switchCamera = async () => {
    const newFacingMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(newFacingMode);
    
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop();
        }
        html5QrCodeRef.current.clear();
      } catch (err) {
        console.error("Failed to stop camera before switch", err);
      }
      html5QrCodeRef.current = null;

      try {
        const readerElem = document.getElementById("reader");
        if (!readerElem) return;
        const scanner = new Html5Qrcode("reader");
        html5QrCodeRef.current = scanner;

        await scanner.start(
          { facingMode: newFacingMode },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 }
          },
          async (decodedText) => {
            await processAttendanceRecord(decodedText.trim());
          },
          () => {}
        );
        
        try {
          const track = (scanner as any).getRunningTrack();
          if (track) {
            const capabilities = (track.getCapabilities ? track.getCapabilities() : {}) as any;
            setHasTorch(!!capabilities.torch);
          }
        } catch (e) {
          setHasTorch(false);
        }
      } catch (err) {
        console.error("Failed to switch camera", err);
        toast.error("Failed to switch camera mode.");
      }
    }
  };

  const toggleCamera = async () => {
    if (cameraActive) {
      if (html5QrCodeRef.current) {
        try {
          if (html5QrCodeRef.current.isScanning) {
            await html5QrCodeRef.current.stop();
          }
          html5QrCodeRef.current.clear();
        } catch (e) {}
        html5QrCodeRef.current = null;
      }
      setCameraActive(false);
      setTorchActive(false);
    } else {
      setCameraActive(true);
      setTimeout(async () => {
        if (document.getElementById("reader")) {
          try {
            if (html5QrCodeRef.current) {
              try {
                if (html5QrCodeRef.current.isScanning) await html5QrCodeRef.current.stop();
                html5QrCodeRef.current.clear();
              } catch (e) {}
              html5QrCodeRef.current = null;
            }
            const scanner = new Html5Qrcode("reader");
            html5QrCodeRef.current = scanner;
            await scanner.start(
              { facingMode: facingMode },
              { fps: 10, qrbox: { width: 250, height: 250 } },
              async (decodedText) => { await processAttendanceRecord(decodedText.trim()); },
              () => {}
            );
          } catch (err) {
            console.error("Failed to restart camera", err);
            setCameraActive(false);
            toast.error("Failed to start camera.");
          }
        }
      }, 200);
    }
  };

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && scanning) {
        stopScanner();
      }
    };
    
    if (scanning) {
      window.addEventListener('keydown', handleEscape);
    }
    
    return () => {
      window.removeEventListener('keydown', handleEscape);
      if (html5QrCodeRef.current) {
        try {
          if (html5QrCodeRef.current.isScanning) {
            html5QrCodeRef.current.stop().catch(() => {});
          }
          html5QrCodeRef.current.clear();
        } catch (e) {}
        html5QrCodeRef.current = null;
      }
    };
  }, [scanning]);

  const closePaymentDialog = () => {
    setPayingInvoice(null);
    setInvoiceTxId('');
    setInvoiceScreenshot(null);
    setScreenshotName('');
    setScreenshotError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePlatformRazorpayPayment = async () => {
    if (!payingInvoice || !platformConfig?.razorpayKeyId) return;
    try {
      const order = await createRazorpayOrder(payingInvoice.finalAmount, "INR", payingInvoice.id, undefined, undefined);
      const options = {
        key: platformConfig.razorpayKeyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: platformConfig.name || "LibStack Platform",
        description: `Platform Invoice - ${payingInvoice.billingMonth}`,
        order_id: order.id,
        handler: async function (response: any) {
          setIsPaymentSimulating(true);
          try {
            await verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              invoiceId: payingInvoice.id
            });
            toast.success('Payment verified and invoice marked as paid!');
            closePaymentDialog();
          } catch (err: any) {
            console.error(err);
            toast.error(err.message || 'Payment verification failed');
          } finally {
            setIsPaymentSimulating(false);
          }
        }
      };
      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Failed to initialize Razorpay payment');
    }
  };

  const handleSimulatePlatformPayment = async () => {
    if (!payingInvoice) return;
    if (screenshotError) {
      toast.error('Please fix file validation errors before submitting.');
      return;
    }
    if (!invoiceTxId.trim() && !invoiceScreenshot) {
      toast.error('Please upload a payment screenshot OR enter a Transaction ID / UTR Number.');
      return;
    }
    
    setIsPaymentSimulating(true);
    
    // Simulate payment delay
    setTimeout(async () => {
      try {
        await updateDoc(doc(db, 'invoices', payingInvoice.id), {
          status: 'verifying',
          transactionId: invoiceTxId,
          screenshotUrl: invoiceScreenshot || null
        });

        // Notify all Super Admins
        try {
          const superAdminsQ = query(collection(db, 'users'), where('role', '==', 'super-admin'));
          const superAdminsSnap = await getDocs(superAdminsQ);
          const notifPromises = superAdminsSnap.docs.map(adminDoc => 
            addDoc(collection(db, 'notifications'), {
              user_uid: adminDoc.id,
              title: 'Platform Fee Payment Received',
              message: `Payment for the generated platform fee has been submitted by "${library?.name}". Please review and verify the payment.`,
              type: 'platform_billing',
              targetId: payingInvoice.id,
              read: false,
              created_at: serverTimestamp(),
              createdAt: serverTimestamp(),
              libraryId: library?.id
            })
          );
          await Promise.all(notifPromises);
        } catch (notifErr) {
          console.warn("Could not notify super admins:", notifErr);
        }

        toast.success(`Payment details submitted for verification!`);
        closePaymentDialog();
      } catch (error: any) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `invoices/${payingInvoice!.id}`);
        } catch (wrappedError: any) {
          const errorInfo = JSON.parse(wrappedError.message);
          toast.error(`Submission failed: ${errorInfo.error}`);
        }
      } finally {
        setIsPaymentSimulating(false);
      }
    }, 1500);
  };

  const overtimeStudents = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    return activeStudentsList.map(student => {
      const planLimitHours = parsePlanLimitHours(student.planDuration);
      if (planLimitHours <= 0) return null;
      
      const logsToday = attendance.filter(a => a.studentId === student.id && a.dateString === todayStr);
      const totalMinsToday = logsToday.reduce((sum, log) => {
        let mins = log.durationMinutes || 0;
        const loginTime = log.loginTime ? toJSDate(log.loginTime) : null;
        if (log.logoutTime) {
          const logoutTime = toJSDate(log.logoutTime);
          if (loginTime && logoutTime) {
            const calc = Math.round((logoutTime.getTime() - loginTime.getTime()) / 60000);
            if (calc > 0) mins = Math.max(mins, calc);
          }
        } else if (loginTime) {
          mins = Math.max(0, differenceInMinutes(new Date(), loginTime));
        }
        return sum + mins;
      }, 0);

      const allowedMins = planLimitHours * 60;
      if (totalMinsToday > allowedMins) {
        return {
          ...student,
          planDuration: `${planLimitHours}h`,
          allowedMins,
          actualDuration: totalMinsToday,
          exceededMins: totalMinsToday - allowedMins
        };
      }
      return null;
    }).filter(Boolean) as any[];
  }, [activeStudentsList, attendance]);

  if (isLibraryLoading) {
    return <SkeletonDashboard />;
  }

  if (!library) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-4">
        <div className="p-4 bg-slate-100 rounded-2xl mb-4 text-slate-400">
          <Building2 className="h-12 w-12" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">No Library Found</h2>
        <p className="text-slate-500 text-sm max-w-sm mt-1">You haven't been assigned to a library yet.</p>
      </div>
    );
  }

  // 🔓 3. BLOCK WITH PAYMENT ACCESS
  if ((!library.isActive || library.subscriptionStatus === 'suspended') && library.billingMode !== 'free') {
    const pendingInvoices = myInvoices.filter(i => i.status === 'pending');
    return (
      <div className="flex flex-col items-center justify-center py-10 px-4">
        <Card className="w-full max-w-2xl border-none shadow-2xl bg-card border border-border relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-primary" />
          <CardHeader className="text-center pb-4 pt-8">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-muted text-primary shadow-inner">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <CardTitle className="text-2xl font-bold text-red-900">Account Suspended</CardTitle>
            <CardDescription className="text-red-700/80 text-sm max-w-md mx-auto">
              Dashboard features, student management, and QR usage have been restricted. Please clear your platform dues to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {pendingInvoices.length > 0 ? (
              <div className="space-y-4">
                <h3 className="font-bold text-red-900 px-1 text-sm uppercase tracking-wider">Pending Dues</h3>
                {pendingInvoices.map(inv => (
                  <div key={inv.id} className="bg-white p-5 rounded-1xl border border-red-100 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <p className="font-bold text-slate-900">{inv.billingMonth}</p>
                      <p className="text-xs text-slate-500 mt-1">Platform fee for {Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')} active seats</p>
                      <p className="text-xs text-slate-400 mt-0.5">Generated: {inv.createdAt?.toDate?.()?.toLocaleDateString()}</p>
                    </div>
                    <div className="flex flex-col sm:items-end gap-3 w-full sm:w-auto">
                      <div className="text-2xl font-extrabold text-red-600">₹{inv.finalAmount}</div>
                      <Button 
                        onClick={() => setPayingInvoice(inv)}
                        className="w-full sm:w-auto rounded-xl bg-red-600 hover:bg-red-700 font-bold shadow-md shadow-red-600/20"
                      >
                        Pay Dues via UPI
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <p className="text-slate-600 font-medium">No pending invoices found, but account is disabled.</p>
                <p className="text-xs text-slate-500 mt-2">Please contact super admin for reactivation.</p>
              </div>
            )}
            
            <div className="pt-6 mt-6 border-t border-red-200/50 flex justify-center">
              <Button onClick={async () => {
                try {
                  await signOut(auth);
                } catch (err) {
                  console.error("Logout error:", err);
                }
              }} variant="ghost" className="text-slate-600 hover:bg-red-100/50 font-bold rounded-xl h-10">
                <LogOut className="w-4 h-4 mr-2" /> Log out of suspended account
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeStudents = students.filter(s => s.status === 'active');
  const expiredStudents = students.filter(s => s.status === 'expired');
  const occupiedSeats = students.filter(s => isStudentTrulyActive(s)).length;

  if (!library) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const baseBill = occupiedSeats * 10;
  let estimatedDiscount = 0;
  if (library.discountType === 'flat') {
    estimatedDiscount = library.discountValue || 0;
  } else if (library.discountType === 'percent') {
    estimatedDiscount = (baseBill * (library.discountValue || 0)) / 100;
  }
  const upcomingBillEstimate = Math.max(0, baseBill - estimatedDiscount);

  return (
    <div className="space-y-6">
      {myInvoices.filter(i => i.status === 'pending').length > 0 && (
        <div className="bg-orange-50 border-x-0 border-t-0 border-b-2 border-orange-200 p-4 -mx-4 sm:-mx-8 lg:-mx-8 mb-6 sm:mb-8 mt-[-24px]">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-orange-800">
              <div className="bg-orange-100 p-2 rounded-full">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold">You have pending platform bills</p>
                <p className="text-sm opacity-80">Please clear your dues to avoid service interruption.</p>
              </div>
            </div>
            <Button 
              onClick={() => handleTabChange('payments')} 
              variant="outline" 
              className="rounded-xl border-orange-300 text-orange-700 bg-white hover:bg-orange-100 hover:text-orange-900 font-bold whitespace-nowrap"
            >
              View Invoice & Pay
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 mb-0.5">{library?.name}</h1>
          <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">{library.address}</p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <Button 
            variant="outline" 
            className="h-8 sm:h-11 flex-1 sm:flex-initial gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl border-slate-200 px-2.5 sm:px-5 text-xs sm:text-sm font-medium sm:font-bold shadow-2xs sm:shadow-sm bg-white hover:bg-slate-50 transition-all active:scale-95" 
            onClick={startScanner}
          >
            <QrCode className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 shrink-0" /> Scan Attendance
          </Button>
          <Dialog open={isAddingStudent} onOpenChange={(open) => {
            setIsAddingStudent(open);
            if (open) {
              setAddStudentStep(1);
              let nextSeat = 0;
              for (let i = 1; i <= library.totalSeats; i++) {
                const isOccupied = students.some(s => s.seatNumber === i && isStudentTrulyActive(s));
                if (!isOccupied) {
                  nextSeat = i;
                  break;
                }
              }
              setNewStudent(prev => ({
                ...prev,
                seatNumber: nextSeat,
                paymentMethod: '',
                paymentStatus: 'pending'
              }));
              setFormErrors({});
            }
          }}>
            <DialogTrigger render={
              <Button className="h-8 sm:h-11 flex-1 sm:flex-initial gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl bg-primary px-3 sm:px-6 text-xs sm:text-sm font-medium sm:font-bold shadow-md sm:shadow-xl">
                <UserPlus className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 shrink-0" /> New Student
              </Button>
            } />
            <DialogContent className="rounded-3xl max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6">
              <DialogHeader className="pb-3 border-b border-slate-100">
                <div className="flex items-center justify-between">
                  <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900">Register New Member</DialogTitle>
                  <span className="text-xs font-black text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                    Step {addStudentStep} of 3
                  </span>
                </div>
                <DialogDescription className="text-xs text-slate-500">
                  {addStudentStep === 1 && "Step 1: Enter personal information for account registration."}
                  {addStudentStep === 2 && "Step 2: Choose plan duration, dates, and assign a library seat."}
                  {addStudentStep === 3 && "Step 3: Review pricing, discounts, and payment method."}
                </DialogDescription>

                {/* Multi-step progress indicator */}
                <div className="mt-3 space-y-2">
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-primary h-full transition-all duration-300 rounded-full" 
                      style={{ width: `${(addStudentStep / 3) * 100}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {[
                      { step: 1, label: '1. Personal' },
                      { step: 2, label: '2. Plan & Seat' },
                      { step: 3, label: '3. Fee & Payment' }
                    ].map(s => {
                      const isActive = addStudentStep === s.step;
                      const isDone = addStudentStep > s.step;
                      return (
                        <button
                          key={s.step}
                          type="button"
                          onClick={() => {
                            if (isDone) setAddStudentStep(s.step);
                            else if (s.step === 2 && addStudentStep === 1) {
                              if (validateAddStudentStep(1)) setAddStudentStep(2);
                            } else if (s.step === 3 && addStudentStep === 2) {
                              if (validateAddStudentStep(2)) setAddStudentStep(3);
                            }
                          }}
                          className={cn(
                            "py-1.5 px-2 rounded-xl text-[11px] font-bold text-center transition-all border flex items-center justify-center gap-1 cursor-pointer",
                            isActive && "bg-primary text-white border-primary shadow-sm",
                            isDone && "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
                            !isActive && !isDone && "bg-slate-50 text-slate-400 border-slate-200"
                          )}
                        >
                          {isDone ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : null}
                          <span className="truncate">{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </DialogHeader>

              <div className="py-4">
                {/* Step 1: Member Info */}
                {addStudentStep === 1 && (
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Personal Details</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <FormInput 
                        id="sname" 
                        label="Full Name"
                        required
                        placeholder="e.g. Rahul"
                        error={formErrors.name}
                        containerClassName="sm:col-span-2"
                        value={newStudent.name} 
                        onChange={e => {
                          setNewStudent({...newStudent, name: e.target.value});
                          if (formErrors.name) setFormErrors(prev => ({...prev, name: ''}));
                        }} 
                      />

                      <FormInput 
                        id="sphone" 
                        label="Phone Number"
                        required
                        placeholder="e.g. 9876543210"
                        error={formErrors.phone}
                        value={newStudent.phone} 
                        onChange={e => {
                          setNewStudent({...newStudent, phone: normalizePhone(e.target.value)});
                          if (formErrors.phone) setFormErrors(prev => ({...prev, phone: ''}));
                        }} 
                      />

                      <FormInput 
                        id="semail" 
                        label="Email Address"
                        required
                        type="email" 
                        placeholder="student@example.com"
                        error={formErrors.email}
                        value={newStudent.email} 
                        onChange={e => {
                          setNewStudent({...newStudent, email: e.target.value});
                          if (formErrors.email) setFormErrors(prev => ({...prev, email: ''}));
                        }} 
                      />
                    </div>
                  </div>
                )}

                {/* Step 2: Membership & Seat */}
                {addStudentStep === 2 && (
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Plan & Seat Allocation</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                      <div className="sm:col-span-3">
                        <FormField label="Study Duration" required error={formErrors.studyDuration}>
                          <Select 
                            value={String(newStudent.studyDuration || '')} 
                            onValueChange={(v: any) => {
                              const durationVal = parseInt(v, 10);
                              setNewStudent(prev => ({
                                ...prev,
                                studyDuration: durationVal,
                                seatNumber: 0,
                                slotEndTime: prev.slotStartTime ? calculateEndTime(prev.slotStartTime || '', durationVal) : ''
                              }));
                              if (formErrors.studyDuration) setFormErrors(prev => ({...prev, studyDuration: ''}));
                            }}
                          >
                            <SelectTrigger className="w-full rounded-xl h-11 border-slate-200">
                              <SelectValue placeholder="Select duration" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              {getAvailablePlanDurations(getLibraryOperatingHours(library)).map(plan => (
                                <SelectItem key={plan.hours} value={String(plan.hours)}>
                                  {plan.hours === getLibraryOperatingHours(library).totalHours
                                    ? `Full Day (${plan.hours} Hours)`
                                    : `${plan.hours} Hours`}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormField>
                      </div>

                      <div className="sm:col-span-3">
                        <FormField label="Time Slot" required error={formErrors.slotStartTime}>
                          <Select 
                            value={newStudent.slotStartTime || ''} 
                            onValueChange={(v: any) => {
                              setNewStudent(prev => ({
                                ...prev,
                                slotStartTime: v,
                                slotEndTime: prev.studyDuration ? calculateEndTime(v, prev.studyDuration) : ''
                              }));
                              if (formErrors.slotStartTime) setFormErrors(prev => ({...prev, slotStartTime: ''}));
                            }}
                          >
                            <SelectTrigger className="rounded-xl h-11 border-slate-200">
                              <SelectValue placeholder="Select start time" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl max-h-60">
                              {getValidStartTimeOptions(newStudent.studyDuration, getLibraryOperatingHours(library)).map(time => (
                                <SelectItem key={time} value={time}>{time}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormField>
                      </div>

                      <div className="sm:col-span-6">
                        <FormField label="Assign Seat" required error={formErrors.seatNumber}>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={!newStudent.studyDuration || !newStudent.slotStartTime}
                            onClick={() => setIsSeatPickerOpen(true)}
                            className={cn(
                              "w-full h-11 rounded-xl font-bold text-xs justify-between bg-slate-50 border-slate-200 hover:bg-slate-100 transition-colors",
                              (!newStudent.studyDuration || !newStudent.slotStartTime) && "opacity-50 cursor-not-allowed",
                              formErrors.seatNumber && "border-red-500 text-red-500"
                            )}
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <Armchair className="w-4 h-4 shrink-0 text-emerald-600" />
                              {newStudent.seatNumber > 0 ? (
                                `Selected: Seat #${seatOverrides[newStudent.seatNumber]?.customLabel || newStudent.seatNumber}`
                              ) : (
                                "Select Seat..."
                              )}
                            </span>
                            <Grid className="w-4 h-4 shrink-0 opacity-60" />
                          </Button>
                        </FormField>
                      </div>

                      <div className="sm:col-span-6">
                        <FormInput 
                          id="sstart" 
                          label="Joining Date"
                          required
                          type="date" 
                          min={new Date().toISOString().split('T')[0]}
                          error={formErrors.startDate}
                          value={newStudent.startDate} 
                          onChange={e => {
                            setNewStudent({...newStudent, startDate: e.target.value});
                            if (formErrors.startDate) setFormErrors(prev => ({...prev, startDate: ''}));
                          }} 
                        />
                      </div>

                      <div className="sm:col-span-6">
                        <FormInput 
                          id="send" 
                          label="Expiry Date"
                          required
                          type="date" 
                          min={new Date().toISOString().split('T')[0]}
                          error={formErrors.endDate}
                          value={newStudent.endDate} 
                          onChange={e => {
                            setNewStudent({...newStudent, endDate: e.target.value});
                            if (formErrors.endDate) setFormErrors(prev => ({...prev, endDate: ''}));
                          }} 
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 3: Fees & Payment */}
                {addStudentStep === 3 && (
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Fee & Payment Details</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="sbase-amount" className="text-[10px] font-black uppercase tracking-wider text-slate-400">Base Amount (₹) <span className="text-red-500">*</span></Label>
                        <Input 
                          id="sbase-amount" 
                          type="number" 
                          className={cn(
                            "rounded-xl h-11 border-slate-200 focus:border-primary font-bold",
                            formErrors.baseAmount && "border-red-500 ring-1 ring-red-500 bg-red-50/20"
                          )} 
                          value={newStudent.baseAmount !== '' && newStudent.baseAmount !== undefined ? newStudent.baseAmount.toString() : ''} 
                          onFocus={e => e.target.select()}
                          onChange={e => {
                            const val = e.target.value;
                            const base = val === '' ? '' : Number(val);
                            const baseNum = base === '' ? 0 : base;
                            const disc = newStudent.discountType === 'percent' ? (baseNum * Number(newStudent.discountValue || 0)) / 100 : Number(newStudent.discountValue || 0);
                            setNewStudent({...newStudent, baseAmount: base, amount: Math.max(0, baseNum - disc)});
                            if (formErrors.baseAmount) setFormErrors(prev => ({...prev, baseAmount: ''}));
                            if (formErrors.amount) setFormErrors(prev => ({...prev, amount: ''}));
                          }} 
                        />
                        {formErrors.baseAmount && <p className="text-[10px] font-bold text-red-500 mt-1">{formErrors.baseAmount}</p>}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <Label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Discount</Label>
                        <div className="flex gap-1.5">
                          <Select 
                            value={newStudent.discountType} 
                            onValueChange={(v: any) => {
                              const baseNum = newStudent.baseAmount === '' || newStudent.baseAmount === undefined ? 0 : Number(newStudent.baseAmount);
                              const disc = v === 'percent' ? (baseNum * Number(newStudent.discountValue || 0)) / 100 : Number(newStudent.discountValue || 0);
                              setNewStudent({...newStudent, discountType: v, amount: Math.max(0, baseNum - disc)});
                            }}
                          >
                            <SelectTrigger className="rounded-xl h-11 w-[70px] text-xs shrink-0">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="percent">%</SelectItem>
                              <SelectItem value="flat">₹</SelectItem>
                            </SelectContent>
                          </Select>
                          <Input 
                            type="number" 
                            className="rounded-xl h-11 flex-1 border-slate-200 focus:border-primary font-bold" 
                            value={newStudent.discountValue || ''}
                            onFocus={e => e.target.select()}
                            onChange={e => {
                              const val = e.target.value;
                              const valNum = val === '' ? 0 : Number(val);
                              const baseNum = newStudent.baseAmount === '' || newStudent.baseAmount === undefined ? 0 : Number(newStudent.baseAmount);
                              const disc = newStudent.discountType === 'percent' ? (baseNum * valNum) / 100 : valNum;
                              setNewStudent({...newStudent, discountValue: val, amount: Math.max(0, baseNum - disc)});
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="samount" className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Payable (₹) <span className="text-red-500">*</span></Label>
                          {Number(newStudent.baseAmount) > Number(newStudent.amount) && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">
                              Save ₹{Math.max(0, Number(newStudent.baseAmount) - Number(newStudent.amount))}
                            </span>
                          )}
                        </div>
                        <Input 
                          id="samount" 
                          type="number" 
                          readOnly
                          className={cn(
                            "rounded-xl h-11 bg-slate-50 border-slate-200 font-extrabold text-primary cursor-not-allowed",
                            formErrors.amount && "border-red-500 ring-1 ring-red-500 bg-red-50/20"
                          )} 
                          value={newStudent.amount !== '' && newStudent.amount !== undefined ? newStudent.amount.toString() : ''} 
                        />
                        {formErrors.amount && <p className="text-[10px] font-bold text-red-500 mt-1">{formErrors.amount}</p>}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-2">
                      <Label htmlFor="spayment" className="text-[10px] font-black uppercase tracking-wider text-slate-400">Payment Method <span className="text-red-500">*</span></Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div 
                          onClick={() => {
                            setNewStudent({
                              ...newStudent, 
                              paymentMethod: 'cash', 
                              paymentStatus: 'paid' 
                            });
                            if (formErrors.paymentMethod) setFormErrors(prev => ({ ...prev, paymentMethod: '' }));
                          }}
                          className={cn(
                            "cursor-pointer rounded-2xl border p-3.5 flex flex-col justify-between transition-all",
                            newStudent.paymentMethod === 'cash' ? "border-primary bg-primary/5 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300"
                          )}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-11 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                                <Banknote className="w-4 h-4" />
                              </div>
                              <span className="text-sm font-bold text-slate-900">Cash</span>
                            </div>
                            <input type="radio" checked={newStudent.paymentMethod === 'cash'} readOnly className="accent-primary" />
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">Collect payment in cash</p>
                        </div>

                        <div 
                          onClick={() => {
                            setNewStudent({
                              ...newStudent, 
                              paymentMethod: 'online', 
                              paymentStatus: 'pending' 
                            });
                            if (formErrors.paymentMethod) setFormErrors(prev => ({ ...prev, paymentMethod: '' }));
                          }}
                          className={cn(
                            "cursor-pointer rounded-2xl border p-3.5 flex flex-col justify-between transition-all",
                            newStudent.paymentMethod === 'online' ? "border-primary bg-primary/5 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300"
                          )}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-11 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                                <CreditCard className="w-4 h-4" />
                              </div>
                              <span className="text-sm font-bold text-slate-900">Online</span>
                            </div>
                            <input type="radio" checked={newStudent.paymentMethod === 'online'} readOnly className="accent-primary" />
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">Accept payment through online gateway</p>
                        </div>
                      </div>
                      {newStudent.paymentMethod === 'cash' && (
                        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium flex items-center gap-2 mt-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Cash selected: Payment status will be marked as <strong>Paid</strong> upon registration.</span>
                        </div>
                      )}
                      {newStudent.paymentMethod === 'online' && (
                        <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 text-xs font-medium flex items-center gap-2 mt-1">
                          <Info className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>Online selected: Payment status will be set to <strong>Pending</strong> until gateway verification.</span>
                        </div>
                      )}
                      {formErrors.paymentMethod && <p className="text-[10px] font-bold text-red-500">{formErrors.paymentMethod}</p>}
                    </div>

                    {/* Summary Card */}
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-1.5 text-xs text-slate-600">
                      <p className="font-bold text-slate-900 uppercase text-[10px] tracking-wider">Registration Summary</p>
                      <div className="flex justify-between"><span>Member:</span><strong className="text-slate-900">{newStudent.name || '--'}</strong></div>
                      <div className="flex justify-between"><span>Assigned Seat:</span><strong className="text-slate-900">#{newStudent.seatNumber || '--'}</strong></div>
                      <div className="flex justify-between"><span>Plan Duration:</span><strong className="text-slate-900 uppercase">{newStudent.planDuration || '6h'}</strong></div>
                      <div className="flex justify-between"><span>Joining to Expiry:</span><strong className="text-slate-900">{newStudent.startDate} to {newStudent.endDate}</strong></div>
                      <div className="flex justify-between pt-1 border-t border-slate-200"><span>Total Payable:</span><strong className="text-primary text-sm font-extrabold">₹{newStudent.amount || 0}</strong></div>
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="pt-3 border-t border-slate-100 flex flex-row items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => {
                      if (addStudentStep > 1) {
                        setAddStudentStep(addStudentStep - 1);
                      } else {
                        setIsAddingStudent(false);
                      }
                    }} 
                    className="rounded-xl font-bold text-xs h-10 px-4"
                  >
                    {addStudentStep > 1 ? '← Back' : 'Cancel'}
                  </Button>

                  <Button 
                    type="button" 
                    variant="ghost" 
                    onClick={handleResetAddStudentForm}
                    className="rounded-xl font-bold text-xs h-10 px-4 text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    Reset
                  </Button>
                </div>

                {addStudentStep < 3 ? (
                  <Button 
                    type="button" 
                    onClick={() => {
                      if (validateAddStudentStep(addStudentStep)) {
                        setAddStudentStep(addStudentStep + 1);
                      }
                    }} 
                    className="rounded-xl font-bold text-xs h-10 px-5 bg-primary hover:bg-primary/90 text-white"
                  >
                    Next Step →
                  </Button>
                ) : (
                  <Button 
                    type="button"
                    onClick={() => handleAddStudent()} 
                    className="rounded-xl font-bold text-xs h-10 px-5 bg-primary hover:bg-primary/90 text-white" 
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                    ) : null}
                    Register Student
                  </Button>
                )}
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Seat Picker Modal for New Member Registration */}
          <Dialog open={isSeatPickerOpen} onOpenChange={setIsSeatPickerOpen}>
            <DialogContent className="rounded-3xl max-w-4xl max-h-[90vh] overflow-y-auto p-6 z-[100]">
              {(() => {
                const rawDuration = editingStudent ? (editingStudent.studyDuration || editingStudent.planDuration || 0) : (newStudent.studyDuration || newStudent.planDuration || 0);
                const currentDuration = typeof rawDuration === 'string' ? (parseInt(rawDuration, 10) || 0) : (Number(rawDuration) || 0);
                const currentSlotStartTime = (editingStudent ? editingStudent.slotStartTime : newStudent.slotStartTime) || '';
                const currentSlotEndTime = (editingStudent ? editingStudent.slotEndTime : newStudent.slotEndTime) || '';
                const excludeStudentId = editingStudent ? editingStudent.id : undefined;
                const operatingInfo = getLibraryOperatingHours(library);

                return (
                  <>
                    <DialogHeader>
                      <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2">
                        <Armchair className="w-5 h-5 text-emerald-600" /> Choose Available Seat
                      </DialogTitle>
                      <DialogDescription className="text-xs text-slate-500 font-medium">
                        Select an available seat for your onboarding timing. Partially occupied seats that are vacant during your chosen slot can be selected!
                      </DialogDescription>
                    </DialogHeader>

                    <div className="py-4 space-y-4">
                      {/* Slot Selection Summary & Quick Switch Controls */}
                      <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-sky-600 shrink-0" />
                            <span className="text-xs font-bold text-slate-700">Onboarding Slot:</span>
                            <span className="px-2.5 py-1 rounded-xl bg-white text-slate-900 border border-slate-200 text-xs font-extrabold shadow-2xs">
                              {currentDuration > 0 ? `${currentDuration} Hours` : 'Duration not selected'} 
                              {currentSlotStartTime ? ` (${currentSlotStartTime}${currentSlotEndTime ? ` - ${currentSlotEndTime}` : ''})` : ''}
                            </span>
                          </div>

                          {/* Controls to adjust duration or time slot directly inside seat picker */}
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-black uppercase text-slate-400">Duration:</span>
                              <Select 
                                value={String(currentDuration || '')} 
                                onValueChange={(v: any) => {
                                  const durationVal = parseInt(v, 10);
                                  if (editingStudent) {
                                    setEditingStudent(prev => {
                                      if (!prev) return null;
                                      const startStr = prev.slotStartTime || '';
                                      return {
                                        ...prev,
                                        studyDuration: durationVal,
                                        planDuration: `${durationVal}h`,
                                        seatNumber: 0,
                                        slotEndTime: startStr ? calculateEndTime(startStr, durationVal) : ''
                                      };
                                    });
                                  } else {
                                    setNewStudent(prev => {
                                      const startStr = prev.slotStartTime || '';
                                      return {
                                        ...prev,
                                        studyDuration: durationVal,
                                        planDuration: `${durationVal}h`,
                                        seatNumber: 0,
                                        slotEndTime: startStr ? calculateEndTime(startStr, durationVal) : ''
                                      };
                                    });
                                  }
                                }}
                              >
                                <SelectTrigger className="h-8 text-xs font-bold rounded-xl border-slate-300 bg-white min-w-[100px]">
                                  <SelectValue placeholder="Duration" />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl">
                                  {getAvailablePlanDurations(operatingInfo).map(plan => (
                                    <SelectItem key={plan.hours} value={String(plan.hours)}>
                                      {plan.hours === operatingInfo.totalHours ? `Full Day (${plan.hours}h)` : `${plan.hours} Hours`}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-black uppercase text-slate-400">Time Slot:</span>
                              <Select 
                                value={currentSlotStartTime || ''} 
                                onValueChange={(v: any) => {
                                  const valStr = v || '';
                                  if (editingStudent) {
                                    setEditingStudent(prev => {
                                      if (!prev) return null;
                                      const dur = Number(prev.studyDuration || prev.planDuration || 0);
                                      return {
                                        ...prev,
                                        slotStartTime: valStr,
                                        seatNumber: 0,
                                        slotEndTime: dur > 0 ? calculateEndTime(valStr, dur) : ''
                                      };
                                    });
                                  } else {
                                    setNewStudent(prev => {
                                      const dur = Number(prev.studyDuration || prev.planDuration || 0);
                                      return {
                                        ...prev,
                                        slotStartTime: valStr,
                                        seatNumber: 0,
                                        slotEndTime: dur > 0 ? calculateEndTime(valStr, dur) : ''
                                      };
                                    });
                                  }
                                }}
                              >
                                <SelectTrigger className="h-8 text-xs font-bold rounded-xl border-slate-300 bg-white min-w-[120px]">
                                  <SelectValue placeholder="Select Slot" />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl max-h-60">
                                  {getValidStartTimeOptions(currentDuration, operatingInfo).map(time => (
                                    <SelectItem key={time} value={time}>{time}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        </div>

                        {/* Updated Legend */}
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold pt-1.5 border-t border-slate-200/80">
                          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                            Vacant (Free All Day)
                          </span>
                          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-300">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                            Partially Occupied (Available for Slot - Click to Select)
                          </span>
                          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-300">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                            Occupied / Slot Conflict
                          </span>
                          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 border border-purple-300">
                            <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                            Reserved
                          </span>
                          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-300">
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                            Maintenance
                          </span>
                        </div>
                      </div>

                      {/* Seat Floor Plan Grid */}
                      <div className="p-4 bg-slate-50/50 rounded-1xl border border-slate-200/60 overflow-x-auto">
                        <div className="min-w-[500px]">
                          {/* Header Columns Index */}
                          <div className="flex items-center gap-2 mb-2 pl-8">
                            {Array.from({ length: seatCols }).map((_, cIdx) => (
                              <div key={cIdx} className="flex-1 text-center text-xs font-extrabold text-slate-400">
                                {cIdx + 1}
                              </div>
                            ))}
                          </div>

                          {/* Rows */}
                          <div className="space-y-2">
                            {Array.from({ length: seatRows }).map((_, rIdx) => {
                              const rowLetter = String.fromCharCode(65 + rIdx);
                              return (
                                <div key={rIdx} className="flex items-center gap-2">
                                  <div className="w-6 text-center text-xs font-black text-slate-700">
                                    {rowLetter}
                                  </div>
                                  <div 
                                    className="flex-1 grid gap-2"
                                    style={{ gridTemplateColumns: `repeat(${seatCols}, minmax(0, 1fr))` }}
                                  >
                                    {Array.from({ length: seatCols }).map((_, cIdx) => {
                                      const cellKey = `${rIdx}-${cIdx}`;
                                      const seatNum = seatMatrixMap[cellKey];

                                      if (seatNum !== undefined) {
                                        const activeSeatStudents = students.filter(s => s.seatNumber === seatNum && isStudentTrulyActive(s) && (!excludeStudentId || s.id !== excludeStudentId));
                                        const override = seatOverrides[seatNum];
                                        const isReserved = override?.status === 'reserved';
                                        const isMaintenance = override?.status === 'maintenance';

                                        const isAvailableForSelectedSlot = checkSeatAvailability(
                                          seatNum,
                                          students,
                                          currentDuration,
                                          currentSlotStartTime,
                                          excludeStudentId,
                                          operatingInfo,
                                          seatOverrides
                                        );

                                        const isAvailable = isAvailableForSelectedSlot && !isReserved && !isMaintenance;
                                        const isPartiallyOccupiedAvailable = isAvailable && activeSeatStudents.length > 0;

                                        const displayNum = override?.customLabel || seatNum.toString();
                                        const isSelected = editingStudent ? editingStudent.seatNumber === seatNum : newStudent.seatNumber === seatNum;

                                        return (
                                          <button
                                            key={cellKey}
                                            type="button"
                                            disabled={!isAvailable}
                                            onClick={() => {
                                              if (isAvailable) {
                                                if (editingStudent) {
                                                  setEditingStudent({ ...editingStudent, seatNumber: seatNum });
                                                } else {
                                                  setNewStudent({ ...newStudent, seatNumber: seatNum });
                                                }
                                                setIsSeatPickerOpen(false);
                                                toast.success(`Seat #${displayNum} selected!`);
                                              }
                                            }}
                                            className={cn(
                                              "h-12 rounded-xl border-2 flex flex-col items-center justify-center font-extrabold text-xs transition-all select-none relative group",
                                              isSelected && "ring-2 ring-primary ring-offset-2 border-primary bg-primary/10 text-primary shadow-md scale-105 z-10",
                                              !isSelected && isAvailable && !isPartiallyOccupiedAvailable && "bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100 hover:scale-105 cursor-pointer shadow-2xs",
                                              !isSelected && isAvailable && isPartiallyOccupiedAvailable && "bg-amber-100/90 border-amber-400 text-amber-900 hover:bg-amber-200 hover:scale-105 cursor-pointer shadow-2xs font-black",
                                              !isAvailable && activeSeatStudents.length > 0 && "bg-rose-50 border-rose-300 text-rose-400 cursor-not-allowed opacity-60",
                                              isReserved && "bg-purple-50 border-purple-300 text-purple-500 cursor-not-allowed opacity-60",
                                              isMaintenance && "bg-slate-100 border-slate-300 text-slate-400 cursor-not-allowed opacity-50"
                                            )}
                                            title={
                                              isReserved ? "Reserved seat" :
                                              isMaintenance ? "Maintenance" :
                                              isPartiallyOccupiedAvailable ? `Seat #${displayNum} is partially occupied, but FREE for your chosen slot (${currentSlotStartTime || 'selected slot'})!` :
                                              !isAvailable && activeSeatStudents.length > 0 ? `Seat #${displayNum} is occupied during your chosen slot.` :
                                              `Seat #${displayNum} is vacant.`
                                            }
                                          >
                                            <Armchair className="w-3.5 h-3.5" />
                                            <span>{displayNum}</span>
                                            {isPartiallyOccupiedAvailable && (
                                              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
                                            )}
                                          </button>
                                        );
                                      }

                                      return (
                                        <div key={cellKey} className="h-12 rounded-xl border-2 border-dashed border-slate-200/50 bg-slate-50/10" />
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setIsSeatPickerOpen(false)}
                        className="rounded-xl font-bold text-xs"
                      >
                        Close
                      </Button>
                    </DialogFooter>
                  </>
                );
              })()}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <AnimatePresence>
        {scanning && (
          <div 
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300"
            onClick={(e) => {
              if (e.target === e.currentTarget) stopScanner();
            }}
          >
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden relative"
              onKeyDown={(e) => {
                if (e.key === 'Escape') stopScanner();
              }}
              tabIndex={-1}
            >
              {/* Header with Close Button */}
              <div className="absolute top-6 right-6 z-50">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={stopScanner} 
                  className="rounded-full h-10 w-10 bg-black/10 hover:bg-black/20 backdrop-blur-sm text-white border border-white/20 transition-all active:scale-90"
                >
                  <X size={20} />
                </Button>
              </div>

              {/* Camera Container */}
              <div className="relative aspect-square bg-black overflow-hidden group">
                <div id="reader" className="w-full h-full [&>video]:w-full [&>video]:h-full [&>video]:object-cover"></div>
                
                {/* Decorative Frame */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-[250px] h-[250px] border-2 border-white/30 rounded-3xl relative">
                    <div className="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-xl"></div>
                    <div className="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-xl"></div>
                    <div className="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-xl"></div>
                    <div className="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-xl"></div>
                  </div>
                </div>

                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm z-40 text-white p-6 text-center">
                    <div className="p-4 bg-white/10 rounded-3xl mb-4">
                      <CameraOff size={40} className="text-white/50" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">Camera is Off</h3>
                    <p className="text-sm text-white/60 mb-6">Enable camera to scan QR codes</p>
                    <Button onClick={toggleCamera} className="rounded-1xl px-8 font-bold">
                      Turn Camera On
                    </Button>
                  </div>
                )}

                {/* Compact Controls Overlay */}
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 z-50">
                  <Button 
                    size="icon" 
                    variant="ghost" 
                    onClick={toggleCamera}
                    className={cn(
                      "h-12 w-12 rounded-1xl backdrop-blur-md border border-white/20 transition-all active:scale-90",
                      cameraActive ? "bg-black/40 text-white" : "bg-primary text-white"
                    )}
                  >
                    {cameraActive ? <CameraOff size={20} /> : <Camera size={20} />}
                  </Button>

                  <Button 
                    size="icon" 
                    variant="ghost" 
                    onClick={switchCamera}
                    className="h-12 w-12 rounded-1xl bg-black/40 backdrop-blur-md text-white border border-white/20 transition-all active:scale-90"
                  >
                    <RefreshCw size={20} />
                  </Button>

                  {hasTorch && (
                    <Button 
                      size="icon" 
                      variant="ghost" 
                      onClick={toggleTorch}
                      className={cn(
                        "h-12 w-12 rounded-1xl backdrop-blur-md border border-white/20 transition-all active:scale-90",
                        torchActive ? "bg-yellow-400 text-black" : "bg-black/40 text-white"
                      )}
                    >
                      {torchActive ? <ZapOff size={20} /> : <Zap size={20} />}
                    </Button>
                  )}
                </div>
              </div>

              {/* Bottom Section */}
              <div className="p-8 bg-white">
                <div className="flex flex-col items-center gap-6">
                  <div className="text-center">
                    <h2 className="text-2xl font-black text-slate-800">Scan Attendance</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-normal mt-1">Point at student card</p>
                  </div>

                  {/* Expandable Manual Entry */}
                  <div className="w-full">
                    <Button 
                      variant="ghost" 
                      onClick={() => setShowManualEntry(!showManualEntry)}
                      className="w-full h-12 rounded-1xl border border-dashed border-slate-200 text-slate-500 font-bold flex items-center justify-center gap-2 hover:bg-slate-50"
                    >
                      <Keyboard size={18} />
                      {showManualEntry ? 'Hide Manual Entry' : 'Use Manual Entry'}
                    </Button>

                    <AnimatePresence>
                      {showManualEntry && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-4 space-y-4">
                            <div className="relative group">
                              <div className="absolute -inset-0.5 bg-primary/10 rounded-1xl blur opacity-0 group-focus-within:opacity-100 transition duration-300"></div>
                              <div className="relative flex gap-2">
                                <div className="relative flex-1">
                                  <User className="absolute left-4 top-3 h-5 w-5 text-slate-400" />
                                  <Input 
                                    placeholder="Enter Student ID or Phone..." 
                                    className="h-11 pl-12 rounded-xl border-slate-200 focus:border-primary bg-slate-50/50"
                                    id="manual-id-input-modal"
                                    onKeyDown={async (e) => {
                                      if (e.key === 'Enter') {
                                        const input = e.currentTarget;
                                        const val = input.value.trim();
                                        if (val) {
                                          await processAttendanceRecord(val);
                                          input.value = '';
                                        }
                                      }
                                    }}
                                  />
                                </div>
                                <Button 
                                  className="h-11 px-4 rounded-xl font-bold bg-slate-900" 
                                  onClick={async () => {
                                    const input = document.getElementById('manual-id-input-modal') as HTMLInputElement;
                                    const val = input?.value.trim();
                                    if (val) {
                                      await processAttendanceRecord(val);
                                      input.value = '';
                                    }
                                  }}
                                >
                                  Mark
                                </Button>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <p className="text-[10px] font-bold text-slate-300 uppercase tracking-normal flex items-center gap-2">
                    <ShieldCheck size={14} className="text-slate-200" />
                    Secure Biometric-Grade Access
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="hidden">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="students_group">Students</TabsTrigger>
          <TabsTrigger value="inquiry_group">Inquiry</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="office_group">Office</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-8 animate-in fade-in duration-700">
          <div className="flex flex-col gap-8 w-full">
            {/* Dynamic Welcome & Alert Section */}
            <div className="flex flex-col lg:flex-row gap-6">
              <Card className="flex-1 border-none shadow-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform duration-700">
                  <Building2 size={120} />
                </div>
                <CardContent className="p-8 relative z-10">
                  <div className="flex flex-col h-full justify-between">
                    <div>
                      <Badge className="bg-primary/20 text-primary border-none mb-4 px-3 py-1 rounded-lg font-bold text-[10px] uppercase tracking-normal">Administrator Portal</Badge>
                      <h2 className="text-3xl font-black tracking-tight mb-2">Welcome Back, {(user.name || '').split(' ')[0]}</h2>
                      <p className="text-slate-400 text-sm max-w-md">Your library "<span className="text-white font-semibold">{library?.name}</span>" is performing well. Here is what's happening today.</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length > 0 && (
                <Card className="lg:w-80 border-none shadow-xl bg-amber-50 border border-amber-100 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-amber-500" />
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-2 bg-amber-100 rounded-xl text-amber-600">
                        <Clock className="h-5 w-5" />
                      </div>
                      <span className="font-black text-xs text-amber-800 uppercase tracking-normal">Actions Required</span>
                    </div>
                    <p className="text-2xl font-black text-slate-800 mb-1">
                      {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 mb-6 uppercase tracking-wider">Follow-ups Today</p>
                    <Button 
                      variant="ghost" 
                      className="w-full justify-between bg-white border border-amber-200 text-amber-700 hover:bg-amber-100 rounded-xl font-bold h-11"
                      onClick={() => {
                        setInquirySubTab('followups');
                        handleTabChange('inquiry_group');
                      }}
                    >
                      Process Now <ArrowRight className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Core Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="border-none shadow-xl bg-white hover:shadow-2xl transition-all duration-300 group">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-1xl group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <Users size={24} />
                    </div>
                    <Badge className="bg-emerald-100 text-emerald-700 border-none px-2 py-0.5 rounded-lg text-[10px] font-black">{activeStudents.length} ACTIVE</Badge>
                  </div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1">Registered Students</h3>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-black text-slate-900">{activeStudentsList.length}</span>
                    <span className="text-xs font-bold text-slate-400">Total</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-none shadow-xl bg-white hover:shadow-2xl transition-all duration-300 group">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-orange-50 text-orange-600 rounded-1xl group-hover:bg-orange-600 group-hover:text-white transition-colors">
                      <Armchair size={24} />
                    </div>
                    <Badge className="bg-orange-100 text-orange-700 border-none px-2 py-0.5 rounded-lg text-[10px] font-black">
                      {Math.round((occupiedSeats / (library?.totalSeats || 1)) * 100)}% FULL
                    </Badge>
                  </div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1">Seat Occupancy</h3>
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-black text-slate-900">{occupiedSeats}</span>
                    <span className="text-xs font-bold text-slate-400">/ {library?.totalSeats || 0} Available</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-none shadow-xl bg-white hover:shadow-2xl transition-all duration-300 group">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-1xl group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                      <CalendarCheck size={24} />
                    </div>
                    <div className="flex -space-x-2">
                      {attendance.filter(a => a.status === 'active').slice(0, 3).map((a, i) => (
                        <div key={i} className="h-6 w-6 rounded-full border-2 border-white bg-slate-200 grid place-items-center text-[8px] font-bold text-slate-600 ring-1 ring-slate-100">
                          {students.find(s => s.id === a.studentId)?.name.charAt(0)}
                        </div>
                      ))}
                    </div>
                  </div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1">Live Attendance</h3>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-black text-slate-900">{attendance.filter(a => a.status === 'active').length}</span>
                    <span className="text-xs font-bold text-slate-400">In Library</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-none shadow-xl bg-white hover:shadow-2xl transition-all duration-300 group">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-purple-50 text-purple-600 rounded-1xl group-hover:bg-purple-600 group-hover:text-white transition-colors">
                      <Wallet size={24} />
                    </div>
                    <TrendingDown className="h-4 w-4 text-red-400" />
                  </div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1">Net Revenue (Est.)</h3>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    {(() => {
                      const rev = bills.filter(b => b.status === 'paid').reduce((sum, b) => sum + b.amount, 0);
                      const fees = myInvoices.reduce((sum, i) => sum + i.finalAmount, 0);
                      const exps = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
                      const profit = rev - fees - exps;
                      const profitStr = `₹${roundVal(profit).toLocaleString()}`;
                      return <span className={`font-black text-slate-900 ${profitStr.length > 10 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'}`}>{profitStr}</span>;
                    })()}
                    <span className="text-xs font-bold text-slate-400">Profit</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <SeatOccupancyChartCard 
              students={students} 
              attendance={attendance} 
              library={library} 
              onNavigateToSeats={() => { 
                setStudentSubTab("seats"); 
                handleTabChange("students_group"); 
              }} 
            />

          <div className="grid gap-8 lg:grid-cols-2">
            {/* Live Feed Component */}
            <Card className="border-none shadow-2xl bg-white overflow-hidden">
              <CardHeader className="bg-slate-50/50 px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between items-start gap-4 text-left">
                <div>
                  <CardTitle className="text-xl font-black text-slate-800">Live Activity Feed</CardTitle>
                  <CardDescription className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Real-time Library Traffic</CardDescription>
                </div>
                <Button variant="outline" size="sm" className="rounded-xl border-slate-200 font-bold text-[10px] uppercase h-9 px-4 shrink-0" onClick={() => { setStudentSubTab('attendance'); handleTabChange('students_group'); }}>
                  Full History
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-slate-50 h-[400px] overflow-y-auto custom-scrollbar">
                  {[...attendance].sort((a, b) => {
                    const timeA = (a.logoutTime || a.loginTime) ? (typeof (a.logoutTime || a.loginTime).toMillis === 'function' ? (a.logoutTime || a.loginTime).toMillis() : (toJSDate(a.logoutTime || a.loginTime)?.getTime() || 0)) : 0;
                    const timeB = (b.logoutTime || b.loginTime) ? (typeof (b.logoutTime || b.loginTime).toMillis === 'function' ? (b.logoutTime || b.loginTime).toMillis() : (toJSDate(b.logoutTime || b.loginTime)?.getTime() || 0)) : 0;
                    return timeB - timeA;
                  }).slice(0, 10).map((log) => {
                    const student = students.find(s => s.id === log.studentId);
                    const isCheckIn = log.status === 'active';
                    const loginDate = log.loginTime ? toJSDate(log.loginTime) : null;
                    const logoutDate = log.logoutTime ? toJSDate(log.logoutTime) : null;
                    const durationStr = log.durationMinutes ? formatDuration(log.durationMinutes) : (loginDate && logoutDate ? formatDuration(differenceInMinutes(logoutDate, loginDate)) : '');
                    return (
                      <div key={log.id} className="flex items-center gap-4 px-8 py-5 hover:bg-slate-50/80 transition-colors group">
                        <div className="relative">
                          <div className={`grid h-12 w-12 place-items-center rounded-1xl text-sm font-black transition-all ${
                            isCheckIn ? 'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-500 group-hover:text-white'
                          }`}>
                            {(student?.name || '').split(' ').map(n => n[0]).join('') || '??'}
                          </div>
                          <div className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white shadow-sm ${isCheckIn ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-black text-slate-800 tracking-tight">{student?.name || 'Unknown User'}</p>
                            <span className="text-[10px] font-bold text-slate-400">
                              {isCheckIn ? (
                                loginDate ? format(loginDate, 'hh:mm a') : '...'
                              ) : (
                                loginDate && logoutDate ? (
                                  `${format(loginDate, 'hh:mm a')} - ${format(logoutDate, 'hh:mm a')}`
                                ) : (
                                  logoutDate ? format(logoutDate, 'hh:mm a') : '...'
                                )
                              )}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-500 mt-0.5">
                            Seat <span className="text-slate-800 font-bold">#{student?.seatNumber || '--'}</span> • {isCheckIn ? (
                              'Check-in recorded'
                            ) : (
                              <span>
                                Checkout recorded • <span className="text-emerald-600 font-bold">{durationStr || '--'}</span>
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  {attendance.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full text-center p-12">
                      <div className="h-16 w-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                        <Clock size={32} className="text-slate-200" />
                      </div>
                      <p className="text-sm font-bold text-slate-400 uppercase tracking-normal">No activity yet</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions & Reminders */}
            <div className="space-y-6">
              <Card className="border-none shadow-2xl bg-white">
                <CardHeader className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between items-start gap-4 text-left">
                  <div>
                    <CardTitle className="text-xl font-black text-slate-800">Expiring Memberships</CardTitle>
                    <CardDescription className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Actions for next {expiryDaysFilter} days</CardDescription>
                  </div>
                  <Select value={expiryDaysFilter.toString()} onValueChange={(v) => setExpiryDaysFilter(Number(v))}>
                    <SelectTrigger className="w-24 h-9 rounded-xl font-bold text-xs border-slate-200 shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0" className="font-bold">Today</SelectItem>
                      <SelectItem value="3" className="font-bold">3 Days</SelectItem>
                      <SelectItem value="5" className="font-bold">5 Days</SelectItem>
                    </SelectContent>
                  </Select>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4 h-[280px] overflow-y-auto custom-scrollbar px-2">
                    {activeStudentsList.filter(s => {
                      const daysLeft = toJSDate(s.expiryDate) ? differenceInDays(toJSDate(s.expiryDate)!, new Date()) : -1;
                      return daysLeft >= 0 && daysLeft <= expiryDaysFilter;
                    }).map((s) => (
                      <div key={s.id} className="group flex items-center justify-between rounded-1xl border border-slate-100 bg-white p-4 hover:border-primary/20 hover:shadow-lg hover:shadow-primary/5 transition-all">
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-black text-sm">
                            {s.seatNumber}
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-800">{s.name}</p>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-orange-500">
                              {toJSDate(s.expiryDate) && differenceInDays(toJSDate(s.expiryDate)!, new Date()) === 0 ? 'Ends Today' : `Ends in ${differenceInDays(toJSDate(s.expiryDate)!, new Date())} days`}
                            </p>
                          </div>
                        </div>
                        <Button 
                          size="sm" 
                          className="rounded-xl h-9 px-4 bg-primary/5 text-primary hover:bg-primary hover:text-white border-none font-bold text-xs transition-all" 
                          onClick={() => handleSendReminder(s)}
                          disabled={remindingStudentId === s.id}
                        >
                          {remindingStudentId === s.id ? 'Sending...' : 'Remind'}
                        </Button>
                      </div>
                    ))}
                    {activeStudentsList.filter(s => {
                      const daysLeft = toJSDate(s.expiryDate) ? differenceInDays(toJSDate(s.expiryDate)!, new Date()) : -1;
                      return daysLeft >= 0 && daysLeft <= expiryDaysFilter;
                    }).length === 0 && (
                      <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-100">
                        <CheckCircle2 size={32} className="text-slate-200 mb-2" />
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-normal">Everything is up to date</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Quick Inquiry Feed */}
              <Card className="border-none shadow-2xl bg-white overflow-hidden">
                <CardHeader className="bg-slate-900 text-white px-6 py-4 flex flex-row items-center justify-between">
                  <CardTitle className="text-lg font-black tracking-tight">Recent Inquiries</CardTitle>
                  <Button variant="ghost" size="sm" className="text-slate-400 hover:text-white font-bold text-[10px] uppercase" onClick={() => { setInquirySubTab('inquiries'); handleTabChange('inquiry_group'); }}>Manage</Button>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-slate-50">
                    {inquiries.filter(inq => !['converted', 'rejected', 'closed'].includes(inq.status || '')).length === 0 ? (
                      <div className="flex flex-col items-center justify-center p-8 text-center bg-slate-50/50">
                        <MessageSquare className="h-8 w-8 text-slate-300 mb-2" />
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-normal">No pending inquiries</p>
                      </div>
                    ) : (
                      [...inquiries]
                        .filter(inq => !['converted', 'rejected', 'closed'].includes(inq.status || ''))
                        .sort((a, b) => {
                          const tA = a.createdAt ? (typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : (toJSDate(a.createdAt)?.getTime() || 0)) : 0;
                          const tB = b.createdAt ? (typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : (toJSDate(b.createdAt)?.getTime() || 0)) : 0;
                          return tB - tA;
                        })
                        .slice(0, 3)
                        .map((inq) => (
                          <div key={inq.id} className="flex items-center justify-between p-6 hover:bg-slate-50 transition-colors">
                            <div className="flex items-center gap-4">
                              <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center">
                                <MessageSquare size={18} />
                              </div>
                              <div>
                                <p className="text-sm font-black text-slate-800">{inq.name}</p>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{inq.source} • {inq.createdAt && toJSDate(inq.createdAt) ? format(toJSDate(inq.createdAt)!, 'dd MMM') : 'Recently'}</p>
                              </div>
                            </div>
                            <a href={`tel:${inq.phone}`} className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-all">
                              <Phone size={16} />
                            </a>
                          </div>
                        ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="students_group">
          <Tabs value={studentSubTab} onValueChange={setStudentSubTab} className="w-full">
            {/* Mobile Collapsible Tabs */}
            <div className="md:hidden mb-6 w-full">
              <Button
                variant="outline"
                onClick={() => setExpandedTabs(prev => ({ ...prev, students: !prev.students }))}
                className="w-full justify-between h-12 rounded-xl bg-slate-100 border-none font-black text-slate-800 shadow-sm"
              >
                <span className="flex items-center gap-2">
                  {studentSubTab === 'people' && <Users className="w-4 h-4 text-primary" />}
                  {studentSubTab === 'seats' && <Armchair className="w-4 h-4 text-primary" />}
                  {studentSubTab === 'attendance' && <CalendarCheck className="w-4 h-4 text-primary" />}
                  {studentSubTab === 'limit_exhaust' && <Zap className="w-4 h-4 text-primary" />}
                  {studentSubTab === 'left_disabled_students' && <UserMinus className="w-4 h-4 text-amber-600" />}
                  {studentSubTab === 'people' ? 'Active Students' : 
                   studentSubTab === 'seats' ? 'Seats' : 
                   studentSubTab === 'attendance' ? 'Attendance' : 
                   studentSubTab === 'limit_exhaust' ? 'Limit Exhaust' : 'Left & Disabled Students'}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded-full uppercase">Menu</span>
                  {expandedTabs.students ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </Button>

              <AnimatePresence>
                {expandedTabs.students && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-white rounded-2xl border border-slate-100 shadow-lg mt-2"
                  >
                    <div className="p-2 flex flex-col gap-1.5">
                      {[
                        { value: 'people', label: 'Active Students', icon: <Users className="w-4 h-4" /> },
                        { value: 'seats', label: 'Seats', icon: <Armchair className="w-4 h-4" /> },
                        { value: 'attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
                        { value: 'limit_exhaust', label: 'Limit Exhaust', icon: <Zap className="w-4 h-4" /> },
                        { value: 'left_disabled_students', label: 'Left & Disabled Students', icon: <UserMinus className="w-4 h-4" /> }
                      ].map((t) => (
                        <Button
                          key={t.value}
                          variant="ghost"
                          onClick={() => {
                            setStudentSubTab(t.value);
                            setExpandedTabs(prev => ({ ...prev, students: false }));
                          }}
                          className={cn(
                            "w-full justify-start h-12 rounded-xl font-bold text-sm transition-all px-4",
                            studentSubTab === t.value 
                              ? "bg-primary text-white shadow-md shadow-primary/20" 
                              : "text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          <span className={cn("mr-3", studentSubTab === t.value ? "text-white" : "text-slate-400")}>{t.icon}</span>
                          {t.label}
                        </Button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Desktop TabsList */}
            <TabsList className="hidden md:flex bg-slate-100 p-1 rounded-xl mb-6 h-auto gap-1 w-fit">
              <TabsTrigger value="people" className="rounded-lg font-bold">Active Students</TabsTrigger>
              <TabsTrigger value="seats" className="rounded-lg font-bold">Seats</TabsTrigger>
              <TabsTrigger value="attendance" className="rounded-lg font-bold">Attendance</TabsTrigger>
              <TabsTrigger value="limit_exhaust" className="rounded-lg font-bold">Limit Exhaust</TabsTrigger>
              <TabsTrigger value="left_disabled_students" className="rounded-lg font-bold">Left & Disabled Students</TabsTrigger>
            </TabsList>
            <TabsContent value="people">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-bold">Active Student List</CardTitle>
                <CardDescription>Manage all registered members</CardDescription>
              </div>
              <div className="relative w-full md:w-auto">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input 
                  placeholder="Search students..." 
                  className="pl-9 w-full md:w-[250px] h-10 rounded-xl" 
                  value={studentSearch}
                  onChange={(e) => {
                    setStudentSearch(e.target.value);
                    setPeoplePage(1);
                  }}
                />
              </div>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="grid gap-4 mt-2">
                  {paginate(filteredActiveStudentsList, peoplePage, peoplePageSize).map((s) => (
                    <div key={s.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">{s.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{s.studentCustomId || s.id.substring(0, 8)}</p>
                            <p className="text-xs text-slate-500">{s.phone}</p>
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 items-end">
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                              s.status === 'active' ? "bg-emerald-50 text-emerald-700 border-emerald-200" : 
                              s.status === 'expired' ? "bg-red-50 text-red-700 border-red-200" :
                              s.status === 'pending' ? "bg-amber-50 text-amber-700 border-amber-200" :
                              "bg-slate-100 text-slate-700 border-slate-300"
                            )}
                          >
                            {s.status === 'active' ? 'Active' : s.status === 'expired' ? 'Expired' : s.status === 'pending' ? 'Pending' : 'Inactive'}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex justify-between items-center text-xs font-medium text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Seat</span>
                          <span>#{s.seatNumber}</span>
                        </div>
                        <div className="w-px h-11 bg-slate-200" />
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Plan</span>
                          <span className="capitalize">
                            {(s.planType === 'custom_date' || s.planDuration === 'custom_date' || String(s.planType || '').toLowerCase().includes('custom') || String(s.planDuration || '').toLowerCase().includes('custom')) ? (
                              `cust - ${s.expiryDate && toJSDate(s.expiryDate) ? format(toJSDate(s.expiryDate)!, 'dd MMM yyyy') : (s.endDate && toJSDate(s.endDate) ? format(toJSDate(s.endDate)!, 'dd MMM yyyy') : '--')}`
                            ) : (
                              s.planDuration || s.planType || '12h'
                            )}
                          </span>
                        </div>
                        <div className="w-px h-8 bg-slate-200" />
                        <div className="flex flex-col gap-0.5 text-center px-2">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Expiry</span>
                          <span>{s.expiryDate && toJSDate(s.expiryDate) ? format(toJSDate(s.expiryDate)!, 'MMM dd') : '--'}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-50">
                          <Dialog open={editingStudent?.id === s.id} onOpenChange={(open) => !open && setEditingStudent(null)}>
                            <DialogTrigger render={
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="rounded-lg font-bold text-xs h-8 bg-primary/5 text-primary hover:bg-primary/10" 
                                onClick={() => startEditingStudent(s)}
                              >
                                Edit
                              </Button>
                            } />
                          {editingStudent && (
                            <DialogContent className="rounded-3xl max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6">
                              <DialogHeader className="pb-3 border-b border-slate-100">
                                <div className="flex items-center justify-between">
                                  <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900">Edit Member: {editingStudent.name}</DialogTitle>
                                  <span className="text-xs font-black text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                                    Step {editStudentStep} of 3
                                  </span>
                                </div>
                                <DialogDescription className="text-xs text-slate-500">
                                  {editStudentStep === 1 && "Step 1: Update contact & basic profile details."}
                                  {editStudentStep === 2 && "Step 2: Update member status, plan duration, or seat selection."}
                                  {editStudentStep === 3 && "Step 3: Modify subscription dates, renewal pricing, and payment verification."}
                                </DialogDescription>

                                <div className="mt-3 space-y-2">
                                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                                    <div 
                                      className="bg-primary h-full transition-all duration-300 rounded-full" 
                                      style={{ width: `${(editStudentStep / 3) * 100}%` }}
                                    />
                                  </div>
                                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                                    {[
                                      { step: 1, label: '1. Personal' },
                                      { step: 2, label: '2. Plan & Seat' },
                                      { step: 3, label: '3. Renewal & Status' }
                                    ].map(s => {
                                      const isActive = editStudentStep === s.step;
                                      const isDone = editStudentStep > s.step;
                                      return (
                                        <button
                                          key={s.step}
                                          type="button"
                                          onClick={() => {
                                            if (isDone) setEditStudentStep(s.step);
                                            else if (s.step === 2 && editStudentStep === 1) {
                                              if (validateEditStudentStep(1)) setEditStudentStep(2);
                                            } else if (s.step === 3 && editStudentStep === 2) {
                                              if (validateEditStudentStep(2)) setEditStudentStep(3);
                                            }
                                          }}
                                          className={cn(
                                            "py-1.5 px-2 rounded-xl text-[11px] font-bold text-center transition-all border flex items-center justify-center gap-1 cursor-pointer",
                                            isActive && "bg-primary text-white border-primary shadow-sm",
                                            isDone && "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
                                            !isActive && !isDone && "bg-slate-50 text-slate-400 border-slate-200"
                                          )}
                                        >
                                          {isDone ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : null}
                                          <span className="truncate">{s.label}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </DialogHeader>

                              <div className="py-4">
                                {/* Step 1: Personal Details */}
                                {editStudentStep === 1 && (
                                  <div className="space-y-4">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Personal Details</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                      <FormInput 
                                        label="Full Name"
                                        required
                                        value={editingStudent.name || ''} 
                                        onChange={e => setEditingStudent({...editingStudent, name: e.target.value})} 
                                        error={formErrors.name}
                                        placeholder="Full Name"
                                      />

                                      <FormInput 
                                        label="Phone Number"
                                        required
                                        value={editingStudent.phone || ''} 
                                        onChange={e => setEditingStudent({...editingStudent, phone: normalizePhone(e.target.value)})} 
                                        error={formErrors.phone}
                                        placeholder="Phone Number"
                                      />

                                      <FormInput 
                                        label="Email Address"
                                        required
                                        type="email"
                                        value={editingStudent.email || ''} 
                                        onChange={e => setEditingStudent({...editingStudent, email: e.target.value})} 
                                        error={formErrors.email}
                                        placeholder="student@example.com"
                                        containerClassName="sm:col-span-2"
                                      />
                                    </div>
                                  </div>
                                )}

                                {/* Step 2: Plan & Seat */}
                                {editStudentStep === 2 && (
                                  <div className="space-y-4">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Plan & Seat Allocation</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                      <FormField label="Status">
                                        <Select disabled={true} 
                                          value={editingStudent.status || "active"} 
                                          onValueChange={(v: any) => setEditingStudent({...editingStudent, status: v})}
                                        >
                                          <SelectTrigger className="rounded-xl h-11 border-slate-200">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl">
                                            <SelectItem value="active">Active</SelectItem>
                                            <SelectItem value="expired">Expired</SelectItem>
                                            <SelectItem value="pending">Pending</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </FormField>

                                      <FormField label="Study Duration" required error={formErrors.studyDuration}>
                                        <Select 
                                          value={String(editingStudent.studyDuration || '')} 
                                          onValueChange={(v: any) => {
                                            const durationVal = parseInt(v, 10);
                                            setEditingStudent(prev => prev ? ({
                                              ...prev,
                                              studyDuration: durationVal,
                                              seatNumber: 0,
                                              slotEndTime: prev.slotStartTime ? calculateEndTime(prev.slotStartTime || '', durationVal) : ''
                                            }) : null);
                                          }}
                                        >
                                          <SelectTrigger className="w-full rounded-xl h-11 border-slate-200">
                                            <SelectValue placeholder="Select study duration" />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl">
                                            {getAvailablePlanDurations(getLibraryOperatingHours(library)).map(plan => (
                                              <SelectItem key={plan.hours} value={String(plan.hours)}>
                                                {plan.hours === getLibraryOperatingHours(library).totalHours
                                                  ? `Full Day (${plan.hours} Hours)`
                                                  : `${plan.hours} Hours`}
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                      </FormField>

                                      <FormField label="Assign Seat" error={formErrors.seatNumber}>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          disabled={!editingStudent.studyDuration}
                                          onClick={() => setIsSeatPickerOpen(true)}
                                          className={cn(
                                            "w-full h-11 rounded-xl font-bold text-xs justify-between bg-slate-50 border-slate-200 hover:bg-slate-100 transition-colors",
                                            (!editingStudent.studyDuration) && "opacity-50 cursor-not-allowed",
                                            formErrors.seatNumber && "border-red-500 text-red-500"
                                          )}
                                        >
                                          <span className="flex items-center gap-1.5 truncate">
                                            <Armchair className="w-4 h-4 shrink-0 text-emerald-600" />
                                            {editingStudent.seatNumber ? (
                                              `Seat #${seatOverrides[editingStudent.seatNumber]?.customLabel || editingStudent.seatNumber}`
                                            ) : (
                                              "Select Seat..."
                                            )}
                                          </span>
                                          <Grid className="w-4 h-4 shrink-0 opacity-60" />
                                        </Button>
                                      </FormField>
                                    </div>
                                  </div>
                                )}

                                {/* Step 3: Subscription & Renewal Details */}
                                {editStudentStep === 3 && (
                                  <div className="space-y-4">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Subscription & Renewal Details</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                      <FormInput 
                                        label="Joining Date"
                                        type="date" 
                                        min={new Date().toISOString().split('T')[0]}
                                        error={formErrors.startDate}
                                        value={formatForInput(editingStudent.joiningDate)} 
                                        disabled={editingStudent.status === 'active'}
                                        onChange={e => setEditingStudent({...editingStudent, joiningDate: new Date(e.target.value)})} 
                                      />

                                      <FormInput 
                                        label="Expiry Date"
                                        type="date" 
                                        min={new Date().toISOString().split('T')[0]}
                                        error={formErrors.endDate}
                                        value={formatForInput(editingStudent.expiryDate)} 
                                        disabled={editingStudent.status === 'active'}
                                        onChange={e => setEditingStudent({...editingStudent, expiryDate: new Date(e.target.value)})} 
                                      />

                                      <FormInput 
                                        label="Renewal Amount (₹)"
                                        type="number" 
                                        value={editingStudent.amount === 0 ? '' : editingStudent.amount || ''} 
                                        onFocus={e => e.target.select()}
                                        disabled={editingStudent.status === 'active'}
                                        onChange={e => setEditingStudent({...editingStudent, amount: e.target.value === '' ? 0 : parseInt(e.target.value) || 0})} 
                                        placeholder="Renewal Amount (₹)"
                                      />

                                      <FormField label="Payment Method">
                                        <Select disabled={editingStudent.status === 'active'} value={editingStudent.paymentMethod || 'cash'} onValueChange={(v: any) => setEditingStudent({...editingStudent, paymentMethod: v})}>
                                          <SelectTrigger className="rounded-xl h-11 border-slate-200">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl">
                                            <SelectItem value="cash">Cash</SelectItem>
                                            <SelectItem value="online">Online/UPI</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </FormField>

                                      <FormField label="Payment Status" containerClassName="sm:col-span-2">
                                        <Select disabled={editingStudent.status === 'active'} value={editingStudent.paymentStatus || 'pending'} onValueChange={(v: any) => setEditingStudent({...editingStudent, paymentStatus: v})}>
                                          <SelectTrigger className="rounded-xl h-11 border-slate-200">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl">
                                            <SelectItem value="pending">Pending</SelectItem>
                                            <SelectItem value="verifying">Verifying</SelectItem>
                                            <SelectItem value="rejected">Rejected</SelectItem>
                                            <SelectItem value="paid">Paid</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </FormField>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <DialogFooter className="pt-3 border-t border-slate-100 flex flex-row items-center justify-between gap-2">
                                <Button 
                                  type="button" 
                                  variant="outline" 
                                  onClick={() => {
                                    if (editStudentStep > 1) {
                                      setEditStudentStep(editStudentStep - 1);
                                    } else {
                                      setEditingStudent(null);
                                    }
                                  }} 
                                  className="rounded-xl font-bold text-xs h-10 px-4"
                                >
                                  {editStudentStep > 1 ? '← Back' : 'Cancel'}
                                </Button>

                                {editStudentStep < 3 ? (
                                  <Button 
                                    type="button" 
                                    onClick={() => {
                                      if (validateEditStudentStep(editStudentStep)) {
                                        setEditStudentStep(editStudentStep + 1);
                                      }
                                    }} 
                                    className="rounded-xl font-bold text-xs h-10 px-5 bg-primary hover:bg-primary/90 text-white"
                                  >
                                    Next Step →
                                  </Button>
                                ) : (
                                  <Button 
                                    type="button" 
                                    onClick={handleUpdateStudent} 
                                    className="rounded-xl font-bold text-xs h-10 px-5 flex items-center justify-center gap-1.5 bg-primary hover:bg-primary/90 text-white" 
                                    disabled={isSubmitting}
                                  >
                                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                                    {isSubmitting ? 'Saving Changes...' : 'Save Changes'}
                                  </Button>
                                )}
                              </DialogFooter>
                            </DialogContent>
                          )}
                        </Dialog>
                        {(isAdmin || isStaff) && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="rounded-lg font-bold text-xs h-8 text-amber-600 hover:bg-amber-50 hover:text-amber-700 border-none"
                            onClick={() => setStudentToDeactivate(s)}
                            title="Deactivate Student"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {filteredActiveStudentsList.length === 0 && <div className="text-center p-4 text-slate-500 text-sm">No members found</div>}
                </div>
              ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-slate-100">
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Name</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Seat</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Plan</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Expiry</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginate(filteredActiveStudentsList, peoplePage, peoplePageSize).map((s) => (
                    <TableRow key={s.id} className="border-slate-100 hover:bg-slate-50/50">
                      <TableCell>
                        <div>
                          <p className="font-bold text-slate-900">{s.name}</p>
                          <div className="flex items-center gap-2">
                            <p className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{s.studentCustomId || s.id.substring(0, 8)}</p>
                            <p className="text-xs text-slate-500">{s.phone}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="rounded-lg bg-slate-50 font-bold border-slate-200">#{s.seatNumber}</Badge>
                      </TableCell>
                      <TableCell className="capitalize font-medium">
                        {(s.planType === 'custom_date' || s.planDuration === 'custom_date' || String(s.planType || '').toLowerCase().includes('custom') || String(s.planDuration || '').toLowerCase().includes('custom')) ? (
                          `cust - ${s.expiryDate && toJSDate(s.expiryDate) ? format(toJSDate(s.expiryDate)!, 'dd MMM yyyy') : (s.endDate && toJSDate(s.endDate) ? format(toJSDate(s.endDate)!, 'dd MMM yyyy') : '--')}`
                        ) : (
                          s.planDuration || s.planType || '12h'
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {s.expiryDate && toJSDate(s.expiryDate) ? format(toJSDate(s.expiryDate)!, 'MMM dd, yyyy') : '--'}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "rounded-full px-3 py-0.5 text-[10px] font-bold uppercase w-fit",
                              s.status === 'active' ? "bg-emerald-50 text-emerald-700 border-emerald-200" : 
                              s.status === 'expired' ? "bg-red-50 text-red-700 border-red-200" :
                              s.status === 'pending' ? "bg-amber-50 text-amber-700 border-amber-200" :
                              "bg-slate-100 text-slate-700 border-slate-300"
                            )}
                          >
                            {s.status === 'active' ? 'Active' : s.status === 'expired' ? 'Expired' : s.status === 'pending' ? 'Pending' : 'Inactive'}
                          </Badge>
                          
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Dialog open={editingStudent?.id === s.id} onOpenChange={(open) => !open && setEditingStudent(null)}>
                            <DialogTrigger render={
                              <Button variant="ghost" size="sm" className="rounded-lg font-bold text-xs h-8" onClick={() => startEditingStudent(s)}>
                                Edit
                              </Button>
                            } />
                            {editingStudent && (
                              <DialogContent className="rounded-3xl max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6">
                                <DialogHeader className="pb-3 border-b border-slate-100">
                                  <div className="flex items-center justify-between">
                                    <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900">Edit Member: {editingStudent.name}</DialogTitle>
                                    <span className="text-xs font-black text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                                      Step {editStudentStep} of 3
                                    </span>
                                  </div>
                                  <DialogDescription className="text-xs text-slate-500">
                                    {editStudentStep === 1 && "Step 1: Update contact & basic profile details."}
                                    {editStudentStep === 2 && "Step 2: Update member status, plan duration, or seat selection."}
                                    {editStudentStep === 3 && "Step 3: Modify subscription dates, renewal pricing, and payment verification."}
                                  </DialogDescription>

                                  <div className="mt-3 space-y-2">
                                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                                      <div 
                                        className="bg-primary h-full transition-all duration-300 rounded-full" 
                                        style={{ width: `${(editStudentStep / 3) * 100}%` }}
                                      />
                                    </div>
                                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                                      {[
                                        { step: 1, label: '1. Personal' },
                                        { step: 2, label: '2. Plan & Seat' },
                                        { step: 3, label: '3. Renewal & Status' }
                                      ].map(s => {
                                        const isActive = editStudentStep === s.step;
                                        const isDone = editStudentStep > s.step;
                                        return (
                                          <button
                                            key={s.step}
                                            type="button"
                                            onClick={() => {
                                              if (isDone) setEditStudentStep(s.step);
                                              else if (s.step === 2 && editStudentStep === 1) {
                                                if (validateEditStudentStep(1)) setEditStudentStep(2);
                                              } else if (s.step === 3 && editStudentStep === 2) {
                                                if (validateEditStudentStep(2)) setEditStudentStep(3);
                                              }
                                            }}
                                            className={cn(
                                              "py-1.5 px-2 rounded-xl text-[11px] font-bold text-center transition-all border flex items-center justify-center gap-1 cursor-pointer",
                                              isActive && "bg-primary text-white border-primary shadow-sm",
                                              isDone && "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
                                              !isActive && !isDone && "bg-slate-50 text-slate-400 border-slate-200"
                                            )}
                                          >
                                            {isDone ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : null}
                                            <span className="truncate">{s.label}</span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </DialogHeader>

                                <div className="py-4">
                                  {/* Step 1: Personal Details */}
                                  {editStudentStep === 1 && (
                                    <div className="space-y-4">
                                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Personal Details</h3>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                        <FormInput 
                                          label="Full Name"
                                          required
                                          value={editingStudent.name || ''} 
                                          onChange={e => setEditingStudent({...editingStudent, name: e.target.value})} 
                                          error={formErrors.name}
                                          placeholder="Full Name"
                                        />

                                        <FormInput 
                                          label="Phone Number"
                                          required
                                          value={editingStudent.phone || ''} 
                                          onChange={e => setEditingStudent({...editingStudent, phone: normalizePhone(e.target.value)})} 
                                          error={formErrors.phone}
                                          placeholder="Phone Number"
                                        />

                                        <FormInput 
                                          label="Email Address"
                                          required
                                          type="email"
                                          value={editingStudent.email || ''} 
                                          onChange={e => setEditingStudent({...editingStudent, email: e.target.value})} 
                                          error={formErrors.email}
                                          placeholder="student@example.com"
                                          containerClassName="sm:col-span-2"
                                        />
                                      </div>
                                    </div>
                                  )}

                                  {/* Step 2: Plan & Seat */}
                                  {editStudentStep === 2 && (
                                    <div className="space-y-4">
                                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Plan & Seat Allocation</h3>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                        <FormField label="Status">
                                          <Select disabled={true} 
                                            value={editingStudent.status || "active"} 
                                            onValueChange={(v: any) => setEditingStudent({...editingStudent, status: v})}
                                          >
                                            <SelectTrigger className="rounded-xl h-11 border-slate-200">
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl">
                                              <SelectItem value="active">Active</SelectItem>
                                              <SelectItem value="expired">Expired</SelectItem>
                                              <SelectItem value="pending">Pending</SelectItem>
                                            </SelectContent>
                                          </Select>
                                        </FormField>

                                        <FormField label="Study Duration" required error={formErrors.studyDuration}>
                                          <Select 
                                            value={String(editingStudent.studyDuration || '')} 
                                            onValueChange={(v: any) => {
                                              const durationVal = parseInt(v, 10);
                                              setEditingStudent(prev => prev ? ({
                                                ...prev,
                                                studyDuration: durationVal,
                                                seatNumber: 0,
                                                slotEndTime: prev.slotStartTime ? calculateEndTime(prev.slotStartTime || '', durationVal) : ''
                                              }) : null);
                                            }}
                                          >
                                            <SelectTrigger className="w-full rounded-xl h-11 border-slate-200">
                                              <SelectValue placeholder="Select study duration" />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl">
                                              {getAvailablePlanDurations(getLibraryOperatingHours(library)).map(plan => (
                                                <SelectItem key={plan.hours} value={String(plan.hours)}>
                                                  {plan.hours === getLibraryOperatingHours(library).totalHours
                                                    ? `Full Day (${plan.hours} Hours)`
                                                    : `${plan.hours} Hours`}
                                                </SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        </FormField>

                                        <FormField label="Time Slot" error={formErrors.slotStartTime}>
                                          <Select 
                                            value={editingStudent.slotStartTime || ''} 
                                            onValueChange={(v: any) => {
                                              setEditingStudent(prev => prev ? ({
                                                ...prev,
                                                slotStartTime: v,
                                                slotEndTime: prev.studyDuration ? calculateEndTime(v, prev.studyDuration) : ''
                                              }) : null);
                                            }}
                                          >
                                            <SelectTrigger className="w-full rounded-xl h-11 border-slate-200">
                                              <SelectValue placeholder="Select start time" />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl max-h-60">
                                              {getValidStartTimeOptions(editingStudent.studyDuration, getLibraryOperatingHours(library)).map(time => (
                                                <SelectItem key={time} value={time}>{time}</SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        </FormField>

                                        <FormField label="Assign Seat" error={formErrors.seatNumber}>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            disabled={!editingStudent.studyDuration}
                                            onClick={() => setIsSeatPickerOpen(true)}
                                            className={cn(
                                              "w-full h-11 rounded-xl font-bold text-xs justify-between bg-slate-50 border-slate-200 hover:bg-slate-100 transition-colors",
                                              (!editingStudent.studyDuration) && "opacity-50 cursor-not-allowed",
                                              formErrors.seatNumber && "border-red-500 text-red-500"
                                            )}
                                          >
                                            <span className="flex items-center gap-1.5 truncate">
                                              <Armchair className="w-4 h-4 shrink-0 text-emerald-600" />
                                              {editingStudent.seatNumber ? (
                                                `Seat #${seatOverrides[editingStudent.seatNumber]?.customLabel || editingStudent.seatNumber}`
                                              ) : (
                                                "Select Seat..."
                                              )}
                                            </span>
                                            <Grid className="w-4 h-4 shrink-0 opacity-60" />
                                          </Button>
                                        </FormField>
                                      </div>
                                    </div>
                                  )}

                                  {/* Step 3: Subscription & Renewal Details */}
                                  {editStudentStep === 3 && (
                                    <div className="space-y-4">
                                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Subscription & Renewal Details</h3>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                        <FormInput 
                                          label="Joining Date"
                                          type="date" 
                                          min={new Date().toISOString().split('T')[0]}
                                          error={formErrors.startDate}
                                          value={formatForInput(editingStudent.joiningDate)} 
                                          disabled={editingStudent.status === 'active'}
                                          onChange={e => setEditingStudent({...editingStudent, joiningDate: new Date(e.target.value)})} 
                                        />

                                        <FormInput 
                                          label="Expiry Date"
                                          type="date" 
                                          min={new Date().toISOString().split('T')[0]}
                                          error={formErrors.endDate}
                                          value={formatForInput(editingStudent.expiryDate)} 
                                          disabled={editingStudent.status === 'active'}
                                          onChange={e => setEditingStudent({...editingStudent, expiryDate: new Date(e.target.value)})} 
                                        />

                                        <FormInput 
                                          label="Renewal Amount (₹)"
                                          type="number" 
                                          value={editingStudent.amount === 0 ? '' : editingStudent.amount || ''} 
                                          onFocus={e => e.target.select()}
                                          disabled={editingStudent.status === 'active'}
                                          onChange={e => setEditingStudent({...editingStudent, amount: e.target.value === '' ? 0 : parseInt(e.target.value) || 0})} 
                                          placeholder="Renewal Amount (₹)"
                                        />

                                        <FormField label="Payment Method">
                                          <Select disabled={editingStudent.status === 'active'} value={editingStudent.paymentMethod || 'cash'} onValueChange={(v: any) => setEditingStudent({...editingStudent, paymentMethod: v})}>
                                            <SelectTrigger className="rounded-xl h-11 border-slate-200">
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl">
                                              <SelectItem value="cash">Cash</SelectItem>
                                              <SelectItem value="online">Online/UPI</SelectItem>
                                            </SelectContent>
                                          </Select>
                                        </FormField>

                                        <FormField label="Payment Status" containerClassName="sm:col-span-2">
                                          <Select disabled={editingStudent.status === 'active'} value={editingStudent.paymentStatus || 'pending'} onValueChange={(v: any) => setEditingStudent({...editingStudent, paymentStatus: v})}>
                                            <SelectTrigger className="rounded-xl h-11 border-slate-200">
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl">
                                              <SelectItem value="pending">Pending</SelectItem>
                                              <SelectItem value="verifying">Verifying</SelectItem>
                                              <SelectItem value="rejected">Rejected</SelectItem>
                                              <SelectItem value="paid">Paid</SelectItem>
                                            </SelectContent>
                                          </Select>
                                        </FormField>
                                      </div>
                                    </div>
                                  )}
                                </div>

                                <DialogFooter className="pt-3 border-t border-slate-100 flex flex-row items-center justify-between gap-2">
                                  <Button 
                                    type="button" 
                                    variant="outline" 
                                    onClick={() => {
                                      if (editStudentStep > 1) {
                                        setEditStudentStep(editStudentStep - 1);
                                      } else {
                                        setEditingStudent(null);
                                      }
                                    }} 
                                    className="rounded-xl font-bold text-xs h-10 px-4"
                                  >
                                    {editStudentStep > 1 ? '← Back' : 'Cancel'}
                                  </Button>

                                  {editStudentStep < 3 ? (
                                    <Button 
                                      type="button" 
                                      onClick={() => {
                                        if (validateEditStudentStep(editStudentStep)) {
                                          setEditStudentStep(editStudentStep + 1);
                                        }
                                      }} 
                                      className="rounded-xl font-bold text-xs h-10 px-5 bg-primary hover:bg-primary/90 text-white"
                                    >
                                      Next Step →
                                    </Button>
                                  ) : (
                                    <Button 
                                      type="button" 
                                      onClick={handleUpdateStudent} 
                                      className="rounded-xl font-bold text-xs h-10 px-5 flex items-center justify-center gap-1.5 bg-primary hover:bg-primary/90 text-white" 
                                      disabled={isSubmitting}
                                    >
                                      {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                                      {isSubmitting ? 'Saving Changes...' : 'Save Changes'}
                                    </Button>
                                  )}
                                </DialogFooter>
                              </DialogContent>
                            )}
                          </Dialog>

                          {user.role === 'library-admin' && (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              className="rounded-lg font-bold text-xs h-8 text-slate-600 hover:bg-slate-100 border-none flex items-center gap-1"
                              onClick={() => openRenewalForm(s)}
                              disabled={false}
                              title="Renew Membership"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              Renew
                            </Button>
                          )}
                          {(isAdmin || isStaff) && (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="rounded-lg font-bold text-xs h-8 text-amber-600 hover:bg-amber-50 hover:text-amber-700 border-none"
                              onClick={() => setStudentToDeactivate(s)}
                              title="Deactivate Student"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredActiveStudentsList.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-slate-500 font-medium">
                        No members found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              )}
              {filteredActiveStudentsList.length > 0 && (
                <Pagination
                  currentPage={peoplePage}
                  totalRecords={filteredActiveStudentsList.length}
                  pageSize={peoplePageSize}
                  onPageChange={setPeoplePage}
                  onPageSizeChange={(sz) => {
                    setPeoplePageSize(sz);
                    setPeoplePage(1);
                  }}
                />
              )}
            </CardContent>
          </Card>

          <Dialog open={!!studentToDeactivate} onOpenChange={(open) => !open && setStudentToDeactivate(null)}>
            <DialogContent className="rounded-3xl">
              <DialogHeader>
                <DialogTitle className="text-amber-600 flex items-center gap-2">
                  <UserMinus className="h-5 w-5" /> Confirm Disable
                </DialogTitle>
                <CardDescription className="text-slate-900 font-semibold pt-2 text-base">
                  Are you sure you want to disable <span className="text-primary">{studentToDeactivate?.name}</span>?
                </CardDescription>
              </DialogHeader>
              <div className="py-2">
                <p className="text-sm text-slate-500 leading-relaxed">
                  This will move the student to the Disabled Students list. Their records, payment history, and attendance will remain intact.
                </p>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" className="rounded-xl font-bold" onClick={() => setStudentToDeactivate(null)} disabled={isDeactivating}>Cancel</Button>
                <Button 
                  variant="default" 
                  className="rounded-xl font-bold bg-amber-600 hover:bg-amber-700 text-white" 
                  onClick={handleDeactivateStudent}
                  disabled={isDeactivating}
                >
                  {isDeactivating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deactivating...
                    </>
                  ) : (
                    'Deactivate Student'
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

          <Dialog open={!!renewingStudent} onOpenChange={(open) => !open && setRenewingStudent(null)}>
            <DialogContent className="rounded-3xl sm:max-w-[480px]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-lg font-black text-slate-900">
                  <Receipt className="h-5 w-5 text-primary" /> Renew Student
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 font-medium">
                  Generate a renewal bill for {renewingStudent?.name}.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[10px] font-black uppercase tracking-normal text-slate-400">Start Date <span className="text-red-500">*</span></Label>
                    <Input 
                      type="date"
                      min={
                        (() => {
                          const expiryJS = renewingStudent?.expiryDate ? toJSDate(renewingStudent.expiryDate) : null;
                          if (expiryJS && expiryJS > new Date()) {
                            return format(expiryJS, 'yyyy-MM-dd');
                          }
                          return new Date().toISOString().split('T')[0];
                        })()
                      }
                      className="rounded-xl h-12 border-slate-200 focus:border-primary"
                      value={renewalForm.startDate}
                      onChange={e => setRenewalForm({...renewalForm, startDate: e.target.value})}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[10px] font-black uppercase tracking-normal text-slate-400">End Date <span className="text-red-500">*</span></Label>
                    <Input 
                      type="date"
                      min={renewalForm.startDate || new Date().toISOString().split('T')[0]}
                      className="rounded-xl h-12 border-slate-200 focus:border-primary"
                      value={renewalForm.endDate}
                      onChange={e => setRenewalForm({...renewalForm, endDate: e.target.value})}
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[10px] font-black uppercase tracking-normal text-slate-400">Amount (₹) <span className="text-red-500">*</span></Label>
                    <Input 
                      type="number"
                      className="rounded-xl h-12 border-slate-200 focus:border-primary"
                      value={renewalForm.amount === 0 ? '' : renewalForm.amount}
                      onChange={e => setRenewalForm({...renewalForm, amount: parseInt(e.target.value) || 0})}
                      placeholder="e.g. 500"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[10px] font-black uppercase tracking-normal text-slate-400">Discount (₹)</Label>
                    <Input 
                      type="number"
                      className="rounded-xl h-12 border-slate-200 focus:border-primary"
                      value={renewalForm.discount === 0 ? '' : renewalForm.discount}
                      onChange={e => setRenewalForm({...renewalForm, discount: parseInt(e.target.value) || 0})}
                      placeholder="e.g. 50"
                    />
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex justify-between items-center my-1">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Final Payable Amount:</span>
                  <span className="text-lg font-black text-primary">₹{Math.max(0, renewalForm.amount - renewalForm.discount)}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[10px] font-black uppercase tracking-normal text-slate-400">Payment Status <span className="text-red-500">*</span></Label>
                    <Select value={renewalForm.paymentStatus} onValueChange={(v: any) => setRenewalForm({...renewalForm, paymentStatus: v})}>
                      <SelectTrigger className="rounded-xl h-12 border-slate-200">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[10px] font-black uppercase tracking-normal text-slate-400">Payment Method <span className="text-red-500">*</span></Label>
                    <Select disabled={renewalForm.paymentStatus === 'pending'} value={renewalForm.paymentMethod} onValueChange={(v: any) => setRenewalForm({...renewalForm, paymentMethod: v})}>
                      <SelectTrigger className="rounded-xl h-12 border-slate-200">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="card">Card</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter className="gap-2 pt-2">
                <Button variant="outline" className="rounded-xl font-bold h-11" onClick={() => setRenewingStudent(null)} disabled={isProcessing}>Cancel</Button>
                <Button className="rounded-xl font-bold bg-primary hover:bg-primary/90 text-white h-11 px-6 flex items-center justify-center gap-1.5 shadow-lg shadow-primary/20" onClick={submitRenewalForm} disabled={isProcessing}>
                  {isProcessing && <Loader2 className="h-4 w-4 animate-spin" />}
                  Generate Bill
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

        <TabsContent value="limit_exhaust">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-bold text-red-600">Limit Exhaust Log</CardTitle>
                <CardDescription>Students who exceeded their allocated time slot limit</CardDescription>
              </div>
              <div className="flex items-center gap-3 bg-red-50 px-4 py-2 rounded-2xl border border-red-100">
                <span className="text-xs font-bold text-red-800">Alert Pop-up</span>
                <input 
                  type="checkbox"
                  checked={limitAlertsEnabled}
                  onChange={(e) => setLimitAlertsEnabled(e.target.checked)}
                  className="rounded border-red-300 text-red-600 focus:ring-red-500 h-4 w-4 cursor-pointer"
                />
              </div>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="grid gap-4 mt-2">
                  {paginate(limitExhaustData, limitExhaustPage, limitExhaustPageSize).map((log, idx) => (
                    <div key={`${log.studentId}-${idx}`} className="p-4 rounded-xl border border-red-100 bg-red-50/50 flex flex-col gap-3 shadow-sm">
                      <div className="flex justify-between items-start border-b border-red-100 pb-2">
                        <div>
                          <p className="font-bold text-slate-900">{log.studentName}</p>
                          <p className="text-xs text-slate-500 font-mono">{log.customId}</p>
                        </div>
                        <div className="text-right">
                          <Badge variant="destructive">{log.exceededBy} Over</Badge>
                          <p className="text-xs text-slate-500 mt-1">{log.date}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-slate-500 text-xs block">Seat</span>
                          <span className="font-medium text-slate-800">{log.seatNumber}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 text-xs block">Slot Limit</span>
                          <span className="font-medium text-slate-800">{log.selectedTimeSlot}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-slate-500 text-xs block">Total Time Used</span>
                          <span className="font-medium text-slate-800">{log.actualTimeUsed}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {limitExhaustData.length === 0 && (
                    <p className="text-center text-sm text-slate-400 py-8">No limit exhaust records found</p>
                  )}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Student</TableHead>
                      <TableHead>Seat Number</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Selected Slot</TableHead>
                      <TableHead>Time Used</TableHead>
                      <TableHead className="text-right">Exceeded By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginate(limitExhaustData, limitExhaustPage, limitExhaustPageSize).map((log, idx) => (
                      <TableRow key={`${log.studentId}-${idx}`}>
                        <TableCell>
                          <p className="font-bold text-slate-900">{log.studentName}</p>
                          <p className="text-xs text-slate-500">{log.customId}</p>
                        </TableCell>
                        <TableCell className="font-medium">{log.seatNumber}</TableCell>
                        <TableCell>{log.date}</TableCell>
                        <TableCell className="text-slate-600">{log.selectedTimeSlot}</TableCell>
                        <TableCell className="font-medium">{log.actualTimeUsed}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="destructive">{log.exceededBy}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {limitExhaustData.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-slate-500">No records found</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
              {limitExhaustData.length > 0 && (
                <Pagination
                  currentPage={limitExhaustPage}
                  totalRecords={limitExhaustData.length}
                  pageSize={limitExhaustPageSize}
                  onPageChange={setLimitExhaustPage}
                  onPageSizeChange={(sz) => { setLimitExhaustPageSize(sz); setLimitExhaustPage(1); }}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

            <TabsContent value="left_disabled_students" className="space-y-8">
              {/* Search bar for Left & Disabled */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/60">
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Left & Disabled Students</h3>
                  <p className="text-xs text-slate-500">Manage disabled accounts and archived/left member profiles</p>
                </div>
                <div className="relative w-full md:w-[300px]">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input 
                    placeholder="Search students..." 
                    className="pl-9 w-full h-10 rounded-xl bg-white" 
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                </div>
              </div>

              {/* Disabled Students Card */}
              <Card className="border-none shadow-xl">
                <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg font-bold flex items-center gap-2">
                      <Ban className="w-5 h-5 text-rose-500" />
                      Disabled Students ({filteredDisabledStudentsList.length})
                    </CardTitle>
                    <CardDescription>Manage inactive students</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  {isMobile ? (
                    <div className="grid gap-4 mt-2">
                      {filteredDisabledStudentsList.map((s) => (
                        <div key={s.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 shadow-sm flex flex-col gap-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-bold text-slate-500 border-b border-slate-200 pb-1 mb-1">{s.name}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <p className="text-[10px] font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-600">{s.studentCustomId || s.id.substring(0, 8)}</p>
                                <p className="text-xs text-slate-500">{s.phone}</p>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1 items-end">
                              <Badge className="bg-slate-200 text-slate-600 border-none font-bold">Disabled</Badge>
                            </div>
                          </div>
                          
                          <div className="flex justify-end pt-2 border-t border-slate-200 gap-2">
                            {(isAdmin || isStaff) && (
                              <>
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="rounded-lg font-bold text-xs h-8 text-success hover:bg-success hover:text-white border-success/20"
                                  onClick={() => handleEnableStudent(s)}
                                  title="Enable Student"
                                >
                                  <UserCheck className="h-3.5 w-3.5 mr-1" /> Restore
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                      {filteredDisabledStudentsList.length === 0 && <div className="text-center p-4 text-slate-400 text-sm">No disabled students found</div>}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Name</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Contact</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400 text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredDisabledStudentsList.map((s) => (
                          <TableRow key={s.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                            <TableCell>
                              <div>
                                <p className="font-bold text-slate-500">{s.name}</p>
                                <p className="text-[10px] text-slate-400 font-mono mt-0.5">ID: {s.studentCustomId || s.id.substring(0, 8)}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <p className="text-xs text-slate-500">{s.phone}</p>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end items-center gap-1">
                                {(isAdmin || isStaff) && (
                                  <>
                                    <Button 
                                      variant="outline" 
                                      size="sm" 
                                      className="rounded-lg font-bold text-xs h-8 text-success hover:bg-success hover:text-white border-success/20"
                                      onClick={() => handleEnableStudent(s)}
                                      title="Enable Student"
                                    >
                                      <UserCheck className="h-3.5 w-3.5 mr-1" /> Restore
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                        {filteredDisabledStudentsList.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8 text-slate-400 font-medium">
                              No disabled students found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {/* Left Members Card */}
              <Card className="border-none shadow-xl">
                <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg font-bold text-amber-800 flex items-center gap-2">
                      <UserMinus className="w-5 h-5 text-amber-600" />
                      Left Members / Archived Profiles ({filteredLeftStudentsList.length})
                    </CardTitle>
                    <CardDescription>
                      Students who unlinked or permanently left the library. All historical attendance logs, payment records, and reports remain permanently associated with their profile.
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  {isMobile ? (
                    <div className="grid gap-4 mt-2">
                      {paginate(filteredLeftStudentsList, leftStudentsPage, leftStudentsPageSize).map((s) => (
                        <div key={s.id} className="p-4 rounded-xl border border-amber-200/60 bg-amber-50/30 shadow-sm flex flex-col gap-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-bold text-slate-800 border-b border-amber-100 pb-1 mb-1">{s.name}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <p className="text-[10px] font-mono bg-amber-100 px-1.5 py-0.5 rounded text-amber-900 font-bold">{s.studentCustomId || s.id.substring(0, 8)}</p>
                                <p className="text-xs text-slate-600 font-semibold">{s.phone}</p>
                              </div>
                            </div>
                            <Badge variant="outline" className="bg-amber-100 text-amber-900 border-amber-300 font-bold">Left Library</Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs bg-white p-2.5 rounded-lg border border-amber-100">
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">Last Seat</span>
                              <span className="font-semibold text-slate-700">#{s.lastSeatNumber || s.seatNumber || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">Left Date</span>
                              <span className="font-semibold text-slate-700">
                                {s.leftLibraryAt && toJSDate(s.leftLibraryAt) ? format(toJSDate(s.leftLibraryAt)!, 'dd MMM yyyy') : '--'}
                              </span>
                            </div>
                            <div className="col-span-2">
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">Email</span>
                              <span className="font-semibold text-slate-700 truncate block">{s.email || 'N/A'}</span>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1 border-t border-amber-100">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="rounded-lg text-xs font-bold h-8 bg-white border-amber-200 text-amber-900"
                              onClick={() => { setSelectedLeftStudent(s); setLeftStudentModalTab('profile'); }}
                            >
                              <EyeIcon className="w-3.5 h-3.5 mr-1" /> View Profile & History
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="rounded-lg text-xs font-bold h-8 bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                              onClick={() => handleReactivateLeftStudent(s)}
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reactivate
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="rounded-lg text-xs font-bold h-8 bg-white text-slate-700 border-slate-200"
                              onClick={() => handleExportLeftStudentData(s)}
                            >
                              <Download className="w-3.5 h-3.5 mr-1" /> Export
                            </Button>
                          </div>
                        </div>
                      ))}
                      {filteredLeftStudentsList.length === 0 && <div className="text-center p-8 text-slate-400 text-sm font-medium">No left members found</div>}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Name</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Contact</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Last Seat</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Left Date</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Status</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400 text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginate(filteredLeftStudentsList, leftStudentsPage, leftStudentsPageSize).map((s) => (
                          <TableRow key={s.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                            <TableCell>
                              <div>
                                <p className="font-bold text-slate-900">{s.name}</p>
                                <p className="text-[10px] text-slate-500 font-mono mt-0.5">ID: {s.studentCustomId || s.id.substring(0, 8)}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <p className="text-xs text-slate-700 font-medium">{s.phone}</p>
                              <p className="text-xs text-slate-400">{s.email || '--'}</p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-slate-50 font-bold border-slate-200">#{s.lastSeatNumber || s.seatNumber || 'N/A'}</Badge>
                            </TableCell>
                            <TableCell className="text-xs font-medium text-slate-600">
                              {s.leftLibraryAt && toJSDate(s.leftLibraryAt) ? format(toJSDate(s.leftLibraryAt)!, 'dd MMM yyyy') : '--'}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300 font-bold text-[10px] uppercase">
                                Left Library
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger className="h-8 w-8 rounded-lg outline-none hover:bg-slate-100 flex items-center justify-center text-slate-500">
                                  <MoreVertical className="w-4 h-4" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5 shadow-lg">
                                  <DropdownMenuItem 
                                    className="rounded-lg text-xs font-semibold cursor-pointer py-2"
                                    onClick={() => { setSelectedLeftStudent(s); setLeftStudentModalTab('profile'); }}
                                  >
                                    <User className="w-4 h-4 mr-2 text-slate-500" /> View Profile
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    className="rounded-lg text-xs font-semibold cursor-pointer py-2"
                                    onClick={() => { setSelectedLeftStudent(s); setLeftStudentModalTab('attendance'); }}
                                  >
                                    <CalendarCheck className="w-4 h-4 mr-2 text-slate-500" /> View Attendance
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    className="rounded-lg text-xs font-semibold cursor-pointer py-2"
                                    onClick={() => { setSelectedLeftStudent(s); setLeftStudentModalTab('payments'); }}
                                  >
                                    <Receipt className="w-4 h-4 mr-2 text-slate-500" /> View Payment History
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    className="rounded-lg text-xs font-semibold cursor-pointer py-2"
                                    onClick={() => { setSelectedLeftStudent(s); setLeftStudentModalTab('subscriptions'); }}
                                  >
                                    <Clock className="w-4 h-4 mr-2 text-slate-500" /> View Subscription History
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem 
                                    className="rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50/60 focus:bg-emerald-100 cursor-pointer py-2"
                                    onClick={() => handleReactivateLeftStudent(s)}
                                  >
                                    <RotateCcw className="w-4 h-4 mr-2 text-emerald-600" /> Reactivate Student
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    className="rounded-lg text-xs font-semibold cursor-pointer py-2 text-slate-700"
                                    onClick={() => handleExportLeftStudentData(s)}
                                  >
                                    <Download className="w-4 h-4 mr-2 text-slate-500" /> Export Student Data
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                        {filteredLeftStudentsList.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-8 text-slate-400 font-medium">
                              No left members found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  )}
                  {filteredLeftStudentsList.length > 0 && (
                    <Pagination
                      currentPage={leftStudentsPage}
                      totalRecords={filteredLeftStudentsList.length}
                      pageSize={leftStudentsPageSize}
                      onPageChange={setLeftStudentsPage}
                      onPageSizeChange={(sz) => { setLeftStudentsPageSize(sz); setLeftStudentsPage(1); }}
                    />
                  )}
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="seats" className="space-y-6">
              {/* Header Breadcrumb & Actions */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200/60">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
                    <span>Dashboard</span>
                    <ChevronRight className="w-3 h-3" />
                    <span className="text-slate-800 font-bold">Seat Layout</span>
                  </div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">
                      SEAT LAYOUT – ADMIN PANEL
                    </h2>
                    <Badge className="bg-emerald-500/10 text-emerald-600 border-none text-[10px] font-bold shrink-0">Live Floor Plan</Badge>
                  </div>
                  <p className="text-xs text-slate-500 font-medium max-w-2xl mt-0.5">
                    Allow library admins to design, customize, and manage their own seat layout using a drag-and-drop interface. Seats can be added, removed, rearranged, and numbered as per the real-world floor plan.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => {
                      setConfirmationModal({
                        isOpen: true,
                        title: 'Download Seat Layout',
                        description: 'Do you want to download the seat layout as a PDF?',
                        confirmText: 'Download',
                        cancelText: 'Cancel',
                        variant: 'default',
                        onConfirm: () => {
                          downloadSeatLayoutPDF();
                          setConfirmationModal(prev => ({ ...prev, isOpen: false }));
                        }
                      });
                    }}
                    className="rounded-xl h-9 font-bold text-xs border-slate-200 bg-white hover:bg-slate-50 shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5 text-slate-600" /> Download Layout
                  </Button>
                </div>
              </div>

              {/* Top Section - Seat Matrix Summary Header Card */}
              <Card className="border-none shadow-md bg-white overflow-hidden">
                <CardContent className="p-4">
                  {(() => {
                    const operatingInfo = getLibraryOperatingHours(library);
                    const total = library?.totalSeats || 50;
                    const reserved = Object.values(seatOverrides).filter(o => o.status === 'reserved').length;
                    const maintenance = Object.values(seatOverrides).filter(o => o.status === 'maintenance').length;
                    
                    let fullyOccupied = 0;
                    let partiallyBooked = 0;
                    let free = 0;

                    for (let i = 1; i <= total; i++) {
                      if (seatOverrides[i]?.status === 'reserved' || seatOverrides[i]?.status === 'maintenance') continue;
                      if (seatLayoutPlanDuration > 0 || (seatLayoutSlotStartTime && seatLayoutSlotStartTime !== 'all')) {
                        const isAvailable = checkSeatAvailability(i, students, seatLayoutPlanDuration, seatLayoutSlotStartTime, undefined, operatingInfo);
                        if (!isAvailable) fullyOccupied++;
                        else free++;
                      } else {
                        const hrs = getSeatOccupiedHours(i, students, operatingInfo);
                        if (hrs >= operatingInfo.totalHours) fullyOccupied++;
                        else if (hrs > 0) partiallyBooked++;
                        else free++;
                      }
                    }

                    const occupied = fullyOccupied + partiallyBooked;
                    const pct = total > 0 ? Math.round((occupied / total) * 100) : 0;

                    return (
                      <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Armchair className="w-5 h-5 text-purple-600 shrink-0" />
                            <h3 className="text-sm font-black text-slate-900">Seat Capacity & Allocation Matrix</h3>
                            <Badge className="bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-black shrink-0">{total} Licensed Seats</Badge>
                          </div>
                          {operatingInfo && (
                            <p className="text-[11px] font-semibold text-slate-500">
                              {operatingInfo.is24Hours ? '24 Hours Operating' : `${operatingInfo.openTime} – ${operatingInfo.closeTime} (${operatingInfo.totalHours}h)`} • Occupancy Rate: <span className="font-extrabold text-slate-900">{pct}%</span>
                            </p>
                          )}
                        </div>

                        {/* Hybrid Capacity Chips (Grid on Mobile, Sleek Flex Row on Laptop) */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-wrap lg:items-center gap-2 pt-1">
                          <button
                            onClick={() => setSeatFilterStatus('all')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between lg:justify-start gap-2 border transition-all cursor-pointer w-full lg:w-auto shrink-0",
                              seatFilterStatus === 'all' ? "bg-slate-900 text-white border-slate-900 shadow-xs" : "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                            )}
                          >
                            <span>Total</span>
                            <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[11px]">{total}</span>
                          </button>

                          <button
                            onClick={() => setSeatFilterStatus(prev => prev === 'free' ? 'all' : 'free')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between lg:justify-start gap-2 border transition-all cursor-pointer w-full lg:w-auto shrink-0",
                              seatFilterStatus === 'free' ? "bg-emerald-600 text-white border-emerald-600 shadow-xs" : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                            )}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                              <span className="truncate">Available</span>
                            </div>
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-[11px] font-black shrink-0">{free}</span>
                          </button>

                          <button
                            onClick={() => setSeatFilterStatus(prev => prev === 'occupied' ? 'all' : 'occupied')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between lg:justify-start gap-2 border transition-all cursor-pointer w-full lg:w-auto shrink-0",
                              seatFilterStatus === 'occupied' ? "bg-rose-600 text-white border-rose-600 shadow-xs" : "bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200"
                            )}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                              <span className="truncate">Occupied</span>
                            </div>
                            <span className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-900 text-[11px] font-black shrink-0">{occupied}</span>
                          </button>

                          <button
                            onClick={() => setSeatFilterStatus(prev => prev === 'partially_booked' ? 'all' : 'partially_booked')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between lg:justify-start gap-2 border transition-all cursor-pointer w-full lg:w-auto shrink-0",
                              seatFilterStatus === 'partially_booked' ? "bg-amber-600 text-white border-amber-600 shadow-xs" : "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                            )}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                              <span className="truncate">Partial</span>
                            </div>
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black shrink-0">{partiallyBooked}</span>
                          </button>

                          <button
                            onClick={() => setSeatFilterStatus(prev => prev === 'fully_occupied' ? 'all' : 'fully_occupied')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between lg:justify-start gap-2 border transition-all cursor-pointer w-full lg:w-auto shrink-0",
                              seatFilterStatus === 'fully_occupied' ? "bg-indigo-600 text-white border-indigo-600 shadow-xs" : "bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200"
                            )}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                              <span className="truncate">Full ({operatingInfo.totalHours}h)</span>
                            </div>
                            <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-950 text-[11px] font-black shrink-0">{fullyOccupied}</span>
                          </button>

                          <button
                            onClick={() => setSeatFilterStatus(prev => prev === 'reserved' ? 'all' : 'reserved')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between lg:justify-start gap-2 border transition-all cursor-pointer w-full lg:w-auto shrink-0",
                              seatFilterStatus === 'reserved' ? "bg-purple-600 text-white border-purple-600 shadow-xs" : "bg-purple-50 hover:bg-purple-100 text-purple-800 border-purple-200"
                            )}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2 h-2 rounded-full bg-purple-500 shrink-0" />
                              <span className="truncate">Reserved</span>
                            </div>
                            <span className="px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-900 text-[11px] font-black shrink-0">{reserved}</span>
                          </button>

                          <button
                            onClick={() => setSeatFilterStatus(prev => prev === 'maintenance' ? 'all' : 'maintenance')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between lg:justify-start gap-2 border transition-all cursor-pointer w-full col-span-2 sm:col-span-1 lg:w-auto shrink-0",
                              seatFilterStatus === 'maintenance' ? "bg-slate-700 text-white border-slate-700 shadow-xs" : "bg-slate-200/60 hover:bg-slate-300/60 text-slate-700 border-slate-300"
                            )}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                              <span className="truncate">Maint.</span>
                            </div>
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-300/80 text-slate-900 text-[11px] font-black shrink-0">{maintenance}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>

              {/* Main Section - Seat Layout Designer & Right Sidebar */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Main Designer Area (Left) */}
                <div className="lg:col-span-8 xl:col-span-9 space-y-4">
                  {/* Sticky Mobile-First Filter Bar */}
                  <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 transition-all">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Filter className="w-4 h-4 text-purple-600 shrink-0" />
                        <span className="text-xs font-black uppercase tracking-wider text-slate-900">Seat Filters & Controls</span>
                        {seatMode === 'edit' && (
                          <Badge className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black px-2 py-0.5 rounded-lg flex items-center gap-1.5 shrink-0">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                            </span>
                            EDITING
                          </Badge>
                        )}
                        {hasUnsavedChanges && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" title="Unsaved changes" />
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setIsFiltersCollapsed(!isFiltersCollapsed)}
                        className="h-8 px-2.5 text-xs font-bold rounded-xl text-slate-600 hover:bg-slate-100 flex items-center gap-1"
                      >
                        {isFiltersCollapsed ? (
                          <>Show Controls <ChevronDown className="w-3.5 h-3.5" /></>
                        ) : (
                          <>Collapse Controls <ChevronUp className="w-3.5 h-3.5" /></>
                        )}
                      </Button>
                    </div>

                    {!isFiltersCollapsed && (
                      <div className="space-y-3 pt-1 border-t border-slate-100">
                        {/* Unified Controls Toolbar (Stacked on Mobile, Horizontal Toolbar on Laptop) */}
                        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                          {/* Search Input */}
                          <div className="relative flex items-center w-full lg:flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                            <Input
                              type="text"
                              placeholder="Search seat number or student name..."
                              value={seatSearchQuery}
                              onChange={(e) => setSeatSearchQuery(e.target.value)}
                              className="h-11 pl-9 pr-8 text-xs font-bold rounded-xl border-slate-200 bg-slate-50/90 w-full focus:bg-white transition-all shadow-2xs"
                            />
                            {seatSearchQuery && (
                              <button
                                onClick={() => setSeatSearchQuery('')}
                                className="absolute right-3 text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
                              >
                                ×
                              </button>
                            )}
                          </div>

                          {/* Dropdowns & Reset (2x2 on Mobile, Inline Row on Laptop) */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex lg:items-center gap-2.5">
                            {/* Status Filter */}
                            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 h-11 lg:w-44">
                              <Select value={seatFilterStatus} onValueChange={(val) => setSeatFilterStatus(val || 'all')}>
                                <SelectTrigger className="h-full border-0 p-0 text-xs font-extrabold w-full bg-transparent focus:ring-0 shadow-none">
                                  <SelectValue placeholder="Status: All" />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl">
                                  <SelectItem value="all">Status: All Seats</SelectItem>
                                  <SelectItem value="free">Available / Free</SelectItem>
                                  <SelectItem value="occupied">Occupied (All)</SelectItem>
                                  <SelectItem value="partially_booked">Partially Occupied</SelectItem>
                                  {(() => {
                                    const op = getLibraryOperatingHours(library);
                                    return (
                                      <SelectItem value="fully_occupied">Fully Occupied ({op.totalHours}h)</SelectItem>
                                    );
                                  })()}
                                  <SelectItem value="reserved">Reserved</SelectItem>
                                  <SelectItem value="maintenance">Maintenance</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Time Slot Filter */}
                            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 h-11 lg:w-36">
                              <Clock className="w-3.5 h-3.5 text-primary shrink-0 mr-1.5" />
                              <Select value={seatLayoutSlotStartTime} onValueChange={(val) => setSeatLayoutSlotStartTime(val || '')}>
                                <SelectTrigger className="h-full border-0 p-0 text-xs font-extrabold w-full bg-transparent focus:ring-0 shadow-none">
                                  <SelectValue placeholder="Time: Any" />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl max-h-60">
                                  <SelectItem value="all">Time: Any Slot</SelectItem>
                                  {generateTimeOptions().map(time => (
                                    <SelectItem key={time} value={time}>{time}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Duration Filter */}
                            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 h-11 lg:w-36">
                              <Select value={seatLayoutPlanDuration.toString()} onValueChange={(v) => setSeatLayoutPlanDuration(parseInt(v || '0', 10))}>
                                <SelectTrigger className="h-full border-0 p-0 text-xs font-extrabold w-full bg-transparent focus:ring-0 shadow-none">
                                  <SelectValue placeholder="Duration: Any">
                                    {seatLayoutPlanDuration === 0 ? "Duration: Any" : `${seatLayoutPlanDuration} Hours`}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent className="rounded-xl">
                                  <SelectItem value="0">Duration: Any</SelectItem>
                                  <SelectItem value="4">4 Hours</SelectItem>
                                  <SelectItem value="6">6 Hours</SelectItem>
                                  <SelectItem value="8">8 Hours</SelectItem>
                                  <SelectItem value="10">10 Hours</SelectItem>
                                  <SelectItem value="12">12 Hours</SelectItem>
                                  {(() => {
                                    const op = getLibraryOperatingHours(library);
                                    if (op.totalHours !== 12 && op.totalHours !== 4 && op.totalHours !== 6 && op.totalHours !== 8 && op.totalHours !== 10) {
                                      return (
                                        <SelectItem value={op.totalHours.toString()}>{op.totalHours} Hours (Shift)</SelectItem>
                                      );
                                    }
                                    return null;
                                  })()}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Reset Filters Button */}
                            {(seatFilterStatus !== 'all' || seatSearchQuery !== '' || (seatLayoutSlotStartTime !== '' && seatLayoutSlotStartTime !== 'all') || seatLayoutPlanDuration !== 0) ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={handleResetFilters}
                                className="h-11 px-3 text-xs font-black rounded-xl gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-100 transition-all cursor-pointer shadow-2xs w-full lg:w-auto shrink-0"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-slate-500 shrink-0" /> Reset
                              </Button>
                            ) : (
                              <div className="hidden sm:block lg:hidden" />
                            )}
                          </div>
                        </div>

                        {/* Action Buttons: Subtle Edit Layout & Save Layout */}
                        <div className="flex items-center gap-2.5 pt-1 border-t border-slate-100/80">
                          {seatMode === 'edit' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                if (hasUnsavedChanges) {
                                  setIsDiscardConfirmOpen(true);
                                } else {
                                  setSeatMode('view');
                                }
                              }}
                              className="flex-1 lg:flex-initial lg:px-5 h-11 text-xs font-extrabold rounded-xl gap-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 cursor-pointer transition-all shadow-2xs"
                            >
                              <span className="relative flex h-2.5 w-2.5 shrink-0">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
                              </span>
                              <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" />
                              <span>Exit Edit Mode</span>
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSeatMode('edit');
                                setIsSeatFiltersOpen(true);
                              }}
                              className="flex-1 lg:flex-initial lg:px-5 h-11 text-xs font-extrabold rounded-xl gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border-slate-300 cursor-pointer transition-all shadow-2xs"
                            >
                              <Pencil className="w-4 h-4 text-indigo-600 shrink-0" /> Edit Layout
                            </Button>
                          )}

                          <Button
                            size="sm"
                            onClick={handleSaveSeatLayout}
                            disabled={isSubmitting || !hasUnsavedChanges}
                            className={cn(
                              "flex-1 lg:flex-initial lg:px-6 h-11 text-xs font-black rounded-xl gap-1.5 transition-all cursor-pointer shadow-xs",
                              hasUnsavedChanges 
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white ring-2 ring-emerald-500/30" 
                                : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-70 shadow-none"
                            )}
                          >
                            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Save className="w-4 h-4 shrink-0" />} Save Layout
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Edit Seat Layout & Settings Dialog */}
                  <Dialog open={isSeatFiltersOpen} onOpenChange={setIsSeatFiltersOpen}>
                    <DialogContent className="sm:max-w-md rounded-2xl p-6 bg-white shadow-2xl border border-slate-100">
                      <DialogHeader>
                        <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2">
                          <Pencil className="w-5 h-5 text-emerald-600" /> Edit Seat Layout & Settings
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 font-medium">
                          Customize grid rows, columns, seat shapes, sizes, and layout options.
                        </DialogDescription>
                      </DialogHeader>

                      <div className="space-y-4 py-4">
                        {/* Rows Stepper */}
                        <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 p-3 rounded-xl">
                          <div>
                            <span className="text-xs font-bold text-slate-800 block">Grid Rows</span>
                            <span className="text-[10px] font-medium text-slate-500">Number of rows in layout</span>
                          </div>
                          <div className="flex items-center gap-2 bg-white border border-slate-200 px-2 py-1.5 rounded-xl shadow-2xs">
                            <button 
                              type="button" 
                              onClick={() => {
                                const total = library?.totalSeats || 50;
                                const minRowsNeeded = Math.ceil(total / seatCols);
                                if (seatRows <= minRowsNeeded) {
                                  toast.error(`Cannot reduce rows below ${minRowsNeeded}: grid must fit all ${total} allocated seats.`);
                                  return;
                                }
                                setSeatRows(r => Math.max(minRowsNeeded, r - 1));
                              }}
                              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs cursor-pointer"
                            >
                              -
                            </button>
                            <span className="font-black text-slate-900 w-6 text-center text-sm">{seatRows}</span>
                            <button 
                              type="button" 
                              onClick={() => setSeatRows(r => Math.min(26, r + 1))}
                              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Columns Stepper */}
                        <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 p-3 rounded-xl">
                          <div>
                            <span className="text-xs font-bold text-slate-800 block">Grid Columns</span>
                            <span className="text-[10px] font-medium text-slate-500">Number of columns per row</span>
                          </div>
                          <div className="flex items-center gap-2 bg-white border border-slate-200 px-2 py-1.5 rounded-xl shadow-2xs">
                            <button 
                              type="button" 
                              onClick={() => {
                                const total = library?.totalSeats || 50;
                                const minColsNeeded = Math.ceil(total / seatRows);
                                if (seatCols <= minColsNeeded) {
                                  toast.error(`Cannot reduce columns below ${minColsNeeded}: grid must fit all ${total} allocated seats.`);
                                  return;
                                }
                                setSeatCols(c => Math.max(minColsNeeded, c - 1));
                              }}
                              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs cursor-pointer"
                            >
                              -
                            </button>
                            <span className="font-black text-slate-900 w-6 text-center text-sm">{seatCols}</span>
                            <button 
                              type="button" 
                              onClick={() => setSeatCols(c => Math.min(20, c + 1))}
                              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Seat Shape */}
                        <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 p-3 rounded-xl">
                          <div>
                            <span className="text-xs font-bold text-slate-800 block">Seat Shape</span>
                            <span className="text-[10px] font-medium text-slate-500">Visual style of seat boxes</span>
                          </div>
                          <Select value={seatShape} onValueChange={(v: any) => setSeatShape(v)}>
                            <SelectTrigger className="h-9 text-xs rounded-xl border-slate-200 bg-white font-bold w-32 shadow-2xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="seat" className="text-xs font-medium">Seat Icon</SelectItem>
                              <SelectItem value="square" className="text-xs font-medium">Square</SelectItem>
                              <SelectItem value="desk" className="text-xs font-medium">Desk</SelectItem>
                              <SelectItem value="pill" className="text-xs font-medium">Compact Pill</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Seat Size */}
                        <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 p-3 rounded-xl">
                          <div>
                            <span className="text-xs font-bold text-slate-800 block">Seat Size</span>
                            <span className="text-[10px] font-medium text-slate-500">Compact or spacious boxes</span>
                          </div>
                          <Select value={seatSize} onValueChange={(v: any) => setSeatSize(v)}>
                            <SelectTrigger className="h-9 text-xs rounded-xl border-slate-200 bg-white font-bold w-32 shadow-2xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="sm" className="text-xs font-medium">Small</SelectItem>
                              <SelectItem value="md" className="text-xs font-medium">Medium</SelectItem>
                              <SelectItem value="lg" className="text-xs font-medium">Large</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Actions: Auto Arrange & Reset */}
                        <div className="flex items-center gap-3 pt-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={autoArrangeSeats}
                            className="flex-1 h-10 text-xs font-bold rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs cursor-pointer"
                          >
                            Auto Arrange
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleResetSeatLayout}
                            className="flex-1 h-10 text-xs font-bold rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-red-600 hover:text-red-700 shadow-2xs cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reset Layout
                          </Button>
                        </div>
                      </div>

                      <DialogFooter className="border-t border-slate-100 pt-4 flex gap-2">
                        <Button
                          className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-sm cursor-pointer"
                          onClick={() => setIsSeatFiltersOpen(false)}
                        >
                          Apply & Done
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>

                  <Card className="border-none shadow-xl bg-white overflow-hidden">

                    {/* Floor Plan Matrix Grid */}
                    <CardContent className="p-6 overflow-x-auto">
                      <div className="min-w-[600px]">
                        {/* Column Header Index Row */}
                        <div className="flex items-center gap-2 mb-2 pl-8">
                          {Array.from({ length: seatCols }).map((_, colIdx) => (
                            <div key={colIdx} className="flex-1 text-center text-xs font-extrabold text-slate-400">
                              {colIdx + 1}
                            </div>
                          ))}
                        </div>

                        {/* Grid Rows */}
                        <div className="space-y-2">
                          {Array.from({ length: seatRows }).map((_, rowIdx) => {
                            const rowLetter = String.fromCharCode(65 + rowIdx);
                            return (
                              <div key={rowIdx} className="flex items-center gap-2">
                                {/* Left Row Header Label */}
                                <div className="w-6 text-center text-xs font-black text-slate-700">
                                  {rowLetter}
                                </div>

                                {/* Row Cells */}
                                <div 
                                  className="flex-1 grid gap-2"
                                  style={{
                                    gridTemplateColumns: `repeat(${seatCols}, minmax(0, 1fr))`
                                  }}
                                >
                                  {Array.from({ length: seatCols }).map((_, colIdx) => {
                                    const cellKey = `${rowIdx}-${colIdx}`;
                                    const seatNum = seatMatrixMap[cellKey];

                                    if (seatNum !== undefined) {
                                      const operatingInfo = getLibraryOperatingHours(library);
                                      const activeSeatStudents = students.filter(s => s.seatNumber === seatNum && isStudentTrulyActive(s));
                                      
                                      let computedStatus: 'free' | 'partially_booked' | 'fully_occupied' | 'reserved' | 'maintenance' = 'free';

                                      if (seatOverrides[seatNum]?.status === 'reserved') {
                                        computedStatus = 'reserved';
                                      } else if (seatOverrides[seatNum]?.status === 'maintenance') {
                                        computedStatus = 'maintenance';
                                      } else if (seatLayoutPlanDuration > 0 || (seatLayoutSlotStartTime && seatLayoutSlotStartTime !== 'all')) {
                                        const isAvailable = checkSeatAvailability(seatNum, students, seatLayoutPlanDuration, seatLayoutSlotStartTime, undefined, operatingInfo);
                                        if (!isAvailable) {
                                          computedStatus = 'fully_occupied';
                                        } else {
                                          computedStatus = 'free';
                                        }
                                      } else {
                                        const occupiedHours = getSeatOccupiedHours(seatNum, students, operatingInfo);
                                        if (occupiedHours >= operatingInfo.totalHours) {
                                          computedStatus = 'fully_occupied';
                                        } else if (occupiedHours > 0) {
                                          computedStatus = 'partially_booked';
                                        } else {
                                          computedStatus = 'free';
                                        }
                                      }

                                      const displayNum = seatOverrides[seatNum]?.customLabel || seatNum.toString();

                                      // Check if matching current seat filter status
                                      let matchesStatus = true;
                                      if (seatFilterStatus === 'free') matchesStatus = computedStatus === 'free';
                                      else if (seatFilterStatus === 'occupied') matchesStatus = (computedStatus === 'partially_booked' || computedStatus === 'fully_occupied');
                                      else if (seatFilterStatus === 'partially_booked') matchesStatus = computedStatus === 'partially_booked';
                                      else if (seatFilterStatus === 'fully_occupied') matchesStatus = computedStatus === 'fully_occupied';
                                      else if (seatFilterStatus === 'reserved') matchesStatus = computedStatus === 'reserved';
                                      else if (seatFilterStatus === 'maintenance') matchesStatus = computedStatus === 'maintenance';

                                      // Check if matching search query
                                      const query = (debouncedSeatSearchQuery || seatSearchQuery).trim().toLowerCase();
                                      let matchesSearch = true;
                                      if (query) {
                                        matchesSearch = displayNum.toLowerCase().includes(query) || 
                                                        seatNum.toString() === query || 
                                                        activeSeatStudents.some(s => (s.name || '').toLowerCase().includes(query) || s.phone?.includes(query));
                                      }

                                      const isFilteredIn = matchesStatus && matchesSearch;

                                      // Seat Color Logic:
                                      // 🟢 Green -> Seat completely empty & available (0h booked)
                                      // 🟡 / 🟠 Yellow / Orange -> Seat partially booked (4h, 6h, 8h, 10h, 12h, 16h)
                                      // 🔴 Red -> Seat booked for full shift duration (Fully Occupied)
                                      let statusStyle = "bg-emerald-50/90 border-emerald-400 text-emerald-800 hover:bg-emerald-100 shadow-2xs";
                                      if (computedStatus === 'partially_booked') {
                                        statusStyle = "bg-amber-100/90 border-amber-400 text-amber-900 hover:bg-amber-200/90 shadow-2xs font-bold";
                                      } else if (computedStatus === 'fully_occupied') {
                                        statusStyle = "bg-rose-100/90 border-rose-400 text-rose-950 hover:bg-rose-200/90 shadow-2xs font-bold";
                                      } else if (computedStatus === 'reserved') {
                                        statusStyle = "bg-purple-100/90 border-purple-400 text-purple-900 hover:bg-purple-200/90 shadow-2xs";
                                      } else if (computedStatus === 'maintenance') {
                                        statusStyle = "bg-slate-100 border-slate-300 text-slate-500 hover:bg-slate-200";
                                      }

                                      let sizeClasses = "h-14 py-1.5";
                                      if (seatSize === 'sm') sizeClasses = "h-11 py-1 text-[10px]";
                                      if (seatSize === 'lg') sizeClasses = "h-16 py-2 text-sm";

                                      const isSelectedSeat = selectedSeatNum === seatNum;

                                      return (
                                        <motion.div
                                          key={cellKey}
                                          whileHover={isFilteredIn ? { scale: 1.04 } : undefined}
                                          whileTap={isFilteredIn ? { scale: 0.96 } : undefined}
                                          draggable={true}
                                          onDragStart={() => setDraggedCellKey(cellKey)}
                                          onDragOver={(e) => e.preventDefault()}
                                          onDrop={() => draggedCellKey && handleDropSeatOnCell(draggedCellKey, cellKey)}
                                          onClick={() => {
                                            setSelectedSeatNum(seatNum);
                                          }}
                                          className={cn(
                                            "relative rounded-2xl border-2 flex flex-col items-center justify-center cursor-pointer transition-all shadow-2xs select-none",
                                            statusStyle,
                                            sizeClasses,
                                            isSelectedSeat && "border-dashed border-blue-600 ring-2 ring-blue-500/50 scale-105 z-10 shadow-md",
                                            !isFilteredIn && "opacity-20 grayscale pointer-events-none shadow-none border-slate-200 bg-slate-50 text-slate-300",
                                            isFilteredIn && seatFilterStatus !== 'all' && "ring-2 ring-purple-600/70 shadow-md scale-102",
                                            draggedCellKey === cellKey && "opacity-40 border-dashed border-primary"
                                          )}
                                        >
                                          {/* Seat Icon / Shape */}
                                          <div className="flex items-center justify-center">
                                            {computedStatus === 'maintenance' ? (
                                              <X className="w-4 h-4 opacity-70" />
                                            ) : seatShape === 'square' ? (
                                              <div className="w-3.5 h-3.5 rounded-sm bg-current opacity-80" />
                                            ) : seatShape === 'pill' ? (
                                              <div className="w-4 h-2 rounded-full bg-current opacity-80" />
                                            ) : (
                                              <Armchair className="w-4 h-4" />
                                            )}
                                          </div>

                                          {/* Seat Number */}
                                          <span className="font-black text-xs mt-0.5 leading-none">
                                            {displayNum}
                                          </span>

                                          {activeSeatStudents.length > 0 && (
                                            <span className="text-[8px] font-extrabold truncate max-w-[95%] opacity-90 mt-0.5 px-0.5">
                                              {(activeSeatStudents[0].name || 'Unknown').split(' ')[0]} {activeSeatStudents.length > 1 ? `+${activeSeatStudents.length - 1}` : ''}
                                            </span>
                                          )}
                                        </motion.div>
                                      );
                                    }

                                    // Empty Cell
                                    return (
                                      <div
                                        key={cellKey}
                                        onDragOver={(e) => e.preventDefault()}
                                        onDrop={() => draggedCellKey && handleDropSeatOnCell(draggedCellKey, cellKey)}
                                        className="h-14 rounded-xl border-2 border-dashed border-slate-200/80 flex items-center justify-center transition-all hover:border-emerald-400 hover:bg-emerald-50/40 text-slate-300"
                                      >
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      
                    </CardContent>
                  </Card>
                </div>

                {/* Right Sidebar Area */}
                <div className="lg:col-span-4 xl:col-span-3 space-y-4">
                  {/* 1. Seat Status Legend Panel */}
                  <Card className="border-none shadow-md bg-white">
                    <CardHeader className="p-4 pb-2 border-b border-slate-100">
                      <CardTitle className="text-xs font-black text-slate-900 uppercase tracking-wider">
                        Seat Status Legend
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-700 flex items-center justify-center shrink-0">
                          <Armchair className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-emerald-800 flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Green (Available)
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">Seat is completely vacant all day</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-100/90 border border-amber-400 text-amber-800 flex items-center justify-center shrink-0">
                          <Armchair className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-amber-900 flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-amber-500" /> Yellow / Orange (Partial)
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">Booked for partial hours (vacant slots remaining)</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-rose-100/90 border border-rose-400 text-rose-800 flex items-center justify-center shrink-0">
                          <Armchair className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-rose-900 flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-rose-500" /> Red (Full Shift)
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">
                            Booked for full operating duration ({(() => { const op = getLibraryOperatingHours(library); return `${op.totalHours}h`; })()}) (Fully Occupied)
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-purple-100 border border-purple-300 text-purple-700 flex items-center justify-center shrink-0">
                          <Armchair className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-purple-800 flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-purple-500" /> Purple (Reserved)
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">Reserved seat (blocked for normal booking)</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-300 text-slate-500 flex items-center justify-center shrink-0">
                          <Armchair className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-slate-700">Maintenance</p>
                          <p className="text-[10px] font-semibold text-slate-500">Temporarily out of service</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* 2. Quota & Guidelines Card */}
                  <Card className="border-none shadow-md bg-emerald-50/60 border-emerald-100">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs mb-2">
                        <Info className="w-4 h-4 text-emerald-600" /> Rearrangement Rules
                      </div>
                      <ul className="text-xs text-slate-700 font-medium space-y-1.5 list-disc pl-4">
                        <li>Drag & drop seats to rearrange their physical positions.</li>
                        <li>Click any seat to customize custom labels or status.</li>
                        <li>Seat quota limit ({library?.totalSeats || 50} licensed seats) is strictly locked.</li>
                      </ul>
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* Edit Seat Modal */}
              <Dialog open={editingSeatItem !== null} onOpenChange={open => !open && setEditingSeatItem(null)}>
                <DialogContent className="rounded-3xl max-w-sm p-6">
                  <DialogHeader>
                    <DialogTitle className="text-base font-black text-slate-900">
                      Customize Seat #{editingSeatItem?.seatNum}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-500 font-medium">
                      Update custom seat code label or toggle operational status.
                    </DialogDescription>
                  </DialogHeader>

                  {editingSeatItem && (
                    <div className="space-y-4 py-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Seat Custom Label / Code</Label>
                        <Input
                          value={editingSeatItem.label}
                          onChange={e => setEditingSeatItem({ ...editingSeatItem, label: e.target.value })}
                          placeholder="e.g. A-12 or 101"
                          className="rounded-xl h-10 text-xs font-bold"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Status Override</Label>
                        <Select
                          value={editingSeatItem.status}
                          onValueChange={(val: any) => setEditingSeatItem({ ...editingSeatItem, status: val })}
                        >
                          <SelectTrigger className="h-10 text-xs font-bold rounded-xl border-slate-200">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl">
                            <SelectItem value="free" className="text-xs font-semibold">🟢 Available</SelectItem>
                            <SelectItem value="reserved" className="text-xs font-semibold">🟣 Reserved</SelectItem>
                            <SelectItem value="maintenance" className="text-xs font-semibold">🩶 Maintenance</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex items-center gap-2 pt-2">
                        <Button
                          variant="outline"
                          onClick={() => setEditingSeatItem(null)}
                          className="flex-1 h-10 rounded-xl text-xs font-bold text-slate-600 border-slate-200 hover:bg-slate-50"
                        >
                          Cancel
                        </Button>

                        <Button
                          onClick={() => {
                            setSeatOverrides(prev => ({
                              ...prev,
                              [editingSeatItem.seatNum]: {
                                status: editingSeatItem.status,
                                customLabel: editingSeatItem.label
                              }
                            }));
                            setEditingSeatItem(null);
                            toast.success("Seat configuration updated!");
                          }}
                          className="flex-1 h-10 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white"
                        >
                          Apply Changes
                        </Button>
                      </div>
                    </div>
                  )}
                </DialogContent>
              </Dialog>

              {/* Discard Unsaved Changes Confirmation Dialog */}
              <Dialog open={isDiscardConfirmOpen} onOpenChange={setIsDiscardConfirmOpen}>
                <DialogContent className="sm:max-w-md rounded-2xl p-6 bg-white shadow-2xl border border-slate-100">
                  <DialogHeader>
                    <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                      Unsaved Layout Changes
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-600 font-medium pt-1">
                      You have unsaved layout changes. Do you want to discard them?
                    </DialogDescription>
                  </DialogHeader>

                  <div className="flex items-center gap-3 pt-4 justify-end">
                    <Button
                      variant="outline"
                      onClick={() => setIsDiscardConfirmOpen(false)}
                      className="h-9 px-4 rounded-xl text-xs font-bold text-slate-700 border-slate-200 hover:bg-slate-50"
                    >
                      Continue Editing
                    </Button>

                    <Button
                      onClick={discardUnsavedChanges}
                      className="h-9 px-4 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
                    >
                      Discard Changes
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Seat Inspector Dialog */}
              <Dialog open={selectedSeatNum !== null} onOpenChange={open => !open && setSelectedSeatNum(null)}>
                <DialogContent className="rounded-3xl max-w-lg p-0 overflow-hidden max-h-[88vh] flex flex-col [&>button]:hidden shadow-2xl border-none">
                  {(() => {
                    if (!selectedSeatNum) return null;
                    const operatingInfo = getLibraryOperatingHours(library);
                    const availablePlans = getAvailablePlanDurations(operatingInfo);
                    const activeSeatStudents = students.filter(s => s.seatNumber === selectedSeatNum && isStudentTrulyActive(s));
                    const isOccupied = activeSeatStudents.length > 0;
                    const scheduleBlocks = getSeatScheduleBlocks(selectedSeatNum, activeSeatStudents, operatingInfo);

                    const generatedSlots = generateSmartSlots(inspectorDuration, operatingInfo, activeSeatStudents);
                    const slotAvailabilities = generatedSlots.map(slot => {
                      const slotDurationHours = Math.round((slot.endMin - slot.startMin) / 60);
                      return checkSeatAvailability(selectedSeatNum, students, slotDurationHours, slot.startStr, undefined, operatingInfo);
                    });
                    const recommendedIdx = getRecommendedSlotIndex(generatedSlots, slotAvailabilities);

                    return (
                      <div className="flex flex-col h-full overflow-hidden bg-slate-50/50">
                        {/* Header */}
                        <div className="p-3.5 px-4.5 bg-slate-900 text-white relative flex items-center justify-between shrink-0 shadow-sm">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-black text-base border border-white/20 shadow-inner shrink-0">
                              #{selectedSeatNum}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-black text-base text-white tracking-tight truncate">
                                Seat #{seatOverrides[selectedSeatNum]?.customLabel || selectedSeatNum}
                              </h3>
                              <p className="text-xs text-white/80 font-semibold flex items-center gap-1.5 mt-0.5">
                                {isOccupied ? (
                                  <>
                                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block shrink-0" />
                                    Occupied
                                  </>
                                ) : (
                                  <>
                                    <span className="w-2 h-2 rounded-full bg-emerald-300 inline-block shrink-0" />
                                    Available
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Top-Right Compact Close Button */}
                          <button
                            type="button"
                            onClick={() => setSelectedSeatNum(null)}
                            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white border border-white/20 flex items-center justify-center transition-all shrink-0 cursor-pointer ml-2"
                            title="Close Inspector (ESC)"
                          >
                            <X className="w-4 h-4 text-white" />
                          </button>
                        </div>

                        {/* Scrollable Content Body */}
                        <div className="p-4 space-y-4 overflow-y-auto max-h-[calc(88vh-110px)]">
                          {/* Operational Status Override Control */}
                          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                            <div>
                              <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">Operational Status</span>
                              <span className="text-xs font-extrabold text-slate-800">
                                {seatOverrides[selectedSeatNum]?.status === 'reserved' && '🟣 Reserved Seat'}
                                {seatOverrides[selectedSeatNum]?.status === 'maintenance' && '🩶 Under Maintenance'}
                                {(!seatOverrides[selectedSeatNum]?.status || seatOverrides[selectedSeatNum]?.status === 'free') && '🟢 Available for Allocation'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSeatOverrides(prev => ({
                                    ...prev,
                                    [selectedSeatNum]: { ...prev[selectedSeatNum], status: 'free' }
                                  }));
                                  toast.success(`Seat #${selectedSeatNum} marked as Available`);
                                }}
                                className={cn(
                                  "px-2.5 py-1 rounded-xl text-xs font-black border cursor-pointer transition-all",
                                  (!seatOverrides[selectedSeatNum]?.status || seatOverrides[selectedSeatNum]?.status === 'free')
                                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                    : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                                )}
                              >
                                Available
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSeatOverrides(prev => ({
                                    ...prev,
                                    [selectedSeatNum]: { ...prev[selectedSeatNum], status: 'reserved' }
                                  }));
                                  toast.success(`Seat #${selectedSeatNum} marked as Reserved`);
                                }}
                                className={cn(
                                  "px-2.5 py-1 rounded-xl text-xs font-black border cursor-pointer transition-all",
                                  seatOverrides[selectedSeatNum]?.status === 'reserved'
                                    ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                                    : "bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100"
                                )}
                              >
                                Reserved
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSeatOverrides(prev => ({
                                    ...prev,
                                    [selectedSeatNum]: { ...prev[selectedSeatNum], status: 'maintenance' }
                                  }));
                                  toast.success(`Seat #${selectedSeatNum} marked as Maintenance`);
                                }}
                                className={cn(
                                  "px-2.5 py-1 rounded-xl text-xs font-black border cursor-pointer transition-all",
                                  seatOverrides[selectedSeatNum]?.status === 'maintenance'
                                    ? "bg-slate-700 text-white border-slate-700 shadow-xs"
                                    : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
                                )}
                              >
                                Maintenance
                              </button>
                            </div>
                          </div>

                          {/* Step 1: Select Plan Duration */}
                          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 space-y-2.5 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <label className="text-[11px] font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Step 1: Select Plan Duration
                              </label>
                              <Badge variant="outline" className="text-[10px] font-extrabold border-emerald-200 text-emerald-700 bg-emerald-50">
                                Auto Slot Generation
                              </Badge>
                            </div>

                             <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                              {availablePlans.map(plan => {
                                const isSelected = inspectorDuration === plan.hours;
                                return (
                                  <button
                                    key={plan.hours}
                                    type="button"
                                    onClick={() => {
                                      setInspectorDuration(plan.hours);
                                      setSeatLayoutPlanDuration(plan.hours);
                                    }}
                                    className={cn(
                                      "py-2 px-1 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center cursor-pointer border",
                                      isSelected
                                        ? "bg-slate-900 text-white border-slate-900 shadow-xs ring-2 ring-slate-900/20 scale-[1.02]"
                                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
                                    )}
                                  >
                                    <span className="text-xs font-black">{plan.label}</span>
                                    <span className="text-[9px] font-medium opacity-75">{plan.sublabel}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Step 2: Generated Smart Slot Cards */}
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between px-0.5">
                              <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-primary" /> Step 2: Available Slots ({inspectorDuration} Hours)
                              </h4>
                              <span className="text-[10px] font-bold text-slate-400">
                                {generatedSlots.length} Slots Generated
                              </span>
                            </div>

                            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-0.5">
                              {generatedSlots.length === 0 ? (
                                <div className="p-4.5 rounded-2xl bg-amber-50/90 border border-amber-200 text-center space-y-1 shadow-2xs">
                                  <div className="flex items-center justify-center gap-1.5 text-xs font-black text-amber-900">
                                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                    <span>No Available Slot ({inspectorDuration} Hours)</span>
                                  </div>
                                  <p className="text-[11px] font-medium text-amber-800/80">
                                    No continuous {inspectorDuration}-hour free gap exists on the timeline for this seat.
                                  </p>
                                </div>
                              ) : (
                                generatedSlots.map((slot, idx) => {
                                const isAvailable = slotAvailabilities[idx];
                                const isRecommended = idx === recommendedIdx;

                                const overlappingStudents = activeSeatStudents.filter(s => {
                                  const sStart = s.slotStartTime || '08:00 AM';
                                  const sDur = getStudentActualDuration(s);
                                  const sEnd = calculateEndTime(sStart, sDur);
                                  if (sDur >= operatingInfo.totalHours) return true;
                                  return checkTimeSlotOverlap(slot.startStr, slot.endStr, sStart, sEnd);
                                });

                                const bookedByName = overlappingStudents.length > 0 
                                  ? overlappingStudents.map(s => s.name).join(', ') 
                                  : '';

                                return (
                                  <div
                                    key={idx}
                                    className={cn(
                                      "p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 shadow-2xs",
                                      isAvailable
                                        ? isRecommended
                                          ? "bg-emerald-50/90 border-emerald-400/90 ring-2 ring-emerald-500/20"
                                          : "bg-white border-slate-200/90 hover:border-emerald-300"
                                        : "bg-rose-50/40 border-rose-200/80"
                                    )}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div
                                        className={cn(
                                          "w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 border shadow-2xs",
                                          isAvailable
                                            ? "bg-emerald-100/90 text-emerald-800 border-emerald-200"
                                            : "bg-rose-100/90 text-rose-800 border-rose-200"
                                        )}
                                      >
                                        {inspectorDuration}H
                                      </div>
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="font-extrabold text-xs text-slate-900">
                                            {slot.startStr} – {slot.endStr}
                                          </span>
                                          {isRecommended && isAvailable && (
                                            <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-black px-1.5 py-0.5 rounded-full flex items-center gap-0.5 shrink-0">
                                              <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" /> Recommended
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[11px] font-semibold truncate flex items-center gap-1">
                                          {isAvailable ? (
                                            <span className="text-emerald-600 font-bold flex items-center gap-1">
                                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Available
                                            </span>
                                          ) : (
                                            <span className="text-rose-600 font-bold flex items-center gap-1">
                                              <XCircle className="w-3.5 h-3.5 text-rose-500" /> Occupied {bookedByName ? `• Booked by ${bookedByName}` : ''}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Action Button */}
                                    <Button
                                      disabled={!isAvailable}
                                      size="sm"
                                      onClick={() => {
                                        const targetNum = selectedSeatNum;
                                        const dur = inspectorDuration;
                                        const sTime = slot.startStr;
                                        const eTime = slot.endStr;

                                        setSelectedSeatNum(null);
                                        setNewStudent(prev => ({
                                          ...prev,
                                          seatNumber: targetNum,
                                          studyDuration: dur,
                                          planDuration: `${dur}h`,
                                          slotStartTime: sTime,
                                          slotEndTime: eTime
                                        }));
                                        setAddStudentStep(1);
                                        setIsAddingStudent(true);
                                        toast.info(`Pre-filled Seat #${targetNum} for ${dur} Hours (${sTime} - ${eTime})`);
                                      }}
                                      className={cn(
                                        "rounded-xl font-bold text-xs px-3.5 h-9 shrink-0 transition-all cursor-pointer",
                                        isAvailable
                                          ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs active:scale-95"
                                          : "bg-slate-200 text-slate-400 cursor-not-allowed border-none shadow-none"
                                      )}
                                    >
                                      {isAvailable ? (
                                        <>
                                          <UserPlus className="w-3.5 h-3.5 mr-1" /> Book Now
                                        </>
                                      ) : (
                                        "Occupied"
                                      )}
                                    </Button>
                                  </div>
                                );
                              })
                              )}
                            </div>
                          </div>

                          {/* Seat Occupancy Timeline Visualization */}
                          <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 space-y-3 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-primary" /> Seat Occupancy Timeline
                              </h4>
                              <span className="text-[10px] font-bold text-slate-400">
                                {operatingInfo.is24Hours ? '24-Hour View' : `${operatingInfo.openTime} – ${operatingInfo.closeTime}`}
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-400 px-0.5">
                                <span>{operatingInfo.openTime}</span>
                                {!operatingInfo.is24Hours && (
                                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                                    Shift ({operatingInfo.totalHours}H)
                                  </span>
                                )}
                                <span>{operatingInfo.closeTime}</span>
                              </div>
                              <div className="h-7 w-full rounded-xl bg-slate-100 border border-slate-200/90 overflow-hidden flex p-0.5 gap-0.5">
                                {scheduleBlocks.map((block, idx) => {
                                  const isFree = block.occupant === 'Free';
                                  const durationMins = block.endHourMin - block.startHourMin;
                                  const totalSpanMins = operatingInfo.closeMinutes - operatingInfo.openMinutes;
                                  const pct = (durationMins / (totalSpanMins || 1440)) * 100;
                                  const startDisplay = formatMinuteToTimeStr(block.startHourMin);
                                  const endDisplay = formatMinuteToTimeStr(block.endHourMin);
                                  const durationHrs = Math.round((durationMins / 60) * 10) / 10;

                                  return (
                                    <div
                                      key={idx}
                                      style={{ width: `${pct}%` }}
                                      className={cn(
                                        "h-full rounded-lg flex items-center justify-center px-1 text-[10px] font-bold truncate transition-all relative group cursor-default",
                                        isFree 
                                          ? "bg-slate-100 text-slate-400 hover:bg-slate-200/70" 
                                          : "bg-slate-900 text-amber-300 font-extrabold shadow-2xs"
                                      )}
                                      title={`${block.occupant}: ${startDisplay} – ${endDisplay} (${durationHrs}h)`}
                                    >
                                      {durationHrs >= 1.5 ? (
                                        <span className="truncate">
                                          {isFree ? `Free (${durationHrs}h)` : block.occupant}
                                        </span>
                                      ) : null}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Footer */}
                        <div className="sticky bottom-0 z-10 bg-slate-50 border-t border-slate-200/80 p-3 px-4 flex items-center justify-between shrink-0">
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0" />
                            <span>Press</span>
                            <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono text-slate-600 shadow-2xs font-bold">
                              ESC
                            </kbd>
                            <span className="hidden sm:inline">or click outside to close</span>
                          </div>
                          <Button
                            onClick={() => setSelectedSeatNum(null)}
                            variant="outline"
                            size="sm"
                            className="h-9 px-3.5 rounded-xl font-extrabold text-xs border-slate-300 text-slate-700 hover:bg-slate-200/70 transition-all cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5 mr-1 text-slate-500" /> Close Inspector
                          </Button>
                        </div>
                      </div>
                    );
                  })()}
                </DialogContent>
              </Dialog>

              {/* Reassign Seat Modal */}
              <Dialog open={isSeatChangeOpen} onOpenChange={setIsSeatChangeOpen}>
                <DialogContent className="rounded-3xl max-w-sm">
                  <DialogHeader>
                    <DialogTitle className="text-base font-bold">Move Member to New Seat</DialogTitle>
                    <DialogDescription className="text-xs">
                      Select an available vacant seat to reassign this member.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4 py-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700">Select Available Seat</Label>
                      <Select 
                        value={newTargetSeatNum === 0 ? '' : newTargetSeatNum.toString()} 
                        onValueChange={(v: any) => setNewTargetSeatNum(parseInt(v))}
                      >
                        <SelectTrigger className="h-10 rounded-xl border-slate-200">
                          <SelectValue placeholder="Choose vacant seat..." />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl max-h-[220px]">
                          {Array.from({ length: library?.totalSeats || 0 }).map((_, i) => {
                            const sNum = i + 1;
                            const isOcc = students.some(s => s.seatNumber === sNum && isStudentTrulyActive(s));
                            if (isOcc) return null;
                            return (
                              <SelectItem key={sNum} value={sNum.toString()} className="font-medium text-xs">
                                Seat #{sNum} (Vacant)
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <DialogFooter>
                    <Button 
                      variant="ghost" 
                      onClick={() => setIsSeatChangeOpen(false)}
                      className="rounded-xl font-bold text-xs"
                    >
                      Cancel
                    </Button>

                    <Button
                      onClick={async () => {
                        if (!selectedSeatNum || !newTargetSeatNum) {
                          toast.error('Please select a valid vacant seat');
                          return;
                        }
                        const studentToMove = students.find(s => s.seatNumber === selectedSeatNum && isStudentTrulyActive(s));
                        if (!studentToMove) return;

                        const operatingInfo = getLibraryOperatingHours(library);
                        const sDur = getStudentActualDuration(studentToMove, operatingInfo);
                        const sStart = studentToMove.slotStartTime || operatingInfo.openTime;
                        const sEnd = studentToMove.slotEndTime || calculateEndTime(sStart, sDur);

                        const targetOccupied = students.some(
                          s => s.id !== studentToMove.id &&
                               isStudentTrulyActive(s) &&
                               s.seatNumber === newTargetSeatNum &&
                               checkTimeSlotOverlap(
                                 sStart,
                                 sEnd,
                                 s.slotStartTime || operatingInfo.openTime,
                                 s.slotEndTime || calculateEndTime(s.slotStartTime || operatingInfo.openTime, getStudentActualDuration(s, operatingInfo))
                               )
                        );
                        if (targetOccupied) {
                          toast.error(`Seat #${newTargetSeatNum} has an overlapping booking for this time slot (${sStart} - ${sEnd})!`);
                          setIsChangingSeatLoading(false);
                          return;
                        }

                        setIsChangingSeatLoading(true);
                        try {
                          await updateDoc(doc(db, 'students', studentToMove.id), {
                            seatNumber: newTargetSeatNum
                          });
                          await logAction('MOVE_SEAT', {
                            studentId: studentToMove.id,
                            studentName: studentToMove.name,
                            oldSeat: selectedSeatNum,
                            newSeat: newTargetSeatNum,
                            timeSlot: `${sStart} - ${sEnd}`
                          });
                          toast.success(`Member moved from Seat #${selectedSeatNum} to Seat #${newTargetSeatNum}`);
                          setIsSeatChangeOpen(false);
                          setSelectedSeatNum(null);
                        } catch(err: any) {
                          toast.error(getFriendlyErrorMessage(err) || 'Failed to move seat');
                        } finally {
                          setIsChangingSeatLoading(false);
                        }
                      }}
                      disabled={isChangingSeatLoading || !newTargetSeatNum}
                      className="rounded-xl font-bold text-xs bg-primary hover:bg-primary/90 text-white"
                    >
                      {isChangingSeatLoading && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                      Confirm Move
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </TabsContent>
            <TabsContent value="attendance" className="space-y-6">
          {overtimeStudents.length > 0 && (
            <Card className="border-danger/20 shadow-xl bg-danger/5 border-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-danger/10 rounded-xl">
                    <AlertTriangle className="h-5 w-5 text-danger" />
                  </div>
                  <div>
                    <CardTitle className="text-lg font-bold text-danger">Overtime / Limit Exceeded</CardTitle>
                    <CardDescription className="text-danger/70 font-medium">Members currently exceeding their daily hours</CardDescription>
                  </div>
                </div>
                <Badge className="bg-danger text-white border-none animate-pulse">
                  {overtimeStudents.length} Alert{overtimeStudents.length > 1 ? 's' : ''}
                </Badge>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-danger/10">
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80">Student Name</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80">Phone</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80">Plan Limit</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80">Actual Duration</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider text-danger/80 text-right">Exceeded By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {overtimeStudents.slice((overtimePage - 1) * overtimePageLimit, overtimePage * overtimePageLimit).map((ov) => (
                      <TableRow key={ov.id} className="border-danger/10 hover:bg-danger/10">
                        <TableCell className="font-bold text-slate-900">{ov.name}</TableCell>
                        <TableCell className="text-slate-600 text-xs">{ov.phone}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="rounded-lg text-[10px] uppercase font-bold border-danger/20 text-danger/70">
                            {ov.planDuration}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-bold text-slate-800">
                          {Math.floor(ov.actualDuration / 60)}h {ov.actualDuration % 60}m
                        </TableCell>
                        <TableCell className="text-right font-black text-danger">
                          +{Math.floor(ov.exceededMins / 60)}h {ov.exceededMins % 60}m
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {overtimeStudents.length > overtimePageLimit && (
                  <div className="flex justify-between items-center mt-4 pt-4 border-t border-danger/10">
                    <Button variant="ghost" size="sm" className="h-8 rounded-lg text-danger hover:bg-danger/10" disabled={overtimePage === 1} onClick={() => setOvertimePage(p => Math.max(1, p - 1))}>Previous</Button>
                    <span className="text-[10px] font-bold text-danger/60 uppercase">Page {overtimePage} of {Math.ceil(overtimeStudents.length / overtimePageLimit)}</span>
                    <Button variant="ghost" size="sm" className="h-8 rounded-lg text-danger hover:bg-danger/10" disabled={overtimePage === Math.ceil(overtimeStudents.length / overtimePageLimit)} onClick={() => setOvertimePage(p => Math.min(Math.ceil(overtimeStudents.length / overtimePageLimit), p + 1))}>Next</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4 w-full">
            <Input 
              placeholder="Search by student name..." 
              value={attendanceSearch}
              onChange={(e) => setAttendanceSearch(e.target.value)}
              className="w-full sm:max-w-xs rounded-xl h-11"
            />
            <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto sm:items-center sm:gap-3">
              <Input 
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="w-full sm:max-w-[150px] rounded-xl h-11"
              />
              <Select value={attendanceStatusFilter} onValueChange={(v: any) => setAttendanceStatusFilter(v)}>
                <SelectTrigger className="w-full sm:w-[150px] rounded-xl h-11">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" className="w-full sm:w-auto rounded-xl h-11 flex-shrink-0" onClick={() => {
              const doc = new jsPDF();
              autoTable(doc, {
                startY: 20,
                head: [['Student Name', 'Date', 'Status', 'Duration']],
                body: attendance.filter(log => {
                  const student = students.find(s => s.id === log.studentId);
                  const matchesSearch = (student?.name || '').toLowerCase().includes(attendanceSearch.toLowerCase());
                  const matchesStatus = attendanceStatusFilter === 'all' || log.status === attendanceStatusFilter;
                  const matchesDate = attendanceDate === '' || log.dateString === attendanceDate;
                  return matchesSearch && matchesStatus && matchesDate;
                }).map(log => {
                  const student = students.find(s => s.id === log.studentId);
                  return [
                    student?.name || 'Unknown',
                    log.dateString,
                    log.status,
                    log.durationMinutes ? formatDuration(log.durationMinutes) : 'N/A'
                  ];
                })
              });
              doc.save('Attendance_Report.pdf');
              toast.success('Attendance PDF downloaded!');
            }}>
              <FileText className="h-4 w-4 mr-2" /> Export PDF
            </Button>
          </div>

          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Attendance Logs</CardTitle>
              <CardDescription>Daily check-in/out records</CardDescription>
            </CardHeader>
            <CardContent>
              {(() => {
                const filteredAttendanceLogs = attendance.filter(log => {
                  const student = students.find(s => s.id === log.studentId);
                  const matchesSearch = (student?.name || '').toLowerCase().includes(attendanceSearch.toLowerCase()) ?? false;
                  const matchesStatus = attendanceStatusFilter === 'all' || log.status === attendanceStatusFilter;
                  const matchesDate = attendanceDate === '' || log.dateString === attendanceDate;
                  return matchesSearch && matchesStatus && matchesDate;
                }).sort((a, b) => {
                  const timeA = a.loginTime?.toMillis() || 0;
                  const timeB = b.loginTime?.toMillis() || 0;
                  return timeB - timeA;
                });

                return (
                  <>
                    {isMobile ? (
                  <div className="grid gap-3">
                    {paginate(filteredAttendanceLogs, attendancePage, attendancePageSize).map((log) => {
                      const student = students.find(s => s.id === log.studentId);
                      const loginDate = log.loginTime?.toDate?.() || null;
                      const logoutDate = log.logoutTime?.toDate?.() || null;
                    
                    return (
                      <div key={log.id} className="p-3.5 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="font-bold text-sm">{student?.name || 'Unknown'}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{loginDate ? format(loginDate, 'MMM dd, yyyy') : '...'}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              log.status === 'active' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-slate-50 text-slate-500 border-slate-200'
                            }`}>
                              {log.status === 'active' ? 'Active' : 'Completed'}
                            </Badge>
                            {log.status === 'active' && (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="h-6 text-[10px] rounded-lg"
                                onClick={async () => {
                                  try {
                                    const logoutTime = new Date();
                                    const loginTime = log.loginTime ? toJSDate(log.loginTime) : null;
                                    if (!loginTime) {
                                      toast.error('Login time not found');
                                      return;
                                    }
                                    const duration = differenceInMinutes(logoutTime, loginTime);
                                    await updateDoc(doc(db, 'attendance_logs', log.id), {
                                      logoutTime: logoutTime,
                                      status: 'completed',
                                      durationMinutes: duration
                                    });
                                    toast.success(`${student?.name || 'Student'} checked out successfully`);
                                  } catch (e) {
                                    toast.error('Failed to check-out');
                                  }
                                }}
                              >
                                Check-out
                              </Button>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs font-medium text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 mt-1">
                          <div className="flex flex-col px-2">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">In</span>
                            <span>{loginDate ? format(loginDate, 'hh:mm a') : '...'}</span>
                          </div>
                          <div className="w-px h-6 bg-slate-200" />
                          <div className="flex flex-col px-2">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Out</span>
                            <span>{logoutDate ? format(logoutDate, 'hh:mm a') : '--'}</span>
                          </div>
                          <div className="w-px h-6 bg-slate-200" />
                          <div className="flex flex-col px-2 text-right">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Duration</span>
                            <span>
                              {log.logoutTime ? (
                                formatDuration(log.durationMinutes || 0)
                              ) : loginDate ? (
                                `${formatDuration(differenceInMinutes(new Date(), loginDate))} (Live)`
                              ) : '--'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {filteredAttendanceLogs.length === 0 && <div className="text-center p-4 text-slate-500 text-sm">No attendance records found</div>}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Student</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Date</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Login</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Logout</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Duration</TableHead>
                      <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginate(filteredAttendanceLogs, attendancePage, attendancePageSize).map((log) => {
                      const student = students.find(s => s.id === log.studentId);
                      const loginDate = log.loginTime?.toDate?.() || null;
                      const logoutDate = log.logoutTime?.toDate?.() || null;
                      
                      return (
                        <TableRow key={log.id} className="border-slate-100 hover:bg-slate-50/50">
                          <TableCell className="font-bold text-slate-900">{student?.name || 'Unknown'}</TableCell>
                          <TableCell className="font-medium">{loginDate ? format(loginDate, 'MMM dd, yyyy') : '...'}</TableCell>
                          <TableCell className="text-slate-600">{loginDate ? format(loginDate, 'hh:mm a') : '...'}</TableCell>
                          <TableCell className="text-slate-600">{logoutDate ? format(logoutDate, 'hh:mm a') : '--'}</TableCell>
                          <TableCell className="text-slate-600">
                            {log.logoutTime ? (
                              formatDuration(log.durationMinutes || 0)
                            ) : loginDate ? (
                              <span className="flex items-center gap-1.5 text-primary font-bold">
                                <span className="flex h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                                {formatDuration(differenceInMinutes(new Date(), loginDate))}
                              </span>
                            ) : '--'}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                log.status === 'active' ? 'bg-primary-light text-primary border-primary/10' : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}>
                                {log.status === 'active' ? 'Active' : 'Completed'}
                              </Badge>
                              {log.status === 'active' && (
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="h-7 text-xs rounded-lg"
                                  onClick={async () => {
                                    try {
                                      const logoutTime = new Date();
                                      const loginTime = log.loginTime ? toJSDate(log.loginTime) : null;
                                      if (!loginTime) {
                                        toast.error('Login time not found');
                                        return;
                                      }
                                      const duration = differenceInMinutes(logoutTime, loginTime);
                                      await updateDoc(doc(db, 'attendance_logs', log.id), {
                                        logoutTime: logoutTime,
                                        status: 'completed',
                                        durationMinutes: duration
                                      });
                                      toast.success(`${student?.name || 'Student'} checked out successfully`);
                                    } catch (e) {
                                      toast.error('Failed to check-out');
                                    }
                                  }}
                                >
                                  Check-out
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {filteredAttendanceLogs.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-slate-500 font-medium">
                          No attendance records found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
              {filteredAttendanceLogs.length > 0 && (
                <Pagination
                  currentPage={attendancePage}
                  totalRecords={filteredAttendanceLogs.length}
                  pageSize={attendancePageSize}
                  onPageChange={setAttendancePage}
                  onPageSizeChange={(sz) => {
                    setAttendancePageSize(sz);
                    setAttendancePage(1);
                  }}
                />
              )}
              </>
              );
              })()}
            </CardContent>
          </Card>
        </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="inquiry_group">
          <Tabs value={inquirySubTab} defaultValue="inquiries" onValueChange={setInquirySubTab} className="w-full">
            {/* Mobile Collapsible Tabs */}
            <div className="md:hidden mb-6 w-full">
              <Button
                variant="outline"
                onClick={() => setExpandedTabs(prev => ({ ...prev, inquiries: !prev.inquiries }))}
                className="w-full justify-between h-12 rounded-xl bg-slate-100 border-none font-black text-slate-800 shadow-sm"
              >
                <span className="flex items-center gap-2">
                  {inquirySubTab === 'inquiries' ? <MessageSquare className="w-4 h-4 text-primary" /> : <Clock className="w-4 h-4 text-primary" />}
                  {inquirySubTab === 'inquiries' ? 'Inquiries' : 'Follow-ups'}
                  {inquirySubTab === 'followups' && inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length > 0 && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-white">
                      {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length}
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded-full uppercase">Menu</span>
                  {expandedTabs.inquiries ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </Button>

              <AnimatePresence>
                {expandedTabs.inquiries && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-white rounded-2xl border border-slate-100 shadow-lg mt-2"
                  >
                    <div className="p-2 flex flex-col gap-1.5">
                      {[
                        { 
                          value: 'inquiries', 
                          label: 'Inquiries', 
                          icon: <MessageSquare className="w-4 h-4" /> 
                        },
                        { 
                          value: 'followups', 
                          label: 'Follow-ups', 
                          icon: <Clock className="w-4 h-4" />,
                          count: inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length
                        }
                      ].map((t) => (
                        <Button
                          key={t.value}
                          variant="ghost"
                          onClick={() => {
                            setInquirySubTab(t.value);
                            setExpandedTabs(prev => ({ ...prev, inquiries: false }));
                          }}
                          className={cn(
                            "w-full justify-start h-12 rounded-xl font-bold text-sm transition-all px-4",
                            inquirySubTab === t.value 
                              ? "bg-primary text-white shadow-md shadow-primary/20" 
                              : "text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          <span className={cn("mr-3", inquirySubTab === t.value ? "text-white" : "text-slate-400")}>{t.icon}</span>
                          {t.label}
                          {t.count && t.count > 0 && (
                            <span className={cn(
                              "ml-auto flex h-5 w-5 items-center justify-center rounded-full text-[10px]",
                              inquirySubTab === t.value ? "bg-white text-primary" : "bg-primary text-white"
                            )}>
                              {t.count}
                            </span>
                          )}
                        </Button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Desktop TabsList */}
            <TabsList className="hidden md:flex bg-slate-100 p-1 rounded-xl mb-6 h-auto gap-1 w-fit">
              <TabsTrigger value="inquiries" className="rounded-lg font-bold">Inquiries</TabsTrigger>
              <TabsTrigger value="followups" className="rounded-lg font-bold flex items-center justify-center gap-2">
                Follow-ups
                {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length > 0 && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-white">
                    {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="followups">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold">Today's Follow-up Tasks</CardTitle>
                <CardDescription>Contact these people scheduled for today</CardDescription>
              </div>
              <Badge className="bg-primary/10 text-primary border-none font-bold">
                {inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || '')).length} Pending
              </Badge>
            </CardHeader>
            <CardContent>
              {(() => {
                const filteredInq = inquiries.filter(inq => inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) && !['converted', 'rejected', 'closed'].includes(inq.status || ''));
                return (
                  <>
                    {isMobile ? (
                      <div className="grid gap-3">
                        {paginate(filteredInq, followupsPage, followupsPageSize).map((inq) => (
                          <div key={inq.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="font-bold text-slate-900 border-b border-slate-100 pb-1 mb-1">{inq.name}</p>
                                <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                              </div>
                              <a href={`tel:${inq.phone}`} className="p-2 bg-primary/10 rounded-full text-primary hover:bg-primary/20 transition-colors">
                                <Phone className="h-4 w-4" />
                              </a>
                            </div>
                            <div className="text-sm bg-slate-50 p-2 rounded-lg border border-slate-100">
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Last Note</span>
                              <span className="text-slate-600 line-clamp-2">{inq.notes || 'No notes'}</span>
                            </div>
                            <div className="pt-2 border-t border-slate-50 flex gap-2">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="flex-1 rounded-xl font-bold text-xs h-9 bg-success/5 text-success border-success/10 hover:bg-success hover:text-white"
                                onClick={() => setInquiryActionModal({ open: true, type: 'convert', inquiry: inq })}
                              >
                                Convert
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="flex-1 rounded-xl font-bold text-xs h-9 bg-primary/5 text-primary border-primary/10 hover:bg-primary hover:text-white"
                                onClick={() => {
                                  setInquiryActionModal({ open: true, type: 'follow_up', inquiry: inq });
                                  setActionFollowUpDate(format(new Date(), 'yyyy-MM-dd'));
                                }}
                              >
                                New Follow-up
                              </Button>
                            </div>
                          </div>
                        ))}
                        {filteredInq.length === 0 && (
                          <div className="text-center p-6 text-slate-400 text-sm">No follow-ups scheduled for today.</div>
                        )}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent border-slate-100">
                            <TableHead className="text-xs font-bold uppercase tracking-wider">Name</TableHead>
                            <TableHead className="text-xs font-bold uppercase tracking-wider">Phone</TableHead>
                            <TableHead className="text-xs font-bold uppercase tracking-wider">Last Note</TableHead>
                            <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginate(filteredInq, followupsPage, followupsPageSize).map((inq) => (
                            <TableRow key={inq.id} className="border-slate-100 hover:bg-slate-50/50">
                              <TableCell>
                                <p className="font-bold text-slate-900">{inq.name}</p>
                                <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{inq.phone}</span>
                                  <a href={`tel:${inq.phone}`} className="p-1.5 bg-primary/10 rounded-lg text-primary hover:bg-primary/20 transition-colors">
                                    <Phone className="h-3.5 w-3.5" />
                                  </a>
                                </div>
                              </TableCell>
                              <TableCell>
                                <p className="text-xs text-slate-600 truncate max-w-[200px]">{inq.notes || 'No notes'}</p>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className="rounded-lg h-8 w-8 p-0 text-slate-400 hover:text-primary"
                                    onClick={() => setInquiryActionModal({ open: true, type: 'view_history', inquiry: inq })}
                                  >
                                    <Clock className="h-4 w-4" />
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline" 
                                    className="rounded-xl font-bold text-xs h-8 bg-success/5 text-success border-success/10 hover:bg-success hover:text-white"
                                    onClick={() => setInquiryActionModal({ open: true, type: 'convert', inquiry: inq })}
                                  >
                                    Convert
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline" 
                                    className="rounded-xl font-bold text-xs h-8 bg-primary/5 text-primary border-primary/10 hover:bg-primary hover:text-white"
                                    onClick={() => {
                                      setInquiryActionModal({ open: true, type: 'follow_up', inquiry: inq });
                                      setActionFollowUpDate(format(new Date(), 'yyyy-MM-dd'));
                                    }}
                                  >
                                    Follow-up
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                          {filteredInq.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center py-12 text-slate-400">
                                No follow-ups scheduled for today.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    )}
                    {filteredInq.length > 0 && (
                      <Pagination
                        currentPage={followupsPage}
                        totalRecords={filteredInq.length}
                        pageSize={followupsPageSize}
                        onPageChange={setFollowupsPage}
                        onPageSizeChange={(sz) => {
                          setFollowupsPageSize(sz);
                          setFollowupsPage(1);
                        }}
                      />
                    )}
                  </>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>
            <TabsContent value="inquiries">
          <Card className="border-none shadow-xl">
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-lg font-bold">Inquiry Management</CardTitle>
                <CardDescription>Track potential students</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="rounded-xl font-bold"
                  onClick={() => {
                    const link = `${window.location.origin}/inquiry/${library.id}`;
                    navigator.clipboard.writeText(link);
                    toast.success('Public inquiry link copied to clipboard');
                  }}
                >
                  <Copy className="mr-2 h-4 w-4" /> Copy Form Link
                </Button>
                <Dialog open={isAddingInquiry} onOpenChange={setIsAddingInquiry}>
                  <DialogTrigger render={
                    <Button className="rounded-xl font-bold shadow-lg shadow-primary/20">
                      <Plus className="mr-2 h-4 w-4" /> New Inquiry
                    </Button>
                  } />
                  <DialogContent className="sm:max-w-[480px] rounded-3xl">
                    <DialogHeader>
                      <DialogTitle className="text-lg font-black text-slate-900">Add New Inquiry</DialogTitle>
                      <DialogDescription className="text-xs text-slate-500 font-medium">Record a prospective student inquiry.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3 py-2">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="inq-name" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Full Name <span className="text-red-500">*</span></Label>
                        <Input 
                          id="inq-name" 
                          placeholder="e.g. Rahul Sharma"
                          className={cn("rounded-xl h-12 border-slate-200 focus:border-primary", formErrors.inqName && "border-red-500")}
                          value={newInquiry.name} 
                          onChange={e => setNewInquiry({...newInquiry, name: e.target.value})} 
                        />
                        {formErrors.inqName && <p className="text-[10px] font-bold text-red-500">{formErrors.inqName}</p>}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="inq-phone" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Phone Number <span className="text-red-500">*</span></Label>
                        <Input 
                          id="inq-phone" 
                          placeholder="10-digit mobile number"
                          className={cn("rounded-xl h-12 border-slate-200 focus:border-primary", formErrors.inqPhone && "border-red-500")}
                          value={newInquiry.phone} 
                          onChange={e => setNewInquiry({...newInquiry, phone: normalizePhone(e.target.value)})} 
                        />
                        {formErrors.inqPhone && <p className="text-[10px] font-bold text-red-500">{formErrors.inqPhone}</p>}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="inq-source" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Source <span className="text-red-500">*</span></Label>
                        <Select value={newInquiry.source} onValueChange={(v: any) => setNewInquiry({...newInquiry, source: v})}>
                          <SelectTrigger className="rounded-xl h-12 border-slate-200">
                            <SelectValue placeholder="Select source" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl">
                            <SelectItem value="walk-in">Walk-in</SelectItem>
                            <SelectItem value="google">Google/Online</SelectItem>
                            <SelectItem value="referral">Referral</SelectItem>
                            <SelectItem value="social">Social Media</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="inq-followup" className="text-[10px] font-black uppercase tracking-normal text-slate-400 flex items-center justify-between">
                          Follow-up Date 
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Optional</span>
                        </Label>
                        <div className="relative group">
                          <Input 
                            id="inq-followup" 
                            type="date" 
                            className="rounded-xl h-12 bg-slate-50 border-slate-200 focus:bg-white transition-all appearance-none"
                            style={{ WebkitAppearance: 'none' }}
                            onChange={e => setNewInquiry({...newInquiry, followUpDate: e.target.value ? new Date(e.target.value) : undefined})} 
                          />
                        </div>
                      </div>
                    </div>
                    <DialogFooter className="gap-2 pt-2">
                      <Button variant="outline" className="rounded-xl font-bold h-11" onClick={() => setIsAddingInquiry(false)} disabled={isSubmitting}>Cancel</Button>
                      <Button onClick={handleAddInquiry} disabled={isSubmitting} className="rounded-xl font-bold bg-primary hover:bg-primary/90 text-white h-11 px-6 flex items-center justify-center gap-1.5 shadow-lg shadow-primary/20">
                        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isSubmitting ? 'Saving...' : 'Save Inquiry'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-slate-400" />
                  <span className="text-xs font-bold text-slate-500 uppercase">Filters:</span>
                </div>
                <div className="flex gap-1">
                  {(['all', 'today', 'week', 'month'] as const).map((f) => (
                    <Button 
                      key={f} 
                      variant={inquiryFilter === f ? 'default' : 'ghost'} 
                      size="sm" 
                      onClick={() => setInquiryFilter(f)}
                      className="rounded-lg text-xs font-bold h-8 capitalize"
                    >
                      {f}
                    </Button>
                  ))}
                </div>
                <div className="h-4 w-[1px] bg-slate-200" />
                <Select value={inquiryStatusFilter} onValueChange={(v: any) => setInquiryStatusFilter(v)}>
                  <SelectTrigger className="w-[130px] h-8 text-xs font-bold rounded-lg bg-white border-slate-200">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="converted">Converted</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(() => {
                const filteredInqList = inquiries
                  .filter(inq => {
                    if (inquiryStatusFilter !== 'all' && inq.status !== inquiryStatusFilter) return false;
                    
                    const date = inq.createdAt ? toJSDate(inq.createdAt) : null;
                    if (!date) return true;
                    if (inquiryFilter === 'today') return isSameDay(date, startOfToday());
                    if (inquiryFilter === 'week') return isWithinInterval(date, { start: startOfWeek(new Date()), end: endOfWeek(new Date()) });
                    if (inquiryFilter === 'month') return isWithinInterval(date, { start: startOfMonth(new Date()), end: endOfMonth(new Date()) });
                    return true;
                  })
                  .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));

                return (
                  <>
                    <Table>
                      <TableHeader className={isMobile ? "hidden" : ""}>
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Name</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Contact Info</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Follow-up</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider">Date</TableHead>
                          <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isMobile ? (
                          <TableRow>
                            <TableCell colSpan={6} className="p-0">
                              <div className="grid gap-4 w-full">
                                {paginate(filteredInqList, inquiriesPage, inquiriesPageSize).map((inq) => (
                                  <div key={inq.id} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-3">
                                    <div className="flex justify-between items-start gap-2">
                                      <div>
                                        <p className="font-bold text-slate-900 pb-0.5">{inq.name}</p>
                                        {inq.email && <p className="text-[10px] text-primary font-medium lowercase mb-0.5">{inq.email}</p>}
                                        <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                                      </div>
                                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                        <Badge variant="outline" className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                                          inq.status === 'converted' ? 'bg-success/5 text-success border-success/10' :
                                          inq.status === 'rejected' ? 'bg-danger/5 text-danger border-danger/10' :
                                          'bg-orange-50 text-orange-600 border-orange-100'
                                        }`}>
                                          {inq.status || 'pending'}
                                        </Badge>
                                        <a href={`tel:${inq.phone}`} className="flex items-center gap-1 text-[10px] font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-full hover:bg-primary hover:text-white transition-all">
                                          <Phone className="h-3 w-3" /> Call
                                        </a>
                                        <Button 
                                          size="sm" 
                                          variant="ghost" 
                                          className="h-7 w-7 p-0 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-100"
                                          onClick={() => setInquiryActionModal({ open: true, type: 'view_history', inquiry: inq })}
                                          title="Inquiry History"
                                        >
                                          <Clock className="h-3.5 w-3.5" />
                                        </Button>
                                        {!['converted', 'rejected', 'closed'].includes(inq.status || '') && (
                                          <Button 
                                            size="sm" 
                                            variant="ghost" 
                                            className="h-7 w-7 p-0 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                                            onClick={() => {
                                              setInquiryActionModal({ open: true, type: 'follow_up', inquiry: inq });
                                              setActionFollowUpDate(inq.followUpDate ? format(toJSDate(inq.followUpDate)!, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
                                            }}
                                            title="Schedule & Status Management"
                                          >
                                            <Calendar className="h-3.5 w-3.5" />
                                          </Button>
                                        )}
                                      </div>
                                    </div>
                                    <div className="flex justify-between items-center text-xs font-medium text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 mt-1">
                                      <div className="flex flex-col gap-0.5 px-2">
                                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Date</span>
                                        <span>{inq.createdAt ? format(toJSDate(inq.createdAt)!, 'MMM dd') : '...'}</span>
                                      </div>
                                      <div className="w-px h-8 bg-slate-200" />
                                      <div className="flex flex-col gap-0.5 px-2">
                                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Follow-up</span>
                                        {inq.followUpDate ? (
                                          <span className={inq.followUpDate && toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) ? 'text-primary font-bold' : ''}>
                                            {inq.followUpDate && toJSDate(inq.followUpDate) ? format(toJSDate(inq.followUpDate)!, 'MMM dd') : '--'}
                                          </span>
                                        ) : (
                                          <span className="text-slate-400">None</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                                {filteredInqList.length === 0 && (
                                  <div className="text-center p-6 text-slate-400 text-sm">
                                    No inquiries found matching your filters.
                                  </div>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ) : (
                          <>
                            {paginate(filteredInqList, inquiriesPage, inquiriesPageSize).map((inq) => (
                              <TableRow key={inq.id} className="border-slate-100 hover:bg-slate-50/50">
                                <TableCell>
                                  <div>
                                    <p className="font-bold text-slate-900">{inq.name}</p>
                                    <p className="text-[10px] text-slate-500 uppercase font-bold">{inq.source}</p>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-2">
                                      <span className="font-medium">{inq.phone}</span>
                                      <a href={`tel:${inq.phone}`} className="p-1 bg-primary/10 rounded-lg text-primary hover:bg-primary/20 transition-colors">
                                        <Phone className="h-3 w-3" />
                                      </a>
                                    </div>
                                    {inq.email && (
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-slate-500 lowercase">{inq.email}</span>
                                        <a href={`mailto:${inq.email}`} className="p-1 bg-slate-100 rounded-lg text-slate-600 hover:bg-slate-200 transition-colors">
                                          <Mail className="h-3 w-3" />
                                        </a>
                                      </div>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                    inq.status === 'converted' ? 'bg-success/5 text-success border-success/10' :
                                    inq.status === 'rejected' ? 'bg-danger/5 text-danger border-danger/10' :
                                    'bg-orange-50 text-orange-600 border-orange-100'
                                  }`}>
                                    {inq.status || 'pending'}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {inq.followUpDate ? (
                                    <div className={`flex items-center gap-1.5 text-xs font-bold ${toJSDate(inq.followUpDate) && isSameDay(toJSDate(inq.followUpDate)!, startOfToday()) ? 'text-primary' : 'text-slate-500'}`}>
                                      <Clock className="h-3.5 w-3.5" />
                                      {format(toJSDate(inq.followUpDate)!, 'MMM dd')}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-300">No follow-up</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-slate-500 text-xs">{inq.createdAt && toJSDate(inq.createdAt) ? format(toJSDate(inq.createdAt)!, 'MMM dd, yyyy') : '...'}</TableCell>
                                <TableCell className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    {!['converted', 'rejected', 'closed'].includes(inq.status || '') ? (
                                      <>
                                        <Button 
                                          size="sm" 
                                          variant="ghost" 
                                          className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-primary"
                                          onClick={() => setInquiryActionModal({ open: true, type: 'view_history', inquiry: inq })}
                                          title="Inquiry History"
                                        >
                                          <Clock className="h-4 w-4" />
                                        </Button>

                                        <Button 
                                          size="sm" 
                                          variant="ghost" 
                                          className="h-8 w-8 p-0 rounded-lg text-slate-400 hover:text-amber-600"
                                          onClick={() => {
                                            setInquiryActionModal({ open: true, type: 'follow_up', inquiry: inq });
                                            setActionFollowUpDate(inq.followUpDate ? format(toJSDate(inq.followUpDate)!, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
                                          }}
                                          title="Schedule & Status Management"
                                        >
                                          <Calendar className="h-4 w-4" />
                                        </Button>
                                      </>
                                    ) : (
                                      <Button 
                                        size="sm" 
                                        variant="ghost" 
                                        className="h-8 w-8 p-0 rounded-lg text-slate-400"
                                        onClick={() => setInquiryActionModal({ open: true, type: 'view_history', inquiry: inq })}
                                      >
                                        <Clock className="h-4 w-4" />
                                      </Button>
                                    )}
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                            {filteredInqList.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={6} className="text-center py-12 text-slate-400">
                                  No inquiries found matching your filters.
                                </TableCell>
                              </TableRow>
                            )}
                          </>
                        )}
                      </TableBody>
                    </Table>

                    {filteredInqList.length > 0 && (
                      <Pagination
                        currentPage={inquiriesPage}
                        totalRecords={filteredInqList.length}
                        pageSize={inquiriesPageSize}
                        onPageChange={setInquiriesPage}
                        onPageSizeChange={(sz) => {
                          setInquiriesPageSize(sz);
                          setInquiriesPage(1);
                        }}
                      />
                    )}
                  </>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="payments" className="space-y-6">
          <Tabs value={expenseSubTab} onValueChange={setExpenseSubTab} className="w-full">
            {/* Mobile Collapsible Tabs */}
            <div className="md:hidden mb-6 w-full">
              <Button
                variant="outline"
                onClick={() => setExpandedTabs(prev => ({ ...prev, payments: !prev.payments }))}
                className="w-full justify-between h-12 rounded-xl bg-slate-100 border-none font-black text-slate-800 shadow-sm"
              >
                <span className="flex items-center gap-2">
                  {expenseSubTab === 'platform_fees' && <CreditCard className="w-4 h-4 text-primary" />}
                  {expenseSubTab === 'platform_revenue' && <IndianRupee className="w-4 h-4 text-primary" />}
                  {expenseSubTab === 'expenses_profit' && <Wallet className="w-4 h-4 text-primary" />}
                  {expenseSubTab === 'platform_fees' ? 'Platform Fees' : 
                   expenseSubTab === 'platform_revenue' ? 'Library Revenue' : 'Expenses & Profit'}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded-full uppercase">Menu</span>
                  {expandedTabs.payments ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </Button>

              <AnimatePresence>
                {expandedTabs.payments && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-white rounded-2xl border border-slate-100 shadow-lg mt-2"
                  >
                    <div className="p-2 flex flex-col gap-1.5">
                      {[
                        { value: 'platform_fees', label: 'Platform Fees', icon: <CreditCard className="w-4 h-4" /> },
                        { value: 'platform_revenue', label: 'Library Revenue', icon: <IndianRupee className="w-4 h-4" /> },
                        { value: 'expenses_profit', label: 'Expenses & Profit', icon: <Wallet className="w-4 h-4" /> }
                      ].map((t) => (
                        <Button
                          key={t.value}
                          variant="ghost"
                          onClick={() => {
                            setExpenseSubTab(t.value);
                            setExpandedTabs(prev => ({ ...prev, payments: false }));
                          }}
                          className={cn(
                            "w-full justify-start h-12 rounded-xl font-bold text-sm transition-all px-4",
                            expenseSubTab === t.value 
                              ? "bg-primary text-white shadow-md shadow-primary/20" 
                              : "text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          <span className={cn("mr-3", expenseSubTab === t.value ? "text-white" : "text-slate-400")}>{t.icon}</span>
                          {t.label}
                        </Button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Desktop TabsList */}
            <TabsList className="hidden md:flex bg-slate-100 p-1 rounded-xl mb-6 h-auto gap-1 w-fit">
              <TabsTrigger value="platform_fees" className="rounded-xl font-bold">Platform Fees</TabsTrigger>
              <TabsTrigger value="platform_revenue" className="rounded-xl font-bold">Library Revenue</TabsTrigger>
              <TabsTrigger value="expenses_profit" className="rounded-xl font-bold">Expenses & Profit</TabsTrigger>
            </TabsList>

            <TabsContent value="platform_fees" className="space-y-6">
              {myInvoices.length > 0 && (
                <Card className="border-none shadow-xl bg-orange-50/50">
                  <CardHeader>
                    <CardTitle className="text-lg font-bold">Platform Invoices</CardTitle>
                    <CardDescription>Your billing history for LibStack SaaS platform</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isMobile ? (
                      <div className="space-y-4">
                        {myInvoices.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)).map(inv => (
                          <div key={inv.id} className="p-4 rounded-xl border border-slate-100 bg-white/50 shadow-sm space-y-3">
                            <div className="flex justify-between items-center">
                              <div className="font-bold flex items-center gap-2">
                                {inv.billingMonth}
                                {inv.version && inv.version > 1 && (
                                  <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">Updated</Badge>
                                )}
                              </div>
                              <Badge variant={inv.status === 'paid' ? 'default' : 'outline'} className={inv.status === 'pending' ? 'border-orange-500 text-orange-600' : ''}>
                                {inv.status}
                              </Badge>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                              <div className="flex flex-col">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">Active Seats</span>
                                <span className="font-medium text-slate-700">{Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')}</span>
                              </div>
                              <div className="flex flex-col items-end">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">Amount</span>
                                <span className={`font-bold text-lg ${inv.version && inv.version > 1 ? 'text-amber-600' : 'text-slate-900'}`}>₹{roundVal(inv.finalAmount)}</span>
                              </div>
                            </div>
                            {inv.status === 'paid' && inv.paidAt && (
                              <p className="text-[10px] text-slate-500 font-bold italic">
                                Paid on {format(toJSDate(inv.paidAt)!, 'dd MMM yyyy')}
                              </p>
                            )}
                            <div className="flex gap-2 pt-2 border-t border-slate-100">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => setViewingInvoice(inv)}
                                className="flex-1 h-9 gap-2 rounded-lg text-slate-600 border-slate-200 font-bold"
                              >
                                <EyeIcon className="h-4 w-4" />
                                View
                              </Button>
                              {inv.status === 'pending' && isAdmin && (
                                <Button 
                                  size="sm" 
                                  onClick={() => setPayingInvoice(inv)}
                                  className="flex-1 rounded-lg font-bold bg-primary h-9"
                                >
                                  Pay Now
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Billing Month</TableHead>
                            <TableHead className="text-center">Active Seats</TableHead>
                            <TableHead>Amount</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {myInvoices.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)).map(inv => (
                            <TableRow key={inv.id}>
                              <TableCell className="font-bold flex items-center gap-2">
                                {inv.billingMonth}
                                {inv.version && inv.version > 1 && (
                                  <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">Updated</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-center">{Number(inv.activeStudentCount || 0).toFixed(2).replace(/\.00$/, '')}</TableCell>
                              <TableCell className={`font-bold ${inv.version && inv.version > 1 ? 'text-amber-600' : ''}`}>
                                ₹{roundVal(inv.finalAmount)}
                              </TableCell>
                              <TableCell>
                                <Badge variant={inv.status === 'paid' ? 'default' : 'outline'} className={inv.status === 'pending' ? 'border-orange-500 text-orange-600' : ''}>
                                  {inv.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right flex items-center justify-end gap-2">
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  onClick={() => setViewingInvoice(inv)}
                                  className="h-8 px-2 flex items-center gap-2 text-slate-500 hover:text-primary"
                                >
                                  <EyeIcon className="h-4 w-4" />
                                  <span className="hidden sm:inline">View</span>
                                </Button>
                                {inv.status === 'pending' ? (
                                  isAdmin ? (
                                    <Button 
                                      size="sm" 
                                      onClick={() => setPayingInvoice(inv)}
                                      className="rounded-xl font-bold bg-primary shadow-sm hover:shadow-md transition-all h-8 px-4"
                                    >
                                      Pay ₹{roundVal(inv.finalAmount)}
                                    </Button>
                                  ) : (
                                    <Badge variant="outline" className="text-orange-600 border-orange-200">Pending</Badge>
                                  )
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 font-bold whitespace-nowrap">Paid on {inv.paidAt && toJSDate(inv.paidAt) ? format(toJSDate(inv.paidAt)!, 'dd/MM/yy') : '--'}</span>
                                  </div>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="platform_revenue" className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-none shadow-xl">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Collected Revenue</CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-success" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-extrabold text-success">
                      ₹{roundVal(bills.filter(b => b.status === 'paid').reduce((sum, b) => sum + b.amount, 0)).toLocaleString()}
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-xl">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Pending Dues</CardTitle>
                    <AlertTriangle className="h-4 w-4 text-orange-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-extrabold text-orange-500">
                      ₹{roundVal(bills.filter(b => b.status === 'pending').reduce((sum, b) => sum + b.amount, 0)).toLocaleString()}
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-xl">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Verifying</CardTitle>
                    <ShieldCheck className="h-4 w-4 text-blue-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-extrabold text-blue-500">
                      {bills.filter(b => b.status === 'verifying').length}
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-xl">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Bills</CardTitle>
                    <Receipt className="h-4 w-4 text-primary" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-extrabold">{bills.length}</div>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-none shadow-xl">
                <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Billing & Payments</CardTitle>
                    <CardDescription>Manage all student payments</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={filterStatus} onValueChange={(v: any) => setFilterStatus(v)}>
                      <SelectTrigger className="w-[140px] rounded-xl"><SelectValue placeholder="Status" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                        <SelectItem value="verifying">Verifying</SelectItem>
                      </SelectContent>
                    </Select>
                    {filterStatus !== 'all' && (
                      <Button variant="ghost" onClick={() => setFilterStatus('all')} className="h-10 rounded-xl px-2">Clear</Button>
                    )}
                  </div>
                  {isAdmin && (
                    <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 w-full md:w-auto">
                      <Button 
                        className="gap-2 rounded-xl bg-slate-900 text-white h-11 px-6 font-bold shadow-lg shadow-slate-900/10 w-full md:w-auto"
                        onClick={handleGenerateMonthlyBills}
                        disabled={isProcessing}
                      >
                        {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}
                        Generate Monthly Bills
                      </Button>
                      <Button 
                        className="gap-2 rounded-xl bg-slate-900 text-white h-11 px-6 font-bold shadow-lg shadow-slate-900/10 w-full md:w-auto"
                        onClick={handleBatchRenewAllDue}
                        disabled={isProcessing}
                      >
                        {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}
                        Batch Renew All Due
                      </Button>
                      <Button 
                        variant="outline" 
                        className="gap-2 rounded-xl h-11 px-6 font-bold w-full md:w-auto border-slate-200"
                        onClick={() => {
                          const pendingCount = bills.filter(b => b.status === 'pending').length;
                          if (pendingCount === 0) return toast.info('No pending bills found');
                          toast.success(`Sent reminders for ${pendingCount} pending bills.`);
                        }}
                      >
                        Send Reminders to All Pending
                      </Button>
                    </div>
                  )}
                </CardHeader>
                <CardContent>
                  {(() => {
                    const filteredBills = bills.filter(bill => {
                      return filterStatus === 'all' || bill.status === filterStatus;
                    }).sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));

                    return (
                      <>
                        {isMobile ? (
                          <div className="space-y-4">
                            {paginate(filteredBills, paymentsPage, paymentsPageSize).map((bill) => {
                              const student = students.find(s => s.uid === bill.studentUid || s.id === bill.studentUid);
                              return (
                                <div key={bill.id} className="p-4 rounded-xl border border-slate-100 bg-white/50 shadow-sm space-y-3">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <h3 className="font-bold text-slate-900">{student?.name || 'Unknown'}</h3>
                                      <p className="text-xs text-slate-500">{student?.phone || 'No phone'}</p>
                                    </div>
                                    <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                      bill.status === 'paid' ? 'bg-success/5 text-success border-success/10' :
                                      bill.status === 'verifying' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                      'bg-orange-50 text-orange-600 border-orange-100'
                                    }`}>
                                      {bill.status}
                                    </Badge>
                                  </div>
                                  <div className="flex justify-between items-center py-2 border-y border-slate-50">
                                    <div className="flex flex-col">
                                      <span className="text-[10px] text-slate-400 font-bold uppercase">Amount</span>
                                      <span className="font-bold text-slate-900">₹{roundVal(bill.amount)}</span>
                                    </div>
                                    <div className="flex flex-col items-end">
                                      <span className="text-[10px] text-slate-400 font-bold uppercase">Date</span>
                                      <span className="text-xs text-slate-600">{bill.createdAt && toJSDate(bill.createdAt) ? format(toJSDate(bill.createdAt)!, 'MMM dd, yyyy') : '--'}</span>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap gap-2 pt-1">
                                    {bill.status === 'pending' && (
                                      <Button size="sm" variant="outline" className="flex-1 h-9 rounded-lg text-primary border-primary/20 font-bold"
                                        onClick={() => {
                                          if (student?.phone) window.open(`https://wa.me/91${student.phone}?text=Hi%20${student.name},%20your%20library%20payment%20of%20Rs.${roundVal(bill.amount)}%20is%20pending.%20Please%20pay%20via%20the%20app.`, '_blank');
                                          else toast.error('No phone number found');
                                        }}
                                      >Reminder</Button>
                                    )}
                                    {bill.status === 'verifying' && canManagePayments && (
                                      <Button size="sm" variant="outline" className="flex-1 h-9 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold"
                                        onClick={() => setVerifyingBill({bill, student: student as Student})}
                                      >Review</Button>
                                    )}
                                    {bill.status === 'pending' && (
                                      <div className="flex flex-col gap-2">
                                        {canManagePayments && (
                                          <Button size="sm" className="flex-1 h-9 rounded-lg bg-slate-900 border-none font-bold text-white shadow-sm"
                                            onClick={() => setVerifyingBill({bill, student: student as Student})}
                                          >Verify Payment</Button>
                                        )}
                                        {isAdmin && (
                                          <Button size="sm" variant="destructive" className="flex-1 h-9 rounded-lg font-bold text-white shadow-sm"
                                              onClick={() => setBillToDelete(bill)}
                                          >Delete</Button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Student</TableHead>
                                <TableHead>Phone</TableHead>
                                <TableHead>Amount</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Date Generated</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {paginate(filteredBills, paymentsPage, paymentsPageSize).map((bill) => {
                                const student = students.find(s => s.uid === bill.studentUid || s.id === bill.studentUid);
                                return (
                                  <TableRow key={bill.id}>
                                    <TableCell className="font-bold">{student?.name || 'Unknown'}</TableCell>
                                    <TableCell>{student?.phone}</TableCell>
                                    <TableCell className="font-bold">₹{roundVal(bill.amount)}</TableCell>
                                    <TableCell>
                                      <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                                        bill.status === 'paid' ? 'bg-success/5 text-success border-success/10' :
                                        bill.status === 'verifying' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                        'bg-orange-50 text-orange-600 border-orange-100'
                                      }`}>
                                        {bill.status}
                                      </Badge>
                                    </TableCell>
                                    <TableCell className="text-slate-500">{bill.createdAt && toJSDate(bill.createdAt) ? format(toJSDate(bill.createdAt)!, 'MMM dd, yyyy') : '--'}</TableCell>
                                    <TableCell className="text-right flex items-center justify-end gap-2">
                                      {bill.status === 'pending' && (
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-8 rounded-xl text-primary"
                                          onClick={() => {
                                            if (student?.phone) {
                                              window.open(`https://wa.me/91${student.phone}?text=Hi%20${student.name},%20your%20library%20payment%20of%20Rs.${roundVal(bill.amount)}%20is%20pending.%20Please%20pay%20via%20the%20app.`, '_blank');
                                            } else {
                                              toast.error('No phone number found');
                                            }
                                          }}
                                        >
                                          Reminder
                                        </Button>
                                      )}
                                      {bill.status === 'verifying' && canManagePayments && (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-8 rounded-xl bg-blue-50 text-blue-600 border-blue-100"
                                          onClick={() => setVerifyingBill({bill, student: student as Student})}
                                        >
                                          Verify Payment
                                        </Button>
                                      )}
                                      {bill.status === 'pending' && canManagePayments && (
                                        <Button
                                          size="sm"
                                          className="h-8 rounded-xl bg-slate-900 border-none px-4 text-white"
                                          onClick={() => setVerifyingBill({bill, student: student as Student})}
                                        >
                                          Verify Payment
                                        </Button>
                                      )}
                                      {bill.status === 'pending' && isAdmin && (
                                        <Button
                                          size="sm"
                                          variant="destructive"
                                          className="h-8 rounded-xl px-4"
                                          onClick={() => setBillToDelete(bill)}
                                        >
                                          Delete
                                        </Button>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        )}
                        {filteredBills.length > 0 && (
                          <Pagination
                            currentPage={paymentsPage}
                            totalRecords={filteredBills.length}
                            pageSize={paymentsPageSize}
                            onPageChange={setPaymentsPage}
                            onPageSizeChange={(sz) => {
                              setPaymentsPageSize(sz);
                              setPaymentsPage(1);
                            }}
                          />
                        )}
                      </>
                    );
                  })()}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="expenses_profit" className="space-y-6">
              {(() => {
                const reportMonth = new Date(reportDate);
                const filteredBills = bills.filter(b => b.status === 'paid' && b.paidAt && isSameMonth(toJSDate(b.paidAt)!, reportMonth));
                const filteredInvoices = myInvoices.filter(i => i.billingMonth === format(reportMonth, 'MMMM yyyy'));
                const filteredExpenses = expenses.filter(e => isSameMonth(toJSDate(e.date)!, reportMonth));

                const totalRevenue = roundVal(filteredBills.reduce((sum, b) => sum + b.amount, 0));
                const totalFees = roundVal(filteredInvoices.reduce((sum, i) => sum + i.finalAmount, 0));
                const totalExpenses = roundVal(filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0));
                const finalProfit = totalRevenue - totalFees - totalExpenses;

                return (
                  <>
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                      <Card className="border-none shadow-xl bg-green-50">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xs font-bold uppercase tracking-wider text-green-600">Student Revenue (+)</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-3xl font-extrabold text-green-700">₹{totalRevenue.toLocaleString()}</div>
                        </CardContent>
                      </Card>
                      <Card className="border-none shadow-xl bg-card">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xs font-bold uppercase tracking-wider text-red-600">Platform Fees (-)</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-3xl font-extrabold text-red-700">₹{totalFees.toLocaleString()}</div>
                        </CardContent>
                      </Card>
                      <Card className="border-none shadow-xl bg-orange-50">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xs font-bold uppercase tracking-wider text-orange-600">Expenses (-)</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-3xl font-extrabold text-orange-700">₹{totalExpenses.toLocaleString()}</div>
                        </CardContent>
                      </Card>
                      <Card className={cn("border-none shadow-2xl", finalProfit >= 0 ? "bg-primary text-white" : "bg-red-900 text-white")}>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xs font-bold uppercase tracking-wider opacity-80">Net Profit / Loss</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-3xl font-extrabold">₹{roundVal(finalProfit).toLocaleString()}</div>
                        </CardContent>
                      </Card>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-3">
                      <Card className="border-none shadow-xl lg:col-span-1">
                        <CardHeader>
                          <CardTitle className="text-lg font-black text-slate-900">Add Expense</CardTitle>
                          <CardDescription className="text-xs text-slate-500 font-medium">Record a new operational cost</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="flex flex-col gap-1.5">
                             <Label className="text-[10px] font-black uppercase tracking-normal text-slate-400">Select Month <span className="text-red-500">*</span></Label>
                             <Input 
                               type="month" 
                               value={reportDate} 
                               onChange={e => setReportDate(e.target.value)}
                               className="rounded-xl h-12 border-slate-200 focus:border-primary"
                             />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="expLabel" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Expense Label <span className="text-red-500">*</span></Label>
                            <Input 
                              id="expLabel" 
                              placeholder="e.g. Electricity Bill, Rent" 
                              className="rounded-xl h-12 border-slate-200 focus:border-primary"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const amountInput = document.getElementById('expAmount') as HTMLInputElement;
                                  amountInput?.focus();
                                }
                              }}
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="expAmount" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Amount (₹) <span className="text-red-500">*</span></Label>
                            <Input 
                              id="expAmount" 
                              type="number" 
                              placeholder="0" 
                              className="rounded-xl h-12 border-slate-200 focus:border-primary"
                            />
                          </div>
                          <Button 
                            className="w-full rounded-xl font-bold h-12 bg-primary hover:bg-primary/90 text-white flex items-center justify-center gap-1.5 shadow-lg shadow-primary/20 mt-2"
                            disabled={isSubmitting}
                            onClick={async () => {
                              const labelInput = document.getElementById('expLabel') as HTMLInputElement;
                              const amountInput = document.getElementById('expAmount') as HTMLInputElement;
                              const label = labelInput.value.trim();
                              const amount = Number(amountInput.value);

                              if (!label || isNaN(amount) || amount <= 0) {
                                return toast.error('Please enter a valid label and amount');
                              }

                              setIsSubmitting(true);
                              try {
                                await addDoc(collection(db, 'expenses'), {
                                  libraryId: library?.id,
                                  label,
                                  amount: roundVal(amount),
                                  date: new Date(),
                                  createdAt: serverTimestamp()
                                });
                                labelInput.value = '';
                                amountInput.value = '';
                                toast.success('Expense added successfully');
                              } catch (e) {
                                toast.error('Failed to add expense');
                              } finally {
                                setIsSubmitting(false);
                              }
                            }}
                          >
                            {isSubmitting ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin text-white" />
                                Adding...
                              </>
                            ) : (
                              <>
                                <Plus className="w-4 h-4 mr-2" /> Add Expense
                              </>
                            )}
                          </Button>
                        </CardContent>
                      </Card>

                      <Card className="border-none shadow-xl lg:col-span-2">
                        <CardHeader>
                          <CardTitle className="text-lg font-bold">Expense History</CardTitle>
                          <CardDescription>Recent library expenses</CardDescription>
                        </CardHeader>
                        <CardContent>
                          {isMobile ? (
                            <div className="space-y-4">
                              {paginate(expenses.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)), expensesPage, expensesPageSize).map(exp => (
                                <div key={exp.id} className="p-4 rounded-xl border border-slate-100 bg-white/50 shadow-sm space-y-3">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <h3 className="font-bold text-slate-900">{exp.label}</h3>
                                      <p className="text-xs text-slate-500">
                                        {exp.date && toJSDate(exp.date) ? format(toJSDate(exp.date)!, 'MMM dd, yyyy') : '--'}
                                      </p>
                                    </div>
                                    <div className="text-right">
                                      <p className="font-black text-slate-900 mb-1">₹{roundVal(exp.amount)}</p>
                                      {isAdmin && (
                                        <Button 
                                          variant="ghost" 
                                          size="sm" 
                                          className="h-8 w-8 text-slate-300 hover:text-red-500 p-0 flex items-center justify-center"
                                          disabled={deletingExpenseId === exp.id}
                                          onClick={() => setExpenseToDelete(exp)}
                                        >
                                          {deletingExpenseId === exp.id ? (
                                            <Loader2 className="h-4 w-4 animate-spin text-red-500" />
                                          ) : (
                                            <Trash2 className="h-4 w-4" />
                                          )}
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                              {expenses.length === 0 && (
                                <div className="text-center py-10 text-slate-400 italic bg-white/50 rounded-xl">No expenses recorded yet.</div>
                              )}
                            </div>
                          ) : (
                            <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Label</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                                <TableHead className="text-right"></TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {paginate(expenses.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)), expensesPage, expensesPageSize).map(exp => (
                                <TableRow key={exp.id}>
                                  <TableCell className="font-bold text-slate-700">{exp.label}</TableCell>
                                  <TableCell className="text-xs text-slate-500">
                                    {exp.date && toJSDate(exp.date) ? format(toJSDate(exp.date)!, 'MMM dd, yyyy') : '--'}
                                  </TableCell>
                                  <TableCell className="text-right font-black text-slate-900">₹{roundVal(exp.amount)}</TableCell>
                                  <TableCell className="text-right">
                                    {isAdmin && (
                                      <Button 
                                        variant="ghost" 
                                        size="icon-xs" 
                                        className="h-8 w-8 text-slate-300 hover:text-red-500 flex items-center justify-center"
                                        disabled={deletingExpenseId === exp.id}
                                        onClick={() => setExpenseToDelete(exp)}
                                      >
                                        {deletingExpenseId === exp.id ? (
                                          <Loader2 className="h-4 w-4 animate-spin text-red-500" />
                                        ) : (
                                          <Trash2 className="h-4 w-4" />
                                        )}
                                      </Button>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                              {expenses.length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={4} className="text-center py-10 text-slate-400 italic">No expenses recorded yet.</TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                          )}
                          {expenses.length > 0 && (
                            <Pagination
                              currentPage={expensesPage}
                              totalRecords={expenses.length}
                              pageSize={expensesPageSize}
                              onPageChange={setExpensesPage}
                              onPageSizeChange={(sz) => {
                                setExpensesPageSize(sz);
                                setExpensesPage(1);
                              }}
                            />
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  </>
                );
              })()}
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="office_group">
          <Tabs value={officeSubTab} onValueChange={setOfficeSubTab} className="w-full">
            {/* Mobile Collapsible Tabs */}
            <div className="md:hidden mb-6 w-full">
              <Button
                variant="outline"
                onClick={() => setExpandedTabs(prev => ({ ...prev, office: !prev.office }))}
                className="w-full justify-between h-12 rounded-xl bg-slate-100 border-none font-black text-slate-800 shadow-sm"
              >
                <span className="flex items-center gap-2">
                  {officeSubTab === 'staff' && <ShieldCheck className="w-4 h-4 text-primary" />}
                  {officeSubTab === 'share_inquiry' && <Share2 className="w-4 h-4 text-primary" />}
                  {officeSubTab === 'access_links' && <ExternalLink className="w-4 h-4 text-primary" />}
                  {officeSubTab === 'settings' && <SettingsIcon className="w-4 h-4 text-primary" />}
                  {officeSubTab === 'staff' ? 'Library Staff' : 
                   officeSubTab === 'share_inquiry' ? 'Share Inquiry Link' : 
                   officeSubTab === 'access_links' ? 'Access Links' : 'Settings'}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded-full uppercase">Menu</span>
                  {expandedTabs.office ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </Button>

              <AnimatePresence>
                {expandedTabs.office && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-white rounded-2xl border border-slate-100 shadow-lg mt-2"
                  >
                    <div className="p-2 flex flex-col gap-1.5">
                      {[
                        { value: 'staff', label: 'Library Staff', icon: <ShieldCheck className="w-4 h-4" />, show: isAdmin || isStaff },
                        { value: 'share_inquiry', label: 'Share Inquiry Link', icon: <Share2 className="w-4 h-4" />, show: isAdmin || isStaff },
                        { value: 'access_links', label: 'Access Links', icon: <ExternalLink className="w-4 h-4" />, show: true },
                        { value: 'settings', label: 'Settings', icon: <SettingsIcon className="w-4 h-4" />, show: true }
                      ].filter(t => t.show).map((t) => (
                        <Button
                          key={t.value}
                          variant="ghost"
                          onClick={() => {
                            setOfficeSubTab(t.value);
                            setExpandedTabs(prev => ({ ...prev, office: false }));
                          }}
                          className={cn(
                            "w-full justify-start h-12 rounded-xl font-bold text-sm transition-all px-4",
                            officeSubTab === t.value 
                              ? "bg-primary text-white shadow-md shadow-primary/20" 
                              : "text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          <span className={cn("mr-3", officeSubTab === t.value ? "text-white" : "text-slate-400")}>{t.icon}</span>
                          {t.label}
                        </Button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Desktop TabsList */}
            <TabsList className="hidden md:flex bg-slate-100 p-1 rounded-xl mb-6 h-auto gap-1 w-fit">
              {(isAdmin || isStaff) && <TabsTrigger value="staff" className="rounded-lg font-bold">Library Staff</TabsTrigger>}
              {(isAdmin || isStaff) && <TabsTrigger value="share_inquiry" className="rounded-lg font-bold">Share Inquiry Link</TabsTrigger>}
              <TabsTrigger value="access_links" className="rounded-lg font-bold">Access Links</TabsTrigger>
              <TabsTrigger value="settings" className="rounded-lg font-bold">Settings</TabsTrigger>
            </TabsList>
            {(isAdmin || isStaff) && officeSubTab === 'staff' && (
              <TabsContent value="staff" className="space-y-6">
                {(() => {
                  const currentRole = 'library-staff';
                  const roleLabel = 'Library Staff';
                  const filteredStaff = staff.filter(s => s.role === 'library-staff');
                  return (
                    <Card className="border-none shadow-xl">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-lg font-bold">Library Staff Management</CardTitle>
                          <CardDescription>Manage your library staff accounts and permissions</CardDescription>
                        </div>
                        {isAdmin && (
                          <Dialog open={isAddingStaff} onOpenChange={setIsAddingStaff}>
                            <DialogTrigger render={
                              <Button className="rounded-xl"><Plus className="mr-2 h-4 w-4" /> Add Staff Member</Button>
                            } />
                            <DialogContent className="rounded-3xl sm:max-w-[480px]">
                              <DialogHeader>
                                <DialogTitle className="text-lg font-black text-slate-900">Add New Staff Member</DialogTitle>
                                <DialogDescription className="text-xs text-slate-500 font-medium">Add a new staff member to your library.</DialogDescription>
                              </DialogHeader>
                              <div className="grid gap-3.5 py-2">
                                <FormInput 
                                  id="add-staff-name"
                                  label="Full Name"
                                  required
                                  placeholder="e.g. John Doe" 
                                  value={newStaff.name} 
                                  error={addStaffNameError || undefined}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setNewStaff({...newStaff, name: val});
                                    setAddStaffNameError(validateStaffName(val));
                                  }} 
                                />

                                <FormInput 
                                  id="add-staff-phone"
                                  label="Phone Number"
                                  required
                                  placeholder="10-digit mobile number" 
                                  value={newStaff.phone} 
                                  error={addStaffPhoneError || undefined}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setNewStaff({...newStaff, phone: val});
                                    setAddStaffPhoneError(validateStaffPhone(val));
                                  }} 
                                />

                                <FormInput 
                                  id="add-staff-email"
                                  label="Email Address"
                                  required
                                  placeholder="staff@example.com" 
                                  value={newStaff.email} 
                                  error={addStaffEmailError || staffEmailError || undefined}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setNewStaff({...newStaff, email: val});
                                    setAddStaffEmailError(validateStaffEmail(val));
                                  }} 
                                />
                              </div>
                              <DialogFooter className="gap-2 pt-2">
                                <Button variant="outline" onClick={() => setIsAddingStaff(false)} className="rounded-xl font-bold h-11">Cancel</Button>
                                <Button onClick={handleAddStaff} disabled={isSubmitting || !!staffEmailError} className="rounded-xl font-bold bg-primary hover:bg-primary/90 text-white h-11 px-6 flex items-center justify-center gap-1.5 shadow-lg shadow-primary/20">
                                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                                  {isSubmitting ? 'Submitting...' : 'Submit'}
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        )}
                      </CardHeader>
                      <CardContent>
                        {isMobile ? (
                          <div className="grid gap-3">
                            {paginate(filteredStaff, staffPage, staffPageSize).map(s => (
                              <div key={s.uid} className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm flex flex-col gap-2">
                                <div className="flex justify-between items-start">
                                  <div className={cn(s.approvalStatus === 'disabled' && "opacity-50")}>
                                    <div className="font-bold text-sm flex items-center gap-2">
                                      {s.name}
                                      {s.approvalStatus === 'disabled' && <Badge variant="outline" className="text-[8px] bg-red-50 text-red-600 border-red-100 uppercase">Disabled</Badge>}
                                    </div>
                                    <div className="text-xs text-slate-500">{s.email}</div>
                                  </div>
                                  {isAdmin && (
                                    <div className="flex items-center gap-1">
                                      <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/5 rounded-lg border-none"
                                        onClick={() => setEditingStaff(s)}
                                        title={`Edit ${roleLabel}`}
                                      >
                                        <Edit2 className="h-4 w-4" />
                                      </Button>
                                      <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className={cn("h-8 w-8 rounded-lg border-none", s.approvalStatus === 'disabled' ? "text-success hover:bg-success/5" : "text-amber-500 hover:bg-amber-50")}
                                        onClick={() => handleToggleStaffStatus(s)}
                                        title={s.approvalStatus === 'disabled' ? "Enable" : "Disable"}
                                      >
                                        {s.approvalStatus === 'disabled' ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                                      </Button>
                                      {isAdmin && (
                                        <Button 
                                          variant="ghost" 
                                          size="icon" 
                                          className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border-none"
                                          onClick={() => setStaffToDelete(s)}
                                          title={`Delete ${roleLabel}`}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      )}
                                    </div>
                                  )}
                                </div>
                                <Badge className="w-fit text-[10px] capitalize bg-slate-100 text-slate-700 hover:bg-slate-200 border-none">{s.role.replace('library-', '')}</Badge>
                              </div>
                            ))}
                            {filteredStaff.length === 0 && <div className="text-center p-4 text-slate-500 text-sm">No staff members found</div>}
                          </div>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow>
                                 <TableHead>Name</TableHead>
                                 <TableHead>Email</TableHead>
                                 <TableHead>Role</TableHead>
                                 <TableHead>Status</TableHead>
                                 <TableHead className="text-right">Actions</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {paginate(filteredStaff, staffPage, staffPageSize).map(s => (
                                <TableRow key={s.uid} className={s.approvalStatus === 'disabled' ? "opacity-60 bg-slate-50/50" : ""}>
                                  <TableCell className="font-medium">{s.name}</TableCell>
                                  <TableCell className="text-slate-500">{s.email}</TableCell>
                                  <TableCell className="capitalize">{s.role.replace('library-', '')}</TableCell>
                                  <TableCell>
                                    {s.approvalStatus === 'disabled' ? (
                                      <Badge variant="outline" className="bg-red-50 text-red-600 border-red-100 text-[10px] uppercase">Disabled</Badge>
                                    ) : (
                                      <Badge variant="outline" className="bg-success/5 text-success border-success/10 text-[10px] uppercase">Active</Badge>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {isAdmin && (
                                      <div className="flex items-center justify-end gap-1">
                                        <Button 
                                          variant="ghost" 
                                          size="icon" 
                                          className="h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/5 rounded-lg border-none"
                                          onClick={() => setEditingStaff(s)}
                                          title={`Edit ${roleLabel}`}
                                        >
                                          <Edit2 className="h-4 w-4" />
                                        </Button>
                                        <Button 
                                          variant="ghost" 
                                          size="icon" 
                                          className={cn("h-8 w-8 rounded-lg border-none", s.approvalStatus === 'disabled' ? "text-success hover:bg-success/5" : "text-amber-500 hover:bg-amber-50")}
                                          onClick={() => handleToggleStaffStatus(s)}
                                          title={s.approvalStatus === 'disabled' ? "Enable" : "Disable"}
                                        >
                                          {s.approvalStatus === 'disabled' ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                                        </Button>
                                        {isAdmin && (
                                          <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border-none"
                                            onClick={() => setStaffToDelete(s)}
                                            title={`Delete ${roleLabel}`}
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                        )}
                                      </div>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                              {filteredStaff.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-8 text-slate-400">No staff members found</TableCell></TableRow>}
                            </TableBody>
                          </Table>
                        )}
                        {filteredStaff.length > 0 && (
                          <Pagination
                            currentPage={staffPage}
                            totalRecords={filteredStaff.length}
                            pageSize={staffPageSize}
                            onPageChange={setStaffPage}
                            onPageSizeChange={(sz) => {
                              setStaffPageSize(sz);
                              setStaffPage(1);
                            }}
                          />
                        )}
                      </CardContent>
                    </Card>
                  );
                })()}
              </TabsContent>
            )}

          <Dialog open={!!staffToDelete} onOpenChange={(open) => !open && setStaffToDelete(null)}>
            <DialogContent className="rounded-3xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                  Remove Staff
                </DialogTitle>
                <CardDescription className="pt-2">
                  This will immediately revoke this staff member's access to your library. The account will remain available and can later be assigned to another library using the same email.
                </CardDescription>
              </DialogHeader>
              <DialogFooter className="gap-2 mt-4">
                <Button 
                  variant="outline" 
                  onClick={() => setStaffToDelete(null)} 
                  className="rounded-xl flex-1 sm:flex-none"
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={handleDeleteStaff} 
                  className="rounded-xl flex-1 sm:flex-none px-8 shadow-lg shadow-red-100"
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Removing...
                    </>
                  ) : (
                    'Remove Staff'
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={!!editingStaff} onOpenChange={(open) => !open && setEditingStaff(null)}>
            {editingStaff && (
              <DialogContent className="rounded-3xl sm:max-w-[480px]" key={editingStaff.uid}>
                <DialogHeader>
                  <DialogTitle className="text-lg font-black text-slate-900">Edit Staff Member</DialogTitle>
                  <DialogDescription className="text-xs text-slate-500 font-medium">Update details for this staff member.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="edit-staff-name" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Full Name <span className="text-red-500">*</span></Label>
                    <Input 
                      id="edit-staff-name"
                      value={editingStaff.name || ''} 
                      onChange={e => {
                        const val = e.target.value;
                        setEditingStaff(prev => prev ? {...prev, name: val} : null);
                        setEditStaffNameError(validateStaffName(val));
                      }} 
                      className={cn("rounded-xl h-12 border-slate-200 focus:border-primary", editStaffNameError && "border-red-500")}
                    />
                    {editStaffNameError && (
                      <p className="text-[10px] text-red-600 font-bold uppercase leading-tight mt-1">{editStaffNameError}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="edit-staff-phone" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Phone Number <span className="text-red-500">*</span></Label>
                    <Input 
                      id="edit-staff-phone"
                      value={editingStaff.phone || ''} 
                      onChange={e => {
                        const val = e.target.value;
                        setEditingStaff(prev => prev ? {...prev, phone: val} : null);
                        setEditStaffPhoneError(validateStaffPhone(val));
                      }} 
                      className={cn("rounded-xl h-12 border-slate-200 focus:border-primary", editStaffPhoneError && "border-red-500")}
                    />
                    {editStaffPhoneError && (
                      <p className="text-[10px] text-red-600 font-bold uppercase leading-tight mt-1">{editStaffPhoneError}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="edit-staff-role" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Role</Label>
                    <Input 
                      id="edit-staff-role"
                      value={editingStaff.role === 'library-admin' ? 'Library Admin' : 'Library Staff'} 
                      disabled 
                      className="rounded-xl h-12 bg-slate-50 cursor-not-allowed border-slate-200 capitalize text-slate-500"
                    />
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Role cannot be changed during updates</p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[10px] font-black uppercase tracking-normal text-slate-400">Email Address</Label>
                    <Input 
                      value={editingStaff.email || ''} 
                      disabled 
                      className="rounded-xl h-12 bg-slate-50 cursor-not-allowed border-slate-200 text-slate-500"
                    />
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Email cannot be changed</p>
                  </div>
                </div>
                <DialogFooter className="gap-2 pt-2">
                  <Button 
                    variant="outline" 
                    onClick={() => setEditingStaff(null)} 
                    className="rounded-xl font-bold h-11"
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleUpdateStaff} 
                    disabled={isSubmitting} 
                    className="rounded-xl font-bold bg-primary hover:bg-primary/90 text-white h-11 px-6 shadow-lg shadow-primary/20 flex items-center justify-center gap-1.5"
                  >
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Changes
                  </Button>
                </DialogFooter>
              </DialogContent>
            )}
          </Dialog>

        {(isAdmin || isStaff) && (
          <TabsContent value="share_inquiry" className="space-y-6">
            <Card className="border-none shadow-xl">
              <CardHeader>
                <CardTitle className="text-lg font-bold">Share Admission Inquiry Link</CardTitle>
                <CardDescription>
                  Share your library's public admission inquiry page via WhatsApp, copy link, or display the QR code for prospective students.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ShareInquirySection library={library} />
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="access_links" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="rounded-1xl border-none shadow-sm overflow-hidden bg-white">
              <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 rounded-xl text-blue-600">
                      <User size={20} />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-black">Student Portal</CardTitle>
                      <CardDescription className="text-xs font-bold uppercase tracking-wider">For Student Login & Records</CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="flex flex-col items-center gap-6">
                  <div className="p-4 bg-white rounded-3xl shadow-xl border border-slate-100 ring-8 ring-slate-50 overflow-hidden">
                    <QRCodeSVG 
                      value={`${window.location.origin}/s/${library?.slug || library?.code}`} 
                      size={160} 
                      level="H"
                      imageSettings={library?.branding?.logoUrl ? {
                        src: library.branding.logoUrl,
                        x: undefined,
                        y: undefined,
                        height: 35,
                        width: 35,
                        excavate: true,
                      } : undefined}
                    />
                  </div>
                  
                  <div className="w-full space-y-3">
                    <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <code className="text-xs font-mono flex-1 truncate">{`${window.location.origin}/s/${library?.slug || library?.code}`}</code>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-primary" onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/s/${library?.slug || library?.code}`);
                        toast.success("Student login URL copied!");
                      }}>
                        <Copy size={16} />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-1xl border-none shadow-sm overflow-hidden bg-white">
              <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-100 rounded-xl text-purple-600">
                      <Shield size={20} />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-black">Admin Portal</CardTitle>
                      <CardDescription className="text-xs font-bold uppercase tracking-wider">For Staff & Admin Login</CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="flex flex-col items-center gap-6">
                  <div className="p-4 bg-white rounded-3xl shadow-xl border border-slate-100 ring-8 ring-slate-50 overflow-hidden">
                    <QRCodeSVG 
                      value={`${window.location.origin}/a/${library?.slug || library?.code}`} 
                      size={160} 
                      level="H"
                      imageSettings={library?.branding?.logoUrl ? {
                        src: library.branding.logoUrl,
                        x: undefined,
                        y: undefined,
                        height: 35,
                        width: 35,
                        excavate: true,
                      } : undefined}
                    />
                  </div>
                  
                  <div className="w-full space-y-3">
                    <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <code className="text-xs font-mono flex-1 truncate">{`${window.location.origin}/a/${library?.slug || library?.code}`}</code>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-primary" onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/a/${library?.slug || library?.code}`);
                        toast.success("Admin login URL copied!");
                      }}>
                        <Copy size={16} />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-1xl border-none shadow-sm overflow-hidden bg-white">
              <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-orange-100 rounded-xl text-orange-600">
                      <MessageSquare size={20} />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-black">Public Inquiry</CardTitle>
                      <CardDescription className="text-xs font-bold uppercase tracking-wider">For New Registrations</CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="flex flex-col items-center gap-6">
                  <div className="p-4 bg-white rounded-3xl shadow-xl border border-slate-100 ring-8 ring-slate-50 overflow-hidden">
                    <QRCodeSVG 
                      value={`${window.location.origin}/inquiry/${library?.id}`} 
                      size={160} 
                      level="H"
                      imageSettings={library?.branding?.logoUrl ? {
                        src: library.branding.logoUrl,
                        x: undefined,
                        y: undefined,
                        height: 35,
                        width: 35,
                        excavate: true,
                      } : undefined}
                    />
                  </div>
                  
                  <div className="w-full space-y-3">
                    <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <code className="text-xs font-mono flex-1 truncate">{`${window.location.origin}/inquiry/${library?.id}`}</code>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-primary" onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/inquiry/${library?.id}`);
                        toast.success("Inquiry URL copied!");
                      }}>
                        <Copy size={16} />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          {/* Header row with Title and Save Button */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <SettingsIcon className="h-6 w-6 text-primary" />
                Library Settings
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 font-semibold mt-1">Manage your library's profile and preferences</p>
            </div>
            
            {(user.role === 'library-admin' || user.role === 'library-staff') && (
              <Button 
                className="w-full sm:w-auto rounded-xl bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all font-bold h-11 px-8 text-sm shrink-0 flex items-center justify-center gap-1.5"
                disabled={saving}
                onClick={async () => {
                  const errors: Record<string, string> = {};
                  if (library.gstNumber && !validateGST(library.gstNumber)) {
                    errors.gstNumber = 'Invalid GST format';
                  }
                  if (library.ownerPhone && !validatePhone(library.ownerPhone)) {
                    errors.ownerPhone = 'Invalid phone number';
                  }
                  
                  if (Object.keys(errors).length > 0) {
                    setFormErrors(errors);
                    toast.error('Please fix the errors before saving');
                    return;
                  }

                  setSaving(true);
                  try {
                    const { id, ...data } = library;
                    const secretData: any = {};
                    let hasSecrets = false;
                    if (data.razorpayKeySecret !== undefined && data.razorpayKeySecret !== '') {
                      secretData.razorpayKeySecret = data.razorpayKeySecret;
                      hasSecrets = true;
                    }
                    if (data.razorpayWebhookSecret !== undefined && data.razorpayWebhookSecret !== '') {
                      secretData.razorpayWebhookSecret = data.razorpayWebhookSecret;
                      hasSecrets = true;
                    }
                    if (hasSecrets) {
                      await setDoc(doc(db, 'library_secrets', id), secretData, { merge: true });
                    }
                    delete data.razorpayKeySecret;
                    delete data.razorpayWebhookSecret;
                    
                    await updateDoc(doc(db, 'libraries', id), data);
                    setFormErrors({});
                    if (logoChanged) {
                      toast.success('Logo updated successfully');
                      setLogoChanged(false);
                    } else {
                      toast.success('Library settings updated');
                    }
                  } catch (e) {
                    toast.error('Failed to update settings');
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-1.5" />
                    Save Library Settings
                  </>
                )}
              </Button>
            )}
          </div>

          {/* 2-Column layout for Settings */}
          <div className={cn("grid grid-cols-1 gap-6 items-stretch", user.role === 'library-admin' ? "md:grid-cols-2" : "w-full")}>
            
            {/* Left Column: Library Management */}
            <Card className="border border-slate-100 shadow-sm flex flex-col justify-between overflow-hidden">
              <CardHeader className="pb-4 border-b border-slate-50 bg-slate-50/30">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-xl shrink-0">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold text-slate-800">Library Management</CardTitle>
                    <CardDescription className="text-xs text-slate-500">Update your library details and contact information.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4 pt-5 flex-1">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="libName" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Library Name *</Label>
                  <Input 
                    id="libName" 
                    value={library?.name || ''} 
                    disabled 
                    className="bg-slate-50 cursor-not-allowed border-slate-100 rounded-xl h-11 font-medium"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="libCode" className="text-[10px] font-black uppercase tracking-normal text-primary">Library Join Code</Label>
                    {(library?.code || library?.slug || library?.id) && (
                      <button 
                        type="button"
                        onClick={() => {
                          const codeToCopy = library?.code || library?.slug || library?.id || '';
                          navigator.clipboard.writeText(codeToCopy);
                          toast.success('Library Code copied to clipboard!');
                        }}
                        className="text-[10px] font-bold text-primary flex items-center gap-1 hover:underline"
                      >
                        <Copy className="h-3 w-3" /> Copy Code
                      </button>
                    )}
                  </div>
                  <Input 
                    id="libCode" 
                    value={library?.code || library?.slug || library?.id || '--'} 
                    readOnly
                    className="bg-primary/5 text-primary border-primary/20 rounded-xl h-11 font-mono font-black"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="libManagedBy" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Managed By / Super Admin</Label>
                  <Input 
                    id="libManagedBy" 
                    value={library?.ownerName || 'Codingnest Admin'} 
                    disabled 
                    className="bg-slate-50 cursor-not-allowed border-slate-100 rounded-xl h-11 font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="libPhone" className={cn("text-[10px] font-black uppercase tracking-normal", formErrors.ownerPhone ? "text-red-500" : "text-slate-400")}>Contact Phone <span className="text-red-500">*</span></Label>
                    <Input 
                      id="libPhone" 
                      value={library.ownerPhone || ''} 
                      className={cn("rounded-xl h-11 border-slate-200 focus:border-primary font-medium", formErrors.ownerPhone && "border-red-500 focus-visible:ring-red-500")}
                      onChange={(e) => setLibrary({...library, ownerPhone: normalizePhone(e.target.value)})}
                    />
                    {formErrors.ownerPhone && (
                      <p className="text-[10px] font-bold text-red-500 mt-1">{formErrors.ownerPhone}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="libGST" className={cn("text-[10px] font-black uppercase tracking-normal", formErrors.gstNumber ? "text-red-500" : "text-slate-400")}>GST Number (Optional)</Label>
                    <Input 
                      id="libGST" 
                      placeholder="Enter GST Number"
                      className={cn("rounded-xl h-11 border-slate-200 focus:border-primary font-mono", formErrors.gstNumber && "border-red-500 focus-visible:ring-red-500")}
                      value={library.gstNumber || ''} 
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setLibrary({...library, gstNumber: val});
                      }}
                    />
                    {formErrors.gstNumber && <p className="text-[10px] font-bold text-red-500 mt-1">{formErrors.gstNumber}</p>}
                    {!formErrors.gstNumber && <p className="text-[9px] text-slate-400 uppercase font-bold tracking-tight mt-1">Format: 22AAAAA0000A1Z5</p>}
                  </div>
                </div>
                
                <div className="grid gap-2 pt-2">
                  <Label className="text-xs font-bold text-slate-700">Library Logo</Label>
                  <div 
                    className={cn(
                      "border border-dashed rounded-xl p-4 flex flex-col items-center justify-center gap-2 transition-all bg-slate-50/30",
                      dragActive ? "border-primary bg-primary/5" : "border-slate-200 hover:border-slate-300",
                      logoError ? "border-red-500 bg-red-50/10" : ""
                    )}
                    onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true); }}
                    onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true); }}
                    onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragActive(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) {
                        setLogoError(null);
                        if (!file.type.startsWith('image/')) {
                          setLogoError('Only image files are allowed.');
                          toast.error('Only image files are allowed.');
                          return;
                        }
                        if (file.size > 1024 * 1024) {
                          setLogoError('Image size exceeds 1MB limit.');
                          toast.error('Image size exceeds 1MB limit.');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setLibrary({
                            ...library,
                            branding: {
                              ...library.branding,
                              logoUrl: reader.result as string,
                              primaryColor: library.branding?.primaryColor || '#000000',
                              backgroundColorAccent: library.branding?.backgroundColorAccent || '#ffffff',
                              textColor: library.branding?.textColor || '#000000',
                              enableCustomTheme: library.branding?.enableCustomTheme || false
                            }
                          });
                          setLogoChanged(true);
                          toast.info('Logo preview loaded. Click "Save Library Settings" below to apply.');
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  >
                    <div className="flex items-center gap-4 w-full">
                      <div className="h-[65px] w-[65px] rounded-xl border border-slate-200 overflow-hidden flex items-center justify-center bg-slate-50 shrink-0 shadow-inner">
                        {library.branding?.logoUrl ? (
                          <img src={library.branding.logoUrl} alt="Library Logo" className="max-h-[65px] max-w-[65px] object-contain rounded-lg" />
                        ) : (
                          <Building2 className="h-6 w-6 text-slate-300" />
                        )}
                      </div>
                      <div className="flex-1 space-y-1">
                        <label className="text-xs font-bold text-slate-600 block cursor-pointer hover:text-primary">
                          <span>Drag & drop logo here, or <span className="text-primary underline">browse file</span></span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setLogoError(null);
                                if (!file.type.startsWith('image/')) {
                                  setLogoError('Only image files are allowed.');
                                  toast.error('Only image files are allowed.');
                                  return;
                                }
                                if (file.size > 1024 * 1024) {
                                  setLogoError('Image size exceeds 1MB limit.');
                                  toast.error('Image size exceeds 1MB limit.');
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  setLibrary({
                                    ...library,
                                    branding: {
                                      ...library.branding,
                                      logoUrl: reader.result as string,
                                      primaryColor: library.branding?.primaryColor || '#000000',
                                      backgroundColorAccent: library.branding?.backgroundColorAccent || '#ffffff',
                                      textColor: library.branding?.textColor || '#000000',
                                      enableCustomTheme: library.branding?.enableCustomTheme || false
                                    }
                                  });
                                  setLogoChanged(true);
                                  toast.info('Logo preview loaded. Click "Save Library Settings" below to apply.');
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                        </label>
                        <p className="text-[10px] text-slate-400">Max size: 1MB. Max display size: 65x65px (PNG, JPG).</p>
                      </div>
                      {library.branding?.logoUrl && (
                        <Button
                          variant="ghost"
                          size="icon"
                          type="button"
                          onClick={() => {
                            setLibrary({ ...library, branding: { ...library.branding!, logoUrl: '' } });
                            setLogoChanged(true);
                            toast.info('Logo removed from preview. Click "Save Library Settings" below to apply.');
                          }}
                          className="h-8 w-8 rounded-xl text-red-500 hover:bg-red-50 hover:text-red-600 shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    {logoError && (
                      <p className="text-[10px] font-bold text-red-500 w-full mt-1 text-left">{logoError}</p>
                    )}
                  </div>

                  {/* Library Operating Hours & Shift Timings */}
                  <div className="space-y-4 pt-4 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-primary" />
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Operating Hours & Shift Timings</span>
                      </div>
                      <Badge variant="outline" className="text-[9px] font-extrabold border-slate-200 text-slate-600 bg-slate-50">
                        {library.is24Hours ?? true ? '24x7 Open' : `${library.openTime || '06:00 AM'} - ${library.closeTime || '11:00 PM'}`}
                      </Badge>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 bg-slate-50/80 rounded-2xl border border-slate-200/80">
                        <input
                          type="checkbox"
                          id="is24HoursSettingCheck"
                          className="rounded border-slate-300 text-primary focus:ring-primary h-4 w-4 shrink-0 cursor-pointer"
                          checked={library.is24Hours ?? true}
                          onChange={(e) => {
                            setLibrary(prev => prev ? { ...prev, is24Hours: e.target.checked } : null);
                          }}
                        />
                        <div className="space-y-0.5">
                          <Label htmlFor="is24HoursSettingCheck" className="text-xs font-bold text-slate-800 cursor-pointer">
                            24 Hours Round-the-Clock (24x7 Open)
                          </Label>
                          <p className="text-[10px] text-slate-500">
                            Default mode. Library operates 24/7 with round-the-clock booking slots.
                          </p>
                        </div>
                      </div>

                      {!(library.is24Hours ?? true) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 animate-in fade-in slide-in-from-top-1">
                          <div className="flex flex-col gap-1.5">
                            <Label className="text-[10px] font-black uppercase text-slate-500">
                              Opening Time
                            </Label>
                            <Select
                              value={library.openTime || '06:00 AM'}
                              onValueChange={(val) => setLibrary(prev => prev ? { ...prev, openTime: val } : null)}
                            >
                              <SelectTrigger className="h-10 text-xs font-bold rounded-xl border-slate-200 bg-white">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="rounded-xl max-h-48">
                                {generateTimeOptions().map(time => (
                                  <SelectItem key={time} value={time} className="text-xs font-medium">
                                    {time}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <Label className="text-[10px] font-black uppercase text-slate-500">
                              Closing Time
                            </Label>
                            <Select
                              value={library.closeTime || '11:00 PM'}
                              onValueChange={(val) => setLibrary(prev => prev ? { ...prev, closeTime: val } : null)}
                            >
                              <SelectTrigger className="h-10 text-xs font-bold rounded-xl border-slate-200 bg-white">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="rounded-xl max-h-48">
                                {generateTimeOptions().map(time => (
                                  <SelectItem key={time} value={time} className="text-xs font-medium">
                                    {time}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="sm:col-span-2 pt-1 text-[11px] font-bold text-primary flex items-center justify-between border-t border-slate-200/60 mt-1">
                            <span>Configured Daily Operating Duration:</span>
                            <span className="bg-primary/10 text-primary px-2.5 py-0.5 rounded-lg font-black">
                              {getLibraryOperatingHours(library).totalHours} Hours / Day
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Custom PWA & Dynamic Multi-Tenant Branding Details */}
                  <div className="space-y-4 pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <SettingsIcon className="h-4 w-4 text-primary" />
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">App Branding</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="brandShortName" className="text-[10px] font-black uppercase tracking-normal text-slate-400">App Short Name</Label>
                        <Input 
                          id="brandShortName" 
                          placeholder="e.g. CodingNxt"
                          value={library.branding?.shortName || ''} 
                          className="rounded-xl h-11 border-slate-200 focus:border-primary font-medium"
                          onChange={(e) => {
                            const value = e.target.value.substring(0, 12);
                            setLibrary({
                              ...library,
                              branding: {
                                ...library.branding,
                                shortName: value,
                                primaryColor: library.branding?.primaryColor || '#2563eb',
                                backgroundColorAccent: library.branding?.backgroundColorAccent || '#f8fafc',
                                textColor: library.branding?.textColor || '#000000',
                                enableCustomTheme: library.branding?.enableCustomTheme ?? true
                              }
                            });
                          }}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="brandThemeColor" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Primary Brand Color</Label>
                        <div className="flex gap-2">
                          <Input 
                            id="brandThemeColor" 
                            type="color"
                            value={library.branding?.primaryColor || '#2563eb'} 
                            className="w-11 h-11 p-1 rounded-xl border border-slate-200 cursor-pointer shrink-0"
                            onChange={(e) => {
                              setLibrary({
                                ...library,
                                branding: {
                                  ...library.branding,
                                  primaryColor: e.target.value,
                                  shortName: library.branding?.shortName || '',
                                  backgroundColorAccent: library.branding?.backgroundColorAccent || '#f8fafc',
                                  textColor: library.branding?.textColor || '#000000',
                                  enableCustomTheme: library.branding?.enableCustomTheme ?? true
                                }
                              });
                            }}
                          />
                          <Input 
                            type="text"
                            value={library.branding?.primaryColor || '#2563eb'} 
                            className="rounded-xl h-11 border-slate-200 font-mono text-xs flex-1"
                            onChange={(e) => {
                              setLibrary({
                                ...library,
                                branding: {
                                  ...library.branding,
                                  primaryColor: e.target.value,
                                  shortName: library.branding?.shortName || '',
                                  backgroundColorAccent: library.branding?.backgroundColorAccent || '#f8fafc',
                                  textColor: library.branding?.textColor || '#000000',
                                  enableCustomTheme: library.branding?.enableCustomTheme ?? true
                                }
                              });
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="brandBgColor" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Splash Background Color</Label>
                        <div className="flex gap-2">
                          <Input 
                            id="brandBgColor" 
                            type="color"
                            value={library.branding?.backgroundColorAccent || '#f8fafc'} 
                            className="w-11 h-11 p-1 rounded-xl border border-slate-200 cursor-pointer shrink-0"
                            onChange={(e) => {
                              setLibrary({
                                ...library,
                                branding: {
                                  ...library.branding,
                                  backgroundColorAccent: e.target.value,
                                  shortName: library.branding?.shortName || '',
                                  primaryColor: library.branding?.primaryColor || '#2563eb',
                                  textColor: library.branding?.textColor || '#000000',
                                  enableCustomTheme: library.branding?.enableCustomTheme ?? true
                                }
                              });
                            }}
                          />
                          <Input 
                            type="text"
                            value={library.branding?.backgroundColorAccent || '#f8fafc'} 
                            className="rounded-xl h-11 border-slate-200 font-mono text-xs flex-1"
                            onChange={(e) => {
                              setLibrary({
                                ...library,
                                branding: {
                                  ...library.branding,
                                  backgroundColorAccent: e.target.value,
                                  shortName: library.branding?.shortName || '',
                                  primaryColor: library.branding?.primaryColor || '#2563eb',
                                  textColor: library.branding?.textColor || '#000000',
                                  enableCustomTheme: library.branding?.enableCustomTheme ?? true
                                }
                              });
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-3 pt-6">
                        <input 
                          type="checkbox"
                          id="brandEnableCustom"
                          className="rounded border-slate-300 text-primary focus:ring-primary h-4 w-4 shrink-0"
                          checked={library.branding?.enableCustomTheme ?? true}
                          onChange={(e) => {
                            setLibrary({
                              ...library,
                              branding: {
                                ...library.branding,
                                enableCustomTheme: e.target.checked,
                                shortName: library.branding?.shortName || '',
                                primaryColor: library.branding?.primaryColor || '#2563eb',
                                backgroundColorAccent: library.branding?.backgroundColorAccent || '#f8fafc',
                                textColor: library.branding?.textColor || '#000000'
                              }
                            });
                          }}
                        />
                        <div className="space-y-0.5">
                          <Label htmlFor="brandEnableCustom" className="text-xs font-bold text-slate-700 cursor-pointer">Enable Custom App Branding</Label>
                          <p className="text-[10px] text-slate-400">Applies theme, colors and name to Student app portal instantly.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Right Column: Payment Configuration */}
            {user.role === 'library-admin' && (
              <Card className="border border-slate-100 shadow-sm flex flex-col justify-between overflow-hidden">
                <CardHeader className="pb-4 border-b border-slate-50 bg-slate-50/30">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-xl shrink-0">
                      <CreditCard className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold text-slate-800">Payment Configuration</CardTitle>
                      <CardDescription className="text-xs text-slate-500">Configure how you want to collect student payments.</CardDescription>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-5 flex-1">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="paymentMode" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Payment Mode *</Label>
                    <Select 
                      value={library.paymentMode || 'manual'} 
                      onValueChange={(v: any) => setLibrary({...library, paymentMode: v})}
                    >
                      <SelectTrigger className="rounded-xl h-11 border-slate-200 focus:border-primary font-medium bg-white">
                        <SelectValue placeholder="Select Payment Mode" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="manual">Manual (Admin marks paid)</SelectItem>
                        <SelectItem value="automatic">Automatic (Payment Gateway)</SelectItem>
                        <SelectItem value="both">Both (Manual & Automatic)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Razorpay Configuration block */}
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                       <div className="flex items-center gap-1.5">
                         <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                         <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Razorpay Gateway Configuration</span>
                       </div>
                       {(library.paymentMode === 'automatic' || library.paymentMode === 'both') ? (
                         <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[8px] uppercase font-bold py-0.5 px-1.5 rounded-md shrink-0">Active</Badge>
                       ) : (
                         <Badge variant="outline" className="text-[8px] uppercase opacity-50 font-bold py-0.5 px-1.5 rounded-md shrink-0">Inactive</Badge>
                       )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="razorpayKeyId" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Razorpay Key ID</Label>
                        <Input 
                          id="razorpayKeyId" 
                          placeholder="rzp_live_..."
                          value={library.razorpayKeyId || ''} 
                          className="rounded-xl h-11 border-slate-200 focus:border-primary font-mono text-xs"
                          onChange={(e) => setLibrary({...library, razorpayKeyId: e.target.value})}
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="razorpayKeySecret" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Razorpay Key Secret</Label>
                        <Input 
                          id="razorpayKeySecret" 
                          type="password"
                          placeholder="••••••••••••••••"
                          value={library.razorpayKeySecret || ''} 
                          className="rounded-xl h-11 border-slate-200 focus:border-primary font-mono text-xs"
                          onChange={(e) => setLibrary({...library, razorpayKeySecret: e.target.value})}
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400 italic leading-snug">
                      Enter your Razorpay live credentials to enable automatic payment confirmation.
                    </p>
                  </div>

                  {/* UPI Settings block */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="upiId" className="text-[10px] font-black uppercase tracking-normal text-slate-400">UPI ID (for Manual/Scanner)</Label>
                      <Input 
                        id="upiId" 
                        placeholder="e.g. library@okbank"
                        value={library.upiId || ''} 
                        className="rounded-xl h-11 border-slate-200 focus:border-primary font-medium"
                        onChange={(e) => setLibrary({...library, upiId: e.target.value})}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="paymentAccountName" className="text-[10px] font-black uppercase tracking-normal text-slate-400">Payee Name</Label>
                      <Input 
                        id="paymentAccountName" 
                        placeholder="Registered Name on UPI"
                        value={library.paymentAccountName || ''} 
                        className="rounded-xl h-11 border-slate-200 focus:border-primary font-medium"
                        onChange={(e) => setLibrary({...library, paymentAccountName: e.target.value})}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

          </div>

          {/* Account Compliance card displayed full width below */}
          <Card className="border border-slate-100 shadow-sm overflow-hidden">
            <CardContent className="p-5 sm:p-6 bg-slate-50/50">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="p-3 bg-primary/10 rounded-xl shrink-0 self-start sm:self-auto">
                  <ShieldCheck className="h-6 w-6 text-primary" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-slate-800 text-sm sm:text-base">Account Compliance</h3>
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                    Ensure your library details and GST information are up to date for accurate billing and tax compliance. These details will be used in your monthly invoices.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          {user.role === 'super-admin' && (
            <Card className="border border-red-100 shadow-sm overflow-hidden">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-red-50 text-red-600 rounded-xl">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-red-900">Danger Zone</h3>
                </div>
                <p className="text-sm text-red-700/70 mb-6 leading-relaxed">
                  These actions are irreversible. Please proceed with extreme caution.
                </p>
                <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-red-100 max-w-md">
                   <div>
                     <p className="text-sm font-bold text-slate-900">Delete Library Data</p>
                     <p className="text-[10px] text-slate-500">Wipe all students and logs</p>
                   </div>
                   <Button variant="destructive" size="sm" className="rounded-lg h-8 px-4 opacity-50 cursor-not-allowed" disabled>
                     Locked
                   </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
        </TabsContent>
      </Tabs>

      <Dialog open={!!viewingInvoice} onOpenChange={(open) => !open && setViewingInvoice(null)}>
        <DialogContent className="p-0 border-none bg-transparent max-w-2xl shadow-none">
          {viewingInvoice && library && (
            <InvoiceModernView 
              invoice={viewingInvoice} 
              library={library} 
              onDownload={() => downloadInvoicePDF(viewingInvoice, library)}
              onClose={() => setViewingInvoice(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* 🚀 SHARED PLATFORM PAYMENT DIALOG */}
      <Dialog open={!!payingInvoice} onOpenChange={(open) => {
        if (!open) {
          closePaymentDialog();
        }
      }}>
        <DialogContent className="rounded-3xl max-w-sm p-0 overflow-hidden">
          <div className="max-h-[85vh] overflow-y-auto p-6">
            <DialogHeader className="text-center pb-2">
              <DialogTitle className="text-xl font-bold">Platform Fee Payment</DialogTitle>
              {payingInvoice && <p className="text-xs text-slate-500 mt-1">Invoice for {payingInvoice.billingMonth}</p>}
            </DialogHeader>
          
          {payingInvoice && (
            <>
              {platformConfig?.upiId ? (
                <>
                  <div className="flex flex-col items-center justify-center p-4 space-y-6">
                    <div className="w-full space-y-3">
                      {platformConfig?.razorpayKeyId && (
                        <Button 
                          onClick={handlePlatformRazorpayPayment}
                          disabled={isPaymentSimulating}
                          className="w-full flex items-center justify-center gap-3 p-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-500/20 text-sm h-auto py-3.5"
                        >
                          <CreditCard className="w-4 h-4" />
                          Pay Online via Razorpay ₹{payingInvoice.finalAmount}
                        </Button>
                      )}

                      <Button 
                        onClick={() => {
                          const cleanName = platformConfig.name.replace(/[^a-zA-Z0-9 ]/g, '').trim();
                          const upiLink = `upi://pay?pa=${platformConfig.upiId}&pn=${encodeURIComponent(cleanName)}&am=${payingInvoice.finalAmount}&cu=INR`;
                          window.location.href = upiLink;
                          toast.info('Opening UPI app...');
                        }}
                        className="w-full flex items-center justify-center gap-3 p-4 bg-primary hover:bg-primary/90 text-white rounded-1xl font-bold transition-all shadow-lg shadow-primary/20 group text-sm h-auto py-3"
                      >
                        <ExternalLink className="w-4 h-4 group-hover:scale-110 transition-transform" />
                        Pay via UPI ₹{payingInvoice.finalAmount}
                      </Button>

                      <div className="relative py-1">
                        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-100" /></div>
                        <div className="relative flex justify-center text-[10px] uppercase"><span className="bg-white px-4 text-slate-400 font-bold tracking-normal">or scan QR</span></div>
                      </div>
                    </div>

                    <div className="bg-white p-3 rounded-1xl shadow-xl ring-4 ring-slate-50 border border-slate-100">
                      <QRCode 
                        value={`upi://pay?pa=${platformConfig.upiId}&pn=${encodeURIComponent(platformConfig.name.replace(/[^a-zA-Z0-9 ]/g, '').trim())}&am=${payingInvoice.finalAmount}&cu=INR`} 
                        size={150} 
                      />
                    </div>

                    <div className="w-full bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between group">
                      <div className="overflow-hidden">
                        <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">UPI ID</p>
                        <p className="font-mono text-xs font-bold text-slate-600 truncate">{platformConfig.upiId}</p>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="icon-xs" 
                        className="rounded-lg hover:bg-white hover:shadow-sm"
                        onClick={async () => {
                          const success = await copyToClipboard(platformConfig.upiId);
                          if (success) toast.success('UPI ID copied to clipboard');
                        }}
                      >
                        <Copy className="w-3 h-3 text-slate-400" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-4 px-2">
                    <div className="space-y-2">
                      <Label htmlFor="invoiceTxId" className="text-[10px] font-black uppercase tracking-wider text-slate-400">Transaction ID / UTR Number</Label>
                      <Input 
                        id="invoiceTxId"
                        placeholder="e.g. 123456789012"
                        value={invoiceTxId}
                        onChange={(e) => setInvoiceTxId(e.target.value)}
                        className="rounded-xl border-slate-200 h-9"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="invoiceScreenshot" className="text-[10px] font-black uppercase tracking-wider text-slate-400">Payment Screenshot (Optional if ID provided)</Label>
                      <Input 
                        id="invoiceScreenshot"
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          setScreenshotError(null);
                          if (file) {
                            const maxSizeBytes = 5 * 1024 * 1024;
                            if (file.size > maxSizeBytes) {
                              setScreenshotError("File size must be less than or equal to 5 MB.");
                              setScreenshotName('');
                              setInvoiceScreenshot(null);
                              if (e.target) {
                                e.target.value = '';
                              }
                              return;
                            }
                            setScreenshotName(file.name);
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setInvoiceScreenshot(reader.result as string);
                            };
                            reader.readAsDataURL(file);
                          } else {
                            setScreenshotName('');
                            setInvoiceScreenshot(null);
                          }
                        }}
                        className="rounded-xl border-slate-200 h-9 cursor-pointer text-[10px]"
                      />
                      {screenshotName && !screenshotError && (
                        <p className="text-[10px] text-green-600 font-bold mt-1">Selected: {screenshotName}</p>
                      )}
                      {screenshotError && (
                        <p className="text-[10px] text-red-600 font-bold mt-1">{screenshotError}</p>
                      )}
                    </div>
                  </div>

                  <DialogFooter className="bg-slate-50 rounded-b-3xl -mx-4 -mb-4 p-4 mt-2 flex-col sm:flex-col gap-3">
                      <p className="text-center text-[10px] text-slate-500 font-medium leading-relaxed">
                        The Super Admin will verify your transaction details and mark the invoice as paid.
                      </p>
                      <Button 
                        onClick={handleSimulatePlatformPayment} 
                        disabled={isPaymentSimulating || !!screenshotError}
                        className="w-full rounded-xl h-12 font-bold text-sm shadow-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-1.5"
                      >
                        {isPaymentSimulating && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isPaymentSimulating ? "Submitting..." : "Submit Payment Details"}
                      </Button>
                      <Button 
                        variant="ghost"
                        onClick={closePaymentDialog}
                        disabled={isPaymentSimulating}
                        className="w-full rounded-xl h-10 font-medium text-xs text-slate-500 hover:text-slate-800"
                      >
                        Cancel
                      </Button>
                  </DialogFooter>
                </>
              ) : (
                <div className="p-8 text-center text-slate-500">
                  <AlertTriangle className="mx-auto h-12 w-12 text-orange-400 mb-4" />
                  <p className="text-sm font-medium">Platform payment configuration is missing. Please contact the administrator directly.</p>
                </div>
              )}
            </>
          )}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* REVIEW PAYMENT DIALOG */}
      <Dialog open={!!verifyingBill} onOpenChange={(open) => {
        if (!open) {
          setVerifyingBill(null);
          setRejectionReason('');
        }
      }}>
        <DialogContent className="rounded-3xl max-w-md overflow-hidden p-0">
          {verifyingBill && (
            <>
              <DialogHeader className="bg-slate-50 p-6 border-b border-slate-100">
                <DialogTitle className="text-xl font-bold">Payment Verification</DialogTitle>
                <DialogDescription className="text-xs">
                  Reviewing payment for <span className="font-bold text-slate-900">{verifyingBill.student?.name || 'Student'}</span> for amount <span className="font-bold text-success">₹{verifyingBill.bill.amount}</span>
                </DialogDescription>
              </DialogHeader>
              
              <ScrollArea className="max-h-[60vh]">
                <div className="p-6 space-y-6">
                  <div className="grid gap-4">
                    {verifyingBill.bill.transactionId && (
                      <div className="bg-slate-50 p-4 rounded-1xl border border-slate-100">
                        <Label className="text-[10px] font-black text-slate-400 uppercase tracking-normal mb-1 block">Transaction ID / UTR</Label>
                        <div className="flex items-center justify-between">
                          <p className="font-mono text-sm font-bold text-slate-800 tracking-tight">{verifyingBill.bill.transactionId}</p>
                          <Button 
                            variant="ghost" 
                            size="icon-xs" 
                            onClick={() => {
                              copyToClipboard(verifyingBill.bill.transactionId!);
                              toast.success('ID copied');
                            }}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                    
                    {verifyingBill.bill.screenshotUrl ? (
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black text-slate-400 uppercase tracking-normal block">Payment Receipt</Label>
                        <div className="relative group overflow-hidden rounded-1xl border border-slate-200 bg-black/5 flex items-center justify-center min-h-[200px]">
                          <img 
                            src={verifyingBill.bill.screenshotUrl} 
                            alt="Payment screenshot" 
                            className="max-w-full h-auto object-contain max-h-[500px] transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button 
                              variant="secondary" 
                              size="sm" 
                              className="rounded-full font-bold shadow-xl"
                              onClick={() => {
                                const a = document.createElement('a');
                                a.href = verifyingBill.bill.screenshotUrl!;
                                a.download = `receipt_${verifyingBill.student?.name || 'student'}.jpg`;
                                a.click();
                              }}
                            >
                              <ExternalLink className="w-4 h-4 mr-2" />
                              Download Receipt
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 p-4 rounded-1xl border border-slate-100 flex items-center gap-3">
                        <div className="p-2 bg-orange-100 rounded-lg text-orange-600">
                           <Clock className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">No Payment Receipt Provided</p>
                          <p className="text-[10px] text-slate-500 font-medium">Verify via bank statement or cash collection.</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {verifyingBill.bill.rejectionHistory && verifyingBill.bill.rejectionHistory.length > 0 && (
                    <div className="bg-red-50/50 p-4 rounded-1xl border border-red-100 space-y-3">
                       <p className="text-[10px] font-black text-red-400 uppercase tracking-normal">Rejection History</p>
                       <div className="space-y-2">
                         {verifyingBill.bill.rejectionHistory.map((h, i) => (
                           <div key={i} className="text-xs text-red-700 bg-white p-2 rounded-lg border border-red-50 flex justify-between gap-4">
                             <span>{h.reason}</span>
                             <span className="text-[10px] text-red-300 font-bold whitespace-nowrap">{h.date ? format(new Date(h.date), 'MMM dd') : '--'}</span>
                           </div>
                         ))}
                       </div>
                    </div>
                  )}

                  <div className="pt-6 border-t border-dashed border-slate-200 space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="rejection-reason" className="text-sm font-bold text-slate-700">Rejection Reason</Label>
                        <span className="text-[10px] font-bold text-red-500 uppercase bg-red-50 px-2 py-0.5 rounded-full">Required for rejection</span>
                      </div>
                      <Select onValueChange={(val) => setRejectionReason(val as string)} value={rejectionReason}>
                        <SelectTrigger className="rounded-xl border-slate-200 h-11">
                          <SelectValue placeholder="Select or type a reason..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Invalid Transaction ID">Invalid Transaction ID</SelectItem>
                          <SelectItem value="Payment Failed / Not Received">Payment Failed / Not Received</SelectItem>
                          <SelectItem value="Incorrect Amount">Incorrect Amount</SelectItem>
                          <SelectItem value="Blurry / Unclear Receipt">Blurry / Unclear Receipt</SelectItem>
                          <SelectItem value="Payment Timeout">Payment Timeout</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input 
                        placeholder="Enter custom reason if needed..."
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="rounded-xl border-slate-200 mt-2"
                      />
                    </div>
                  </div>
                </div>
              </ScrollArea>

              <DialogFooter className="p-6 bg-slate-50 border-t border-slate-100 flex-row sm:justify-between gap-3">
                <Button
                  variant="outline"
                  className="flex-1 rounded-1xl h-12 font-bold border-2 border-red-100 text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 shadow-sm"
                  isLoading={isProcessingReject}
                  disabled={isProcessingApprove}
                  onClick={async () => {
                    if (!rejectionReason.trim()) {
                      toast.error('Rejection reason is compulsory');
                      return;
                    }
                    setIsProcessingReject(true);
                    try {
                      const billRef = doc(db, 'bills', verifyingBill.bill.id);
                      const existingHistory = verifyingBill.bill.rejectionHistory || [];
                      
                      await updateDoc(billRef, { 
                        status: 'rejected', 
                        rejectionReason: rejectionReason,
                        rejectionHistory: [
                          ...existingHistory,
                          { reason: rejectionReason, date: new Date().toISOString() }
                        ]
                      });

                      const q = query(
                        collection(db, 'student_payments'), 
                        where('billId', '==', verifyingBill.bill.id),
                        where('libraryId', '==', library.id)
                      );
                      const pSnap = await getDocs(q);
                      if (!pSnap.empty) {
                        await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {
                          status: 'rejected',
                          rejectionReason: rejectionReason
                        });
                      }

                      const studentObj = verifyingBill.student || students.find(s => s.id === verifyingBill.bill.studentUid || s.uid === verifyingBill.bill.studentUid);
                      const studentId = studentObj?.id || verifyingBill.bill.studentUid;

                      if (studentId) {
                        await updateDoc(doc(db, 'students', studentId), { 
                          paymentStatus: 'rejected',
                          status: 'pending'
                        });
                      }

                      toast.success('Status updated successfully.');
                      
                      if (studentId) {
                        await addDoc(collection(db, 'notifications'), {
                          user_uid: studentId,
                          title: 'Payment Rejected',
                          message: `Payment rejected due to: ${rejectionReason}`,
                          type: 'bill',
                          created_at: serverTimestamp(),
                          read: false
                        }).catch(err => console.error("Notification failed:", err));
                      }

                      setVerifyingBill(null);
                      setRejectionReason('');
                    } catch (e) {
                      handleFirestoreError(e, OperationType.UPDATE, 'bills/rejection');
                      toast.error('Something went wrong. Please try again.');
                    } finally {
                      setIsProcessingReject(false);
                    }
                  }}
                >
                  Reject
                </Button>
                <Button
                  className="flex-1 rounded-1xl h-12 font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-xl"
                  isLoading={isProcessingApprove}
                  disabled={isProcessingReject}
                  onClick={async () => {
                    setIsProcessingApprove(true);
                    try {
                      const billRef = doc(db, 'bills', verifyingBill.bill.id);
                      const billSnap = await getDoc(billRef);
                      const oldBill = billSnap.exists() ? billSnap.data() : null;
                      
                      const billUpdates = { 
                        status: 'paid', 
                        paidAt: serverTimestamp(),
                        rejectionReason: null 
                      };
                      await updateDoc(billRef, billUpdates);
                      
                      await logAudit('APPROVE_BILL', { billId: verifyingBill.bill.id }, 'bill', verifyingBill.bill.id, oldBill, billUpdates);

                      const studentObj = verifyingBill.student || students.find(s => s.id === verifyingBill.bill.studentUid || s.uid === verifyingBill.bill.studentUid);
                      const studentId = studentObj?.id || verifyingBill.bill.studentUid;
                      const studentName = studentObj?.name || 'Unknown';

                      const q = query(
                        collection(db, 'student_payments'), 
                        where('billId', '==', verifyingBill.bill.id),
                        where('libraryId', '==', library.id)
                      );
                      const pSnap = await getDocs(q);
                      if (!pSnap.empty) {
                        const paymentRef = doc(db, 'student_payments', pSnap.docs[0].id);
                        const paymentSnap = await getDoc(paymentRef);
                        const oldPayment = paymentSnap.exists() ? paymentSnap.data() : null;
                        
                        const paymentUpdates = { 
                          status: 'paid', 
                          paidAt: serverTimestamp() 
                        };
                        await updateDoc(paymentRef, paymentUpdates);
                        
                        await logAudit('APPROVE_PAYMENT', { paymentId: pSnap.docs[0].id }, 'student_payment', pSnap.docs[0].id, oldPayment, paymentUpdates);
                      } else {
                        // Create payment record if it doesn't exist (e.g. cash walk-in)
                        const newPaymentData = {
                          studentUid: studentId,
                          studentName: studentName,
                          libraryId: library?.id,
                          amount: verifyingBill.bill.amount,
                          method: 'cash',
                          status: 'paid',
                          paidAt: serverTimestamp(),
                          billId: verifyingBill.bill.id,
                          createdAt: serverTimestamp()
                        };
                        const paymentRef = await addDoc(collection(db, 'student_payments'), newPaymentData);
                        
                        await logAudit('CREATE_PAYMENT', { paymentId: paymentRef.id }, 'student_payment', paymentRef.id, null, newPaymentData);
                      }

                      if (studentId) {
                        let newExpiry = new Date();
                        if (studentObj) {
                          const currentExpiry = (studentObj.expiryDate?.toDate ? studentObj.expiryDate.toDate() : (studentObj.expiryDate instanceof Date ? studentObj.expiryDate : new Date())) || new Date();
                          const isInitialOrExpired = studentObj.status === 'inactive' || currentExpiry < new Date();
                          newExpiry = isInitialOrExpired ? currentExpiry : addMonths(currentExpiry, 1);
                        } else {
                          newExpiry = addMonths(new Date(), 1);
                        }

                        const studentRef = doc(db, 'students', studentId);
                        const studentSnap = await getDoc(studentRef);
                        const oldStudent = studentSnap.exists() ? studentSnap.data() : null;
                        
                        const studentUpdates = { 
                          lastPayment: serverTimestamp(), 
                          status: 'active',
                          paymentStatus: 'paid',
                          expiryDate: newExpiry 
                        };
                        await updateDoc(studentRef, studentUpdates);
                        
                        await logAudit('UPDATE_STUDENT_STATUS', { studentId }, 'student', studentId, oldStudent, studentUpdates);

                        // Send notification within same scope where newExpiry is available
                        await addDoc(collection(db, 'notifications'), {
                          user_uid: studentId,
                          title: 'Payment Verified',
                          message: `Payment verified successfully.`,
                          type: 'bill',
                          created_at: serverTimestamp(),
                          read: false,
                          libraryId: library.id
                        }).catch(err => console.error("Notification failed:", err));
                      }

                      toast.success('Status updated successfully.');

                      setVerifyingBill(null);
                      setRejectionReason('');
                    } catch (e) {
                      handleFirestoreError(e, OperationType.UPDATE, 'bills/approval');
                      toast.error('Something went wrong. Please try again.');
                    } finally {
                      setIsProcessingApprove(false);
                    }
                  }}
                >
                  Mark as Done
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={inquiryActionModal.open} onOpenChange={(open) => setInquiryActionModal({ ...inquiryActionModal, open })}>
        <DialogContent className="rounded-3xl w-[95%] max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-bold text-xl">
              {inquiryActionModal.type === 'convert' && <><CheckCircle2 className="text-success h-6 w-6" /> Convert Inquiry</>}
              {inquiryActionModal.type === 'reject' && <><XCircle className="text-danger h-6 w-6" /> Reject Inquiry</>}
              {inquiryActionModal.type === 'follow_up' && <><Calendar className="text-amber-600 h-6 w-6" /> Complete Follow-up</>}
              {inquiryActionModal.type === 'view_history' && <><Clock className="text-primary h-6 w-6" /> Inquiry History</>}
            </DialogTitle>
            <DialogDescription className="font-medium text-slate-500">
              {inquiryActionModal.inquiry?.name} • {inquiryActionModal.inquiry?.phone}
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            {inquiryActionModal.type === 'view_history' ? (
              <ScrollArea className="h-[350px] pr-4 -mr-2">
                <div className="space-y-6 pl-2">
                  {inquiryActionModal.inquiry?.history?.length ? (
                    inquiryActionModal.inquiry.history.slice().sort((a,b) => (toJSDate(b.date)?.getTime() || 0) - (toJSDate(a.date)?.getTime() || 0)).map((h, i) => (
                      <div key={i} className="flex gap-4 relative">
                        {i !== (inquiryActionModal.inquiry?.history?.length || 0) - 1 && (
                          <div className="absolute left-[15px] top-8 bottom-[-24px] w-0.5 bg-slate-100" />
                        )}
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border-2 z-10 ${
                          h.type === 'convert' ? 'bg-success/10 border-success text-success' :
                          h.type === 'reject' ? 'bg-danger/10 border-danger text-danger' :
                          h.type === 'create' ? 'bg-primary/10 border-primary text-primary' :
                          'bg-amber-100 border-amber-500 text-amber-600'
                        }`}>
                          {h.type === 'convert' && <CheckCircle2 className="h-4 w-4" />}
                          {h.type === 'reject' && <XCircle className="h-4 w-4" />}
                          {h.type === 'create' && <Plus className="h-4 w-4" />}
                          {h.type === 'follow_up' && <Calendar className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 pb-2">
                          <div className="flex justify-between items-center mb-1.5">
                            <span className="text-[10px] font-extrabold text-slate-800 uppercase tracking-normal px-2 py-0.5 rounded-full bg-slate-100">
                              {h.type.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold">
                              {h.date && toJSDate(h.date) ? format(toJSDate(h.date)!, 'MMM dd, hh:mm a') : '...'}
                            </span>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-1xl border border-slate-100 shadow-sm">
                            <p className="text-sm text-slate-600 leading-relaxed">
                              {h.comment}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
                      <MessageSquare className="h-8 w-8 opacity-20" />
                      <p className="text-sm font-medium">No history found for this inquiry.</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            ) : inquiryActionModal.type === 'follow_up' ? (
              <div className="space-y-6">
                {!followUpChoice ? (
                  <div className="grid grid-cols-1 gap-3">
                    <p className="text-sm font-bold text-slate-600 mb-1">What was the outcome of this follow-up?</p>
                    <Button 
                      variant="outline" 
                      className="h-14 rounded-1xl justify-start gap-4 px-6 border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 group transition-all"
                      onClick={() => setFollowUpChoice('joined')}
                    >
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-all text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-slate-900">Student Joined</p>
                        <p className="text-[10px] text-slate-500">Ready for onboarding</p>
                      </div>
                    </Button>
                    <Button 
                      variant="outline" 
                      className="h-14 rounded-1xl justify-start gap-4 px-6 border-slate-200 hover:border-amber-500 hover:bg-amber-50 group transition-all"
                      onClick={() => setFollowUpChoice('reschedule')}
                    >
                      <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center group-hover:bg-amber-500 group-hover:text-white transition-all text-amber-600">
                        <Calendar className="h-4 w-4" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-slate-900">Schedule Next Follow-up</p>
                        <p className="text-[10px] text-slate-500">Call back later</p>
                      </div>
                    </Button>
                    <Button 
                      variant="outline" 
                      className="h-14 rounded-1xl justify-start gap-4 px-6 border-slate-200 hover:border-red-500 hover:bg-red-50 group transition-all"
                      onClick={() => setFollowUpChoice('not_interested')}
                    >
                      <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center group-hover:bg-red-500 group-hover:text-white transition-all text-red-600">
                        <XCircle className="h-4 w-4" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-slate-900">Not Interested</p>
                        <p className="text-[10px] text-slate-500">Lost or closed</p>
                      </div>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 -ml-2 text-slate-500 hover:text-slate-900"
                      onClick={() => setFollowUpChoice(null)}
                    >
                      ← Back to options
                    </Button>
                    
                    <div className="grid gap-2">
                      <Label htmlFor="action-comment" className="font-bold flex items-center justify-between text-slate-700">
                        {followUpChoice === 'not_interested' ? 'Reason for Closing' : 'Conversation Summary'} 
                        <span className="text-[10px] text-red-500 uppercase font-extrabold tracking-wider bg-red-50 px-2 py-0.5 rounded-full">Mandatory</span>
                      </Label>
                      <textarea 
                        id="action-comment"
                        className="w-full min-h-[100px] rounded-1xl border border-slate-200 p-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner bg-slate-50 transition-all focus:bg-white resize-none"
                        placeholder={followUpChoice === 'not_interested' ? "Explain why the student is not interested..." : "Briefly summarize your call/chat..."}
                        value={actionComment}
                        onChange={(e) => setActionComment(e.target.value)}
                      />
                    </div>

                    {followUpChoice === 'reschedule' && (
                      <div className="grid gap-2">
                        <Label htmlFor="action-date" className="font-bold text-slate-700">Next Follow-up Date</Label>
                        <Input 
                          id="action-date"
                          type="date" 
                          className="rounded-xl h-12 shadow-inner border-slate-200 bg-slate-50 focus:bg-white transition-all font-medium"
                          value={actionFollowUpDate}
                          onChange={(e) => setActionFollowUpDate(e.target.value)}
                          min={format(new Date(), 'yyyy-MM-dd')}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="action-comment" className="font-bold flex items-center justify-between text-slate-700">
                    Comment <span className="text-[10px] text-red-500 uppercase font-extrabold tracking-wider bg-red-50 px-2 py-0.5 rounded-full">Mandatory</span>
                  </Label>
                  <textarea 
                    id="action-comment"
                    className="w-full min-h-[120px] rounded-1xl border border-slate-200 p-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner bg-slate-50 transition-all focus:bg-white resize-none"
                    placeholder="Share what happened during the conversation..."
                    value={actionComment}
                    onChange={(e) => setActionComment(e.target.value)}
                  />
                </div>
                
                {(inquiryActionModal.type as any) === 'follow_up' && (
                  <div className="grid gap-2">
                    <Label htmlFor="action-date" className="font-bold text-slate-700">Next Follow-up Date</Label>
                    <Input 
                      id="action-date"
                      type="date" 
                      className="rounded-xl h-12 shadow-inner border-slate-200 bg-slate-50 focus:bg-white transition-all font-medium"
                      value={actionFollowUpDate}
                      onChange={(e) => setActionFollowUpDate(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="ghost" className="rounded-xl font-bold h-11" onClick={() => setInquiryActionModal({ ...inquiryActionModal, open: false })} disabled={isSubmitting}>
              {inquiryActionModal.type === 'view_history' ? 'Close' : 'Cancel'}
            </Button>
            {inquiryActionModal.type !== 'view_history' && (
              <Button 
                className={`rounded-xl px-8 font-bold shadow-lg h-11 flex items-center justify-center gap-1.5 ${
                  inquiryActionModal.type === 'reject' ? 'bg-red-500 hover:bg-red-600 shadow-red-500/20' : 
                  inquiryActionModal.type === 'convert' ? 'bg-success hover:bg-success/90 shadow-success/20' :
                  'bg-primary shadow-primary/20'
                }`}
                onClick={handleProcessInquiryAction}
                disabled={isSubmitting}
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? 'Processing...' : (followUpChoice === 'joined' || inquiryActionModal.type === 'convert' ? 'Proceed to Onboarding' : 'Save Update')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Permanent Delete Student Confirmation Dialog */}
      <Dialog open={!!studentToDelete} onOpenChange={(open) => !open && setStudentToDelete(null)}>
        <DialogContent className="rounded-3xl max-w-md p-6 bg-white shadow-2xl border-0 overflow-hidden z-[110]">
          <DialogHeader className="space-y-1 text-center pb-2">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-red-100 text-red-600">
              <Trash2 className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900">Permanently Delete Student</DialogTitle>
          </DialogHeader>
          <div className="text-center text-sm text-slate-600 py-3 space-y-2">
            <p>
              Are you sure you want to permanently delete <span className="font-extrabold text-primary">{studentToDelete?.name}</span>?
            </p>
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider bg-slate-50 p-2 rounded-xl border border-slate-100">
              Warning: This will delete all associated records (bills, payments, attendance). This action cannot be undone.
            </p>
          </div>
          <div className="flex gap-3 mt-4">
            <Button
              variant="outline"
              className="flex-1 rounded-xl h-11 font-bold border-slate-200 hover:bg-slate-50 text-slate-700"
              onClick={() => setStudentToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1 rounded-xl h-11 font-bold bg-red-600 hover:bg-red-700 text-white"
              onClick={confirmPermanentlyDeleteStudent}
            >
              Permanently Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Bill Confirmation Dialog */}
      <Dialog open={!!billToDelete} onOpenChange={(open) => !open && setBillToDelete(null)}>
        <DialogContent className="rounded-3xl max-w-sm p-6 bg-white shadow-2xl border-0 overflow-hidden z-[110]">
          <DialogHeader className="space-y-1 text-center pb-2">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-red-100 text-red-600">
              <Trash2 className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900">Delete Bill</DialogTitle>
          </DialogHeader>
          <div className="text-center text-sm text-slate-600 py-3">
            Are you sure you want to delete this bill for <span className="font-bold text-slate-800">₹{roundVal(billToDelete?.amount)}</span>? This action is permanent and cannot be undone.
          </div>
          <div className="flex gap-3 mt-4">
            <Button
              variant="outline"
              className="flex-1 rounded-xl h-11 font-bold border-slate-200 hover:bg-slate-50 text-slate-700"
              onClick={() => setBillToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1 rounded-xl h-11 font-bold bg-red-600 hover:bg-red-700 text-white"
              onClick={confirmDeleteBill}
            >
              Delete Bill
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Expense Confirmation Dialog */}
      <Dialog open={!!expenseToDelete} onOpenChange={(open) => !open && setExpenseToDelete(null)}>
        <DialogContent className="rounded-3xl max-w-sm p-6 bg-white shadow-2xl border-0 overflow-hidden z-[110]">
          <DialogHeader className="space-y-1 text-center pb-2">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-red-100 text-red-600">
              <Trash2 className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900">Delete Expense</DialogTitle>
          </DialogHeader>
          <div className="text-center text-sm text-slate-600 py-3">
            Are you sure you want to delete the expense <span className="font-extrabold text-slate-800">"{expenseToDelete?.label}"</span> of <span className="font-bold text-slate-800">₹{roundVal(expenseToDelete?.amount)}</span>? This action is permanent and cannot be undone.
          </div>
          <div className="flex gap-3 mt-4">
            <Button
              variant="outline"
              className="flex-1 rounded-xl h-11 font-bold border-slate-200 hover:bg-slate-50 text-slate-700"
              onClick={() => setExpenseToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1 rounded-xl h-11 font-bold bg-red-600 hover:bg-red-700 text-white"
              onClick={confirmDeleteExpense}
            >
              Delete Expense
            </Button>
          </div>
        </DialogContent>
      </Dialog>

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

      {/* Subscription Expired Alert Popup */}
      <Dialog open={!!expiredStudentModal?.open} onOpenChange={(open) => !open && setExpiredStudentModal(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 text-center">
          <DialogHeader className="space-y-3 flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 mb-1">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <DialogTitle className="text-xl font-black text-slate-900">Subscription Expired</DialogTitle>
            <DialogDescription className="text-sm font-medium text-slate-600">
              Your subscription has expired. Please renew your subscription to continue.
            </DialogDescription>
          </DialogHeader>
          {expiredStudentModal?.studentName && (
            <div className="my-3 p-3 bg-red-50/80 rounded-2xl border border-red-100 text-xs font-semibold text-red-800">
              Student: <span className="font-bold">{expiredStudentModal.studentName}</span>
            </div>
          )}
          <DialogFooter className="mt-4 sm:justify-center">
            <Button 
              onClick={() => setExpiredStudentModal(null)}
              className="rounded-xl font-bold bg-red-600 hover:bg-red-700 text-white px-8 h-11"
            >
              OK / Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Left Student Profile & Historical Archives Modal */}
      <Dialog open={!!selectedLeftStudent} onOpenChange={(open) => !open && setSelectedLeftStudent(null)}>
        <DialogContent className="sm:max-w-2xl rounded-3xl p-6 max-h-[90vh] overflow-y-auto">
          {selectedLeftStudent && (
            <div className="space-y-5">
              <DialogHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-amber-100 text-amber-800 border-2 border-amber-200 shadow-sm flex items-center justify-center font-black text-sm">
                    {selectedLeftStudent.name ? selectedLeftStudent.name.substring(0, 2).toUpperCase() : 'ST'}
                  </div>
                  <div>
                    <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
                      {selectedLeftStudent.name}
                      <Badge variant="outline" className="bg-amber-100 text-amber-900 border-amber-300 font-bold text-[10px]">Left Member</Badge>
                    </DialogTitle>
                    <DialogDescription className="text-xs font-semibold text-slate-500">
                      ID: {selectedLeftStudent.studentCustomId || selectedLeftStudent.id} • {selectedLeftStudent.phone}
                    </DialogDescription>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button 
                    size="sm" 
                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs h-9"
                    onClick={() => handleReactivateLeftStudent(selectedLeftStudent)}
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reactivate
                  </Button>
                  <Button 
                    variant="outline"
                    size="sm" 
                    className="border-slate-200 rounded-xl font-bold text-xs h-9 text-slate-700"
                    onClick={() => handleExportLeftStudentData(selectedLeftStudent)}
                  >
                    <Download className="w-3.5 h-3.5 mr-1" /> Export Data
                  </Button>
                </div>
              </DialogHeader>

              {/* Tab selector */}
              <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold gap-1">
                <button
                  onClick={() => setLeftStudentModalTab('profile')}
                  className={cn("flex-1 py-2 px-3 rounded-lg transition-all text-center", leftStudentModalTab === 'profile' ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800")}
                >
                  Profile Details
                </button>
                <button
                  onClick={() => setLeftStudentModalTab('attendance')}
                  className={cn("flex-1 py-2 px-3 rounded-lg transition-all text-center", leftStudentModalTab === 'attendance' ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800")}
                >
                  Attendance History
                </button>
                <button
                  onClick={() => setLeftStudentModalTab('payments')}
                  className={cn("flex-1 py-2 px-3 rounded-lg transition-all text-center", leftStudentModalTab === 'payments' ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800")}
                >
                  Payment History
                </button>
                <button
                  onClick={() => setLeftStudentModalTab('subscriptions')}
                  className={cn("flex-1 py-2 px-3 rounded-lg transition-all text-center", leftStudentModalTab === 'subscriptions' ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800")}
                >
                  Subscriptions
                </button>
              </div>

              {/* Tab 1: Profile */}
              {leftStudentModalTab === 'profile' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Full Name</span>
                    <span className="font-bold text-slate-800 text-sm">{selectedLeftStudent.name}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Student Custom ID</span>
                    <span className="font-mono font-bold text-slate-800">{selectedLeftStudent.studentCustomId || selectedLeftStudent.id}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Phone Number</span>
                    <span className="font-semibold text-slate-700">{selectedLeftStudent.phone}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Email Address</span>
                    <span className="font-semibold text-slate-700">{selectedLeftStudent.email || '--'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Last Seat Occupied</span>
                    <span className="font-bold text-slate-800">#{selectedLeftStudent.lastSeatNumber || selectedLeftStudent.seatNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Date Left Library</span>
                    <span className="font-bold text-amber-800">
                      {selectedLeftStudent.leftLibraryAt && toJSDate(selectedLeftStudent.leftLibraryAt) 
                        ? format(toJSDate(selectedLeftStudent.leftLibraryAt)!, 'dd MMMM yyyy, hh:mm a') 
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Unlink / Exit Reason</span>
                    <p className="font-medium text-slate-700 mt-0.5 bg-white p-2.5 rounded-xl border border-slate-200">
                      {selectedLeftStudent.unlinkedReason || 'Student requested Leave Library permanently'}
                    </p>
                  </div>
                </div>
              )}

              {/* Tab 2: Attendance */}
              {leftStudentModalTab === 'attendance' && (
                <div className="space-y-3">
                  <div className="text-xs text-slate-500 font-semibold">
                    Historical Attendance Logs for <span className="font-bold text-slate-800">{selectedLeftStudent.name}</span>
                  </div>
                  <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-2xl">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow>
                          <TableHead className="text-[10px] font-bold uppercase">Date</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase">Check In</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase">Check Out</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase text-right">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {attendance.filter(a => a.studentId === selectedLeftStudent.id || a.studentName === selectedLeftStudent.name).map((a) => (
                          <TableRow key={a.id} className="text-xs">
                            <TableCell className="font-medium text-slate-800">{a.date}</TableCell>
                            <TableCell>{a.checkInTime && toJSDate(a.checkInTime) ? format(toJSDate(a.checkInTime)!, 'hh:mm a') : '--'}</TableCell>
                            <TableCell>{a.checkOutTime && toJSDate(a.checkOutTime) ? format(toJSDate(a.checkOutTime)!, 'hh:mm a') : '--'}</TableCell>
                            <TableCell className="text-right font-bold text-slate-700 capitalize">{a.status}</TableCell>
                          </TableRow>
                        ))}
                        {attendance.filter(a => a.studentId === selectedLeftStudent.id || a.studentName === selectedLeftStudent.name).length === 0 && (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center py-6 text-xs text-slate-400">
                              No attendance records found for this student.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {/* Tab 3: Payment History */}
              {leftStudentModalTab === 'payments' && (
                <div className="space-y-3">
                  <div className="text-xs text-slate-500 font-semibold">
                    Payment & Bill Records for <span className="font-bold text-slate-800">{selectedLeftStudent.name}</span>
                  </div>
                  <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-2xl">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow>
                          <TableHead className="text-[10px] font-bold uppercase">Bill #</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase">Amount</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase">Due Date</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase text-right">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {bills.filter(b => b.studentId === selectedLeftStudent.id || b.studentName === selectedLeftStudent.name).map((b) => (
                          <TableRow key={b.id} className="text-xs">
                            <TableCell className="font-mono font-bold text-slate-800">{b.billNumber || b.id.substring(0, 8)}</TableCell>
                            <TableCell className="font-black text-slate-900">₹{b.amount}</TableCell>
                            <TableCell>{b.dueDate ? format(toJSDate(b.dueDate)!, 'dd MMM yyyy') : '--'}</TableCell>
                            <TableCell className="text-right">
                              <Badge variant="outline" className={cn("text-[10px] font-bold uppercase", b.status === 'paid' ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-amber-50 text-amber-800 border-amber-200")}>
                                {b.status}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                        {bills.filter(b => b.studentId === selectedLeftStudent.id || b.studentName === selectedLeftStudent.name).length === 0 && (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center py-6 text-xs text-slate-400">
                              No payment records found for this student.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {/* Tab 4: Subscriptions */}
              {leftStudentModalTab === 'subscriptions' && (
                <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-700">Last Registered Plan:</span>
                    <span className="font-extrabold text-slate-900">{selectedLeftStudent.planName || selectedLeftStudent.planDuration || 'Standard Plan'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-700">Shift / Slot Duration:</span>
                    <span className="font-semibold text-slate-800">{selectedLeftStudent.studyDuration || 12} Hours ({selectedLeftStudent.slotStartTime || '08:00'} - {selectedLeftStudent.slotEndTime || '20:00'})</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-700">Join Date:</span>
                    <span className="font-semibold text-slate-800">
                      {selectedLeftStudent.createdAt && toJSDate(selectedLeftStudent.createdAt) 
                        ? format(toJSDate(selectedLeftStudent.createdAt)!, 'dd MMM yyyy') 
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-700">Expiry Date:</span>
                    <span className="font-semibold text-slate-800">
                      {selectedLeftStudent.expiryDate && toJSDate(selectedLeftStudent.expiryDate) 
                        ? format(toJSDate(selectedLeftStudent.expiryDate)!, 'dd MMM yyyy') 
                        : 'Expired'}
                    </span>
                  </div>
                </div>
              )}

              <DialogFooter>
                <Button 
                  variant="outline" 
                  onClick={() => setSelectedLeftStudent(null)}
                  className="rounded-xl font-bold border-slate-200 text-slate-700 h-10 px-6"
                >
                  Close
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reactivate Student Confirmation Dialog */}
      <Dialog open={showReactivateConfirm} onOpenChange={setShowReactivateConfirm}>
        <DialogContent className="max-w-sm rounded-3xl p-6 bg-white shadow-2xl border-0 overflow-hidden z-[110]">
          <DialogHeader className="space-y-1 text-center pb-2">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-blue-100 text-blue-600">
              <RefreshCw className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900">Reactivate Student?</DialogTitle>
          </DialogHeader>
          <div className="text-center text-sm text-slate-600 py-3">
            <p className="mb-2 font-medium">A past profile for <strong>{reactivateStudentDoc?.name}</strong> was found.</p>
            <p>Would you like to reactivate this student's profile? This will restore their portal access and assign a new subscription without creating a duplicate record.</p>
          </div>
          <div className="flex gap-3 mt-4">
            <Button
              variant="outline"
              className="flex-1 rounded-xl h-11 font-bold border-slate-200 hover:bg-slate-50 text-slate-700"
              onClick={() => setShowReactivateConfirm(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              className="flex-1 rounded-xl h-11 font-bold bg-blue-600 hover:bg-blue-700 text-white"
              onClick={() => {
                setShowReactivateConfirm(false);
                handleAddStudent(true);
              }}
              disabled={isSubmitting}
            >
              Reactivate
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Limit Exhaust Alert Pop-up Dialog */}
      <Dialog open={activeLimitAlertStudent !== null} onOpenChange={(open) => {
        if (!open && activeLimitAlertStudent) {
          setAcknowledgedLimitAlerts(prev => ({
            ...prev,
            [`${activeLimitAlertStudent.studentId}-${activeLimitAlertStudent.date}`]: true
          }));
          setActiveLimitAlertStudent(null);
        }
      }}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 border-red-100 bg-white shadow-2xl z-[120]">
          <DialogHeader className="space-y-3 flex flex-col items-center text-center">
            <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 mb-1 animate-bounce">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <DialogTitle className="text-xl font-black text-slate-900">Limit Exhausted Alert!</DialogTitle>
            <DialogDescription className="text-sm font-medium text-slate-600">
              A student has exceeded their allocated time slot limit.
            </DialogDescription>
          </DialogHeader>
          {activeLimitAlertStudent && (
            <div className="my-4 p-4 bg-red-50 rounded-2xl border border-red-100 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Student Name:</span>
                <span className="font-bold text-slate-900">{activeLimitAlertStudent.studentName} ({activeLimitAlertStudent.customId})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Seat Number:</span>
                <span className="font-bold text-slate-900">Seat #{activeLimitAlertStudent.seatNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Selected Slot Limit:</span>
                <span className="font-medium text-slate-800">{activeLimitAlertStudent.selectedTimeSlot}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Total Time Used:</span>
                <span className="font-bold text-red-700">{activeLimitAlertStudent.actualTimeUsed}</span>
              </div>
              <div className="flex justify-between border-t border-red-200/60 pt-2">
                <span className="text-red-700 font-bold">Exceeded By:</span>
                <span className="font-black text-red-700">{activeLimitAlertStudent.exceededBy}</span>
              </div>
            </div>
          )}
          <DialogFooter className="sm:justify-center">
            <Button 
              onClick={() => {
                if (activeLimitAlertStudent) {
                  setAcknowledgedLimitAlerts(prev => ({
                    ...prev,
                    [`${activeLimitAlertStudent.studentId}-${activeLimitAlertStudent.date}`]: true
                  }));
                  setActiveLimitAlertStudent(null);
                }
              }}
              className="rounded-xl font-bold bg-red-600 hover:bg-red-700 text-white w-full h-11"
            >
              Acknowledge & Dismiss
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
