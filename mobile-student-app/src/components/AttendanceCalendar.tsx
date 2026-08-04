import React from 'react';
import { View, Text, FlatList } from 'react-native';
import { Calendar, Clock, CheckCircle2 } from 'lucide-react-native';
import { AttendanceRecord } from '../types';
import { Card } from './Card';

interface AttendanceCalendarProps {
  logs: AttendanceRecord[];
}

export const AttendanceCalendar: React.FC<AttendanceCalendarProps> = ({ logs }) => {
  const totalDays = new Set(logs.map(l => l.dateString)).size;
  const totalMinutes = logs.reduce((acc, curr) => acc + (curr.durationMinutes || 0), 0);
  const totalHours = (totalMinutes / 60).toFixed(1);

  return (
    <View className="w-full">
      {/* Stats row */}
      <View className="flex-row space-x-3 mb-4">
        <Card className="flex-1 bg-slate-900 border-slate-800 p-3">
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-slate-400 text-xs font-semibold">Total Days</Text>
            <Calendar size={16} color="#3b82f6" />
          </View>
          <Text className="text-white text-xl font-bold">{totalDays} Days</Text>
        </Card>

        <Card className="flex-1 bg-slate-900 border-slate-800 p-3">
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-slate-400 text-xs font-semibold">Total Hours</Text>
            <Clock size={16} color="#10b981" />
          </View>
          <Text className="text-white text-xl font-bold">{totalHours} hrs</Text>
        </Card>
      </View>

      <Text className="text-slate-300 font-bold text-sm mb-2">Recent Attendance Logs</Text>
      
      {logs.length === 0 ? (
        <Card className="p-6 items-center justify-center">
          <Text className="text-slate-500 text-sm">No attendance records logged yet.</Text>
        </Card>
      ) : (
        logs.map((item) => {
          const loginStr = item.loginTime?.toDate ? item.loginTime.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Logged In';
          const logoutStr = item.logoutTime?.toDate ? item.logoutTime.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (item.status === 'active' ? 'Currently Active' : '-');

          return (
            <Card key={item.id} className="mb-2 p-3 flex-row items-center justify-between">
              <View className="flex-row items-center space-x-3">
                <View className={`w-9 h-9 rounded-full items-center justify-center ${item.status === 'active' ? 'bg-amber-500/20' : 'bg-emerald-500/20'}`}>
                  <CheckCircle2 size={18} color={item.status === 'active' ? '#f59e0b' : '#10b981'} />
                </View>
                <View>
                  <Text className="text-white font-semibold text-sm">{item.dateString}</Text>
                  <Text className="text-slate-400 text-xs mt-0.5">
                    {loginStr} → {logoutStr}
                  </Text>
                </View>
              </View>

              {item.durationMinutes ? (
                <Text className="text-emerald-400 font-bold text-xs">{item.durationMinutes} mins</Text>
              ) : (
                <Text className="text-amber-400 font-bold text-xs uppercase">{item.status}</Text>
              )}
            </Card>
          );
        })
      )}
    </View>
  );
};
