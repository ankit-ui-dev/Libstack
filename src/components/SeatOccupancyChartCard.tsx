import React, { useState, useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer, 
  Cell, 
  ReferenceLine,
  Legend
} from 'recharts';
import { 
  BarChart3, 
  Clock, 
  Armchair, 
  TrendingUp, 
  Users, 
  CheckCircle2, 
  Sparkles, 
  Download, 
  RefreshCw, 
  Layers, 
  Zap,
  ArrowRight
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Student, AttendanceLog, Library } from '../types';
import { cn } from '../lib/utils';

interface SeatOccupancyChartCardProps {
  students: Student[];
  attendance: AttendanceLog[];
  library: Library | null;
  onNavigateToSeats?: () => void;
}

export interface SlotOccupancyData {
  slotId: string;
  slotLabel: string;
  timeRangeStr: string;
  startMin: number;
  endMin: number;
  occupiedSeats: number;
  availableSeats: number;
  totalCapacity: number;
  occupancyRate: number;
  liveCheckedIn: number;
  studentNames: string[];
  isCurrentSlot: boolean;
}

const parseTimeToMinutes = (timeStr: string): number => {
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

const calculateEndTime = (startTimeStr: string, durationHours: number): string => {
  if (!startTimeStr) return '';
  const startMins = parseTimeToMinutes(startTimeStr);
  const endMins = (startMins + durationHours * 60) % 1440;
  const normalizedMins = (endMins + 1440) % 1440;
  let hours = Math.floor(normalizedMins / 60);
  const minutes = normalizedMins % 60;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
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

export const SeatOccupancyChartCard: React.FC<SeatOccupancyChartCardProps> = ({
  students,
  attendance,
  library,
  onNavigateToSeats
}) => {
  const [groupingMode, setGroupingMode] = useState<'2h' | 'shift' | '1h'>('2h');
  const [displayMetric, setDisplayMetric] = useState<'occupancy' | 'live' | 'rate'>('occupancy');
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const totalCapacity = library?.totalSeats || 50;

  // Compute live active checked in student IDs today
  const liveActiveStudentIds = useMemo(() => {
    const activeLogs = attendance.filter(a => a.status === 'active');
    return new Set(activeLogs.map(a => a.studentId));
  }, [attendance]);

  // Active students assigned or configured
  const activeStudents = useMemo(() => {
    return students.filter(s => s.status === 'active');
  }, [students]);

  // Compute time slot data based on current grouping
  const slotData = useMemo(() => {
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();

    const generateSlotData = (
      intervals: { startMin: number; endMin: number; label: string; rangeStr: string }[]
    ): SlotOccupancyData[] => {
      return intervals.map((interval, index) => {
        const { startMin, endMin, label, rangeStr } = interval;
        const isCurrentSlot = currentMins >= startMin && currentMins < endMin;

        // Find students whose booking overlaps this interval
        const occupyingStudents = activeStudents.filter(s => {
          const sStartStr = s.slotStartTime || '08:00 AM';
          const sDur = s.studyDuration || 12;
          const sEndStr = s.slotEndTime || calculateEndTime(sStartStr, sDur);

          const sStartMin = parseTimeToMinutes(sStartStr);
          const sEndMin = parseTimeToMinutes(sEndStr);

          // Handle 24-hour plans
          if (sDur >= 24 || sStartMin === sEndMin) return true;

          const getSegments = (st: number, en: number): [number, number][] => {
            if (st === en) return [[0, 1440]];
            if (st < en) return [[st, en]];
            return [[st, 1440], [0, en]];
          };

          const segs1 = getSegments(sStartMin, sEndMin);
          const segs2 = getSegments(startMin, endMin);

          for (const [a1, b1] of segs1) {
            for (const [a2, b2] of segs2) {
              if (Math.max(a1, a2) < Math.min(b1, b2)) return true;
            }
          }
          return false;
        });

        // Count unique seat assignments or student count
        const uniqueSeats = new Set(occupyingStudents.map(s => s.seatNumber).filter(Boolean));
        const occupiedSeats = uniqueSeats.size > 0 ? uniqueSeats.size : occupyingStudents.length;

        const liveCheckedIn = occupyingStudents.filter(s => liveActiveStudentIds.has(s.id)).length;
        const availableSeats = Math.max(0, totalCapacity - occupiedSeats);
        const occupancyRate = totalCapacity > 0 ? Math.min(100, Math.round((occupiedSeats / totalCapacity) * 100)) : 0;
        const studentNames = occupyingStudents.map(s => s.name);

        return {
          slotId: `slot-${index}`,
          slotLabel: label,
          timeRangeStr: rangeStr,
          startMin,
          endMin,
          occupiedSeats,
          availableSeats,
          totalCapacity,
          occupancyRate,
          liveCheckedIn,
          studentNames,
          isCurrentSlot
        };
      });
    };

    if (groupingMode === '2h') {
      // 12 two-hour slots
      const intervals = [];
      for (let h = 0; h < 24; h += 2) {
        const startMin = h * 60;
        const endMin = (h + 2) * 60;
        const startAmpm = h >= 12 ? 'PM' : 'AM';
        const displayStartH = h % 12 === 0 ? 12 : h % 12;
        const endH = (h + 2) % 24;
        const endAmpm = endH >= 12 ? 'PM' : 'AM';
        const displayEndH = endH % 12 === 0 ? 12 : endH % 12;

        const label = `${String(displayStartH).padStart(2, '0')} ${startAmpm}`;
        const rangeStr = `${String(displayStartH).padStart(2, '0')}:00 ${startAmpm} - ${String(displayEndH).padStart(2, '0')}:00 ${endAmpm}`;
        intervals.push({ startMin, endMin, label, rangeStr });
      }
      return generateSlotData(intervals);
    } else if (groupingMode === 'shift') {
      // 4 standard shifts
      const intervals = [
        { startMin: 360, endMin: 720, label: 'Morning (6AM - 12PM)', rangeStr: '06:00 AM - 12:00 PM' },
        { startMin: 720, endMin: 1080, label: 'Afternoon (12PM - 6PM)', rangeStr: '12:00 PM - 06:00 PM' },
        { startMin: 1080, endMin: 1440, label: 'Evening (6PM - 12AM)', rangeStr: '06:00 PM - 12:00 AM' },
        { startMin: 0, endMin: 360, label: 'Night (12AM - 6AM)', rangeStr: '12:00 AM - 06:00 AM' }
      ];
      return generateSlotData(intervals);
    } else {
      // 24 hourly slots
      const intervals = [];
      for (let h = 0; h < 24; h++) {
        const startMin = h * 60;
        const endMin = (h + 1) * 60;
        const ampm = h >= 12 ? 'PM' : 'AM';
        const displayH = h % 12 === 0 ? 12 : h % 12;
        const nextH = (h + 1) % 24;
        const nextAmpm = nextH >= 12 ? 'PM' : 'AM';
        const displayNextH = nextH % 12 === 0 ? 12 : nextH % 12;

        const label = `${displayH} ${ampm}`;
        const rangeStr = `${displayH}:00 ${ampm} - ${displayNextH}:00 ${nextAmpm}`;
        intervals.push({ startMin, endMin, label, rangeStr });
      }
      return generateSlotData(intervals);
    }
  }, [groupingMode, activeStudents, liveActiveStudentIds, totalCapacity]);

  // Derived Summary Metrics
  const peakSlot = useMemo(() => {
    if (slotData.length === 0) return null;
    return slotData.reduce((prev, current) => 
      (current.occupiedSeats > prev.occupiedSeats) ? current : prev, slotData[0]
    );
  }, [slotData]);

  const currentActiveSlot = useMemo(() => {
    return slotData.find(s => s.isCurrentSlot) || slotData[0];
  }, [slotData]);

  const avgOccupancyRate = useMemo(() => {
    if (slotData.length === 0) return 0;
    const sum = slotData.reduce((acc, curr) => acc + curr.occupancyRate, 0);
    return Math.round(sum / slotData.length);
  }, [slotData]);

  const handleExportCSV = () => {
    const headers = ['Slot Label', 'Time Range', 'Booked Seats', 'Live Present', 'Capacity', 'Occupancy Rate %', 'Current Active Slot'];
    const rows = slotData.map(s => [
      `"${s.slotLabel}"`,
      `"${s.timeRangeStr}"`,
      s.occupiedSeats,
      s.liveCheckedIn,
      s.totalCapacity,
      `${s.occupancyRate}%`,
      s.isCurrentSlot ? 'Yes' : 'No'
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `seat_occupancy_analytics_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleManualRefresh = () => {
    setLastRefreshed(new Date());
  };

  // Custom Recharts Tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data: SlotOccupancyData = payload[0].payload;
      return (
        <div className="bg-slate-900/95 text-white p-4 rounded-2xl shadow-2xl border border-slate-700/60 backdrop-blur-md min-w-[240px] z-50 text-xs">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
            <div>
              <p className="font-black text-sm text-slate-100">{data.timeRangeStr}</p>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{data.slotLabel}</p>
            </div>
            {data.isCurrentSlot && (
              <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-black px-2 py-0.5 animate-pulse">
                CURRENT SLOT
              </Badge>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Booked Occupancy:</span>
              <span className="font-extrabold text-indigo-400">{data.occupiedSeats} / {data.totalCapacity} seats ({data.occupancyRate}%)</span>
            </div>

            {/* Visual Progress Bar */}
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div 
                className={cn(
                  "h-full transition-all duration-500 rounded-full",
                  data.occupancyRate > 85 ? "bg-red-500" : data.occupancyRate > 65 ? "bg-amber-500" : "bg-emerald-500"
                )}
                style={{ width: `${data.occupancyRate}%` }}
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-400 font-medium">Live Checked-In:</span>
              <span className="font-bold text-emerald-400">{data.liveCheckedIn} students</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Available Seats:</span>
              <span className="font-bold text-slate-300">{data.availableSeats} vacant</span>
            </div>

            {data.studentNames.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Booked Members ({data.studentNames.length}):</p>
                <div className="flex flex-wrap gap-1">
                  {data.studentNames.slice(0, 4).map((name, idx) => (
                    <span key={idx} className="bg-slate-800 text-slate-200 text-[10px] px-2 py-0.5 rounded-md font-medium">
                      {name}
                    </span>
                  ))}
                  {data.studentNames.length > 4 && (
                    <span className="bg-slate-800 text-slate-400 text-[10px] px-1.5 py-0.5 rounded-md font-bold">
                      +{data.studentNames.length - 4} more
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="border-none shadow-2xl bg-white overflow-hidden transition-all duration-300">
      {/* Header Section */}
      <CardHeader className="bg-slate-50/70 px-6 py-5 border-b border-slate-100/80 flex flex-col lg:flex-row lg:items-center lg:justify-between items-start gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-indigo-50 border border-indigo-100/80 text-indigo-600 rounded-2xl shadow-xs shrink-0">
            <BarChart3 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <CardTitle className="text-xl font-black text-slate-900 tracking-tight">
                Real-Time Seat Occupancy
              </CardTitle>
              <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-200/60 font-bold text-[10px] px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                Live Feed
              </Badge>
            </div>
            <CardDescription className="text-xs font-semibold text-slate-500 mt-1">
              Real-time seat booking distribution & student occupancy across time slots today
            </CardDescription>
          </div>
        </div>

        {/* Header Actions & Controls */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Grouping Selector */}
          <div className="flex items-center bg-slate-200/60 p-1 rounded-xl gap-0.5">
            <button
              onClick={() => setGroupingMode('2h')}
              className={cn(
                "px-3 py-1.5 text-xs font-bold rounded-lg transition-all",
                groupingMode === '2h' ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              2-Hour Slots
            </button>
            <button
              onClick={() => setGroupingMode('shift')}
              className={cn(
                "px-3 py-1.5 text-xs font-bold rounded-lg transition-all",
                groupingMode === 'shift' ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              Shift View
            </button>
            <button
              onClick={() => setGroupingMode('1h')}
              className={cn(
                "px-3 py-1.5 text-xs font-bold rounded-lg transition-all",
                groupingMode === '1h' ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              Hourly (24H)
            </button>
          </div>

          {/* Metric View Selector */}
          <Select value={displayMetric} onValueChange={(v: any) => setDisplayMetric(v)}>
            <SelectTrigger className="w-[170px] h-9 rounded-xl font-bold text-xs bg-white border-slate-200 shadow-2xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="occupancy" className="font-bold text-xs">Booked vs Capacity</SelectItem>
              <SelectItem value="live" className="font-bold text-xs">Booked vs Live Checked-in</SelectItem>
              <SelectItem value="rate" className="font-bold text-xs">Occupancy Rate (%)</SelectItem>
            </SelectContent>
          </Select>

          {/* CSV Export */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            title="Export Occupancy Data CSV"
            className="rounded-xl h-9 px-3 border-slate-200 text-slate-700 bg-white hover:bg-slate-100 font-bold text-xs"
          >
            <Download className="h-3.5 w-3.5" />
          </Button>

          {/* Manual Refresh */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleManualRefresh}
            title="Refresh Data"
            className="rounded-xl h-9 w-9 p-0 text-slate-500 hover:bg-slate-200/60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-6">
        {/* Metric Summary Cards Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Current Slot */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100/80 flex flex-col justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 flex items-center gap-1">
              <Clock className="h-3 w-3" /> Current Slot ({currentActiveSlot.slotLabel})
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-900">{currentActiveSlot.occupiedSeats}</span>
              <span className="text-xs font-bold text-slate-500">/ {totalCapacity} booked</span>
            </div>
            <p className="text-[11px] font-semibold text-indigo-700 mt-0.5">
              {currentActiveSlot.occupancyRate}% Full • {currentActiveSlot.liveCheckedIn} Live Present
            </p>
          </div>

          {/* Peak Slot */}
          <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-100/80 flex flex-col justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Peak Demand Slot
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-900">{peakSlot?.occupiedSeats || 0}</span>
              <span className="text-xs font-bold text-slate-500">seats</span>
            </div>
            <p className="text-[11px] font-semibold text-amber-800 mt-0.5 truncate">
              {peakSlot?.timeRangeStr || '--'} ({peakSlot?.occupancyRate || 0}% full)
            </p>
          </div>

          {/* Avg Daily Occupancy */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100/80 flex flex-col justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> Avg. Slot Utilization
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-900">{avgOccupancyRate}%</span>
            </div>
            <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
              Daily slot average
            </p>
          </div>

          {/* Available Vacancies Right Now */}
          <div className="p-3.5 rounded-2xl bg-slate-100/80 border border-slate-200/80 flex flex-col justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Armchair className="h-3 w-3" /> Total Floor Capacity
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-900">{totalCapacity}</span>
              <span className="text-xs font-bold text-slate-500">Seats</span>
            </div>
            <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
              {Math.max(0, totalCapacity - currentActiveSlot.occupiedSeats)} open in current slot
            </p>
          </div>
        </div>

        {/* Recharts Bar Chart Area */}
        <div className="w-full h-[320px] pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={slotData} margin={{ top: 15, right: 15, left: -20, bottom: 5 }}>
              <defs>
                <linearGradient id="primaryGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#3730a3" stopOpacity={0.7} />
                </linearGradient>
                <linearGradient id="activeSlotGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={1} />
                  <stop offset="100%" stopColor="#059669" stopOpacity={0.8} />
                </linearGradient>
                <linearGradient id="liveGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#0891b2" stopOpacity={0.7} />
                </linearGradient>
                <linearGradient id="rateGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#d97706" stopOpacity={0.7} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="slotLabel" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#64748b', fontSize: 11, fontWeight: 700 }}
                dy={8}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
                domain={displayMetric === 'rate' ? [0, 100] : [0, Math.max(totalCapacity, ...slotData.map(s => s.occupiedSeats)) + 5]}
              />

              <RechartsTooltip content={<CustomTooltip />} />

              {/* Capacity Reference Line */}
              {displayMetric !== 'rate' && (
                <ReferenceLine 
                  y={totalCapacity} 
                  stroke="#ef4444" 
                  strokeDasharray="4 4" 
                  label={{ value: `Max Capacity (${totalCapacity})`, fill: '#ef4444', fontSize: 10, fontWeight: 800, position: 'top' }} 
                />
              )}

              {/* Render Bars based on selected metric mode */}
              {displayMetric === 'occupancy' && (
                <Bar 
                  dataKey="occupiedSeats" 
                  name="Booked Seats" 
                  radius={[8, 8, 0, 0]}
                  animationDuration={800}
                >
                  {slotData.map((entry, idx) => (
                    <Cell 
                      key={`cell-${idx}`} 
                      fill={entry.isCurrentSlot ? 'url(#activeSlotGradient)' : 'url(#primaryGradient)'} 
                    />
                  ))}
                </Bar>
              )}

              {displayMetric === 'live' && (
                <>
                  <Bar 
                    dataKey="occupiedSeats" 
                    name="Booked Seats" 
                    fill="url(#primaryGradient)" 
                    radius={[8, 8, 0, 0]} 
                  />
                  <Bar 
                    dataKey="liveCheckedIn" 
                    name="Live Present" 
                    fill="url(#liveGradient)" 
                    radius={[8, 8, 0, 0]} 
                  />
                </>
              )}

              {displayMetric === 'rate' && (
                <Bar 
                  dataKey="occupancyRate" 
                  name="Occupancy Rate %" 
                  radius={[8, 8, 0, 0]}
                  animationDuration={800}
                >
                  {slotData.map((entry, idx) => (
                    <Cell 
                      key={`rate-cell-${idx}`} 
                      fill={
                        entry.isCurrentSlot 
                          ? '#10b981' 
                          : entry.occupancyRate > 80 
                            ? '#ef4444' 
                            : entry.occupancyRate > 60 
                              ? '#f59e0b' 
                              : '#6366f1'
                      } 
                    />
                  ))}
                </Bar>
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Legend & Insights Footer */}
        <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-indigo-600 inline-block" />
              <span>Booked Seats</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-emerald-500 inline-block" />
              <span>Active Current Slot</span>
            </div>
            {displayMetric === 'live' && (
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-md bg-cyan-500 inline-block" />
                <span>Live Checked-In</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-slate-400">
              <span className="w-3 h-0.5 bg-red-500 border-t border-dashed border-red-500 inline-block" />
              <span>Max Capacity Limit</span>
            </div>
          </div>

          {onNavigateToSeats && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onNavigateToSeats}
              className="font-bold text-xs text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-xl h-8 px-3 justify-between gap-1.5 shrink-0"
            >
              <span>Explore Interactive Floor Plan</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
