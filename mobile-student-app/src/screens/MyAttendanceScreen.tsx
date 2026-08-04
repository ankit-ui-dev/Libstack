import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, RefreshControl, Alert } from 'react-native';
import { Clock, UserCheck } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { StudentApiService } from '../services/api';
import { AttendanceRecord } from '../types';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { AttendanceCalendar } from '../components/AttendanceCalendar';

export const MyAttendanceScreen: React.FC = () => {
  const { student } = useAuth();
  const [logs, setLogs] = useState<AttendanceRecord[]>([]);
  const [activeSession, setActiveSession] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAttendance = async () => {
    if (student) {
      const session = await StudentApiService.getActiveAttendanceSession(student.id);
      setActiveSession(session);

      const history = await StudentApiService.getAttendanceHistory(student.id);
      setLogs(history);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, [student]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAttendance();
    setRefreshing(false);
  };

  const handleToggleAttendance = async () => {
    if (!student) return;
    setLoading(true);
    const res = await StudentApiService.recordAttendanceScan(student, 'auto');
    setLoading(false);

    Alert.alert(res.success ? 'Success' : 'Notice', res.message);
    await fetchAttendance();
  };

  return (
    <View className="flex-1 bg-dark-900">
      <Header title="My Attendance" subtitle="Library Entry Logs & Shifts" />

      <ScrollView 
        className="flex-1 px-5 pt-5 pb-8"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3b82f6" />}
      >
        {/* Clock In / Clock Out Action Card */}
        <Card className="mb-6 p-4 bg-slate-900 border-slate-800">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center space-x-2">
              <Clock size={20} color={activeSession ? '#f59e0b' : '#3b82f6'} />
              <Text className="text-white font-bold text-base">
                {activeSession ? 'Session In Progress' : 'Library Clock-In'}
              </Text>
            </View>
            <View className={`px-2.5 py-1 rounded-full ${activeSession ? 'bg-amber-500/20' : 'bg-slate-800'}`}>
              <Text className={`text-xs font-bold ${activeSession ? 'text-amber-400' : 'text-slate-400'}`}>
                {activeSession ? 'ACTIVE' : 'OFFLINE'}
              </Text>
            </View>
          </View>

          <Text className="text-slate-400 text-xs mb-4">
            {activeSession 
              ? `Clocked in at ${activeSession.loginTime?.toDate ? activeSession.loginTime.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'recently'}. Tap to clock out when leaving.`
              : 'Tap below to log your daily arrival at the library desk.'
            }
          </Text>

          <Button 
            title={activeSession ? 'Clock Out Now' : 'Clock In Now'}
            onPress={handleToggleAttendance}
            loading={loading}
            variant={activeSession ? 'secondary' : 'primary'}
            icon={<UserCheck size={18} color="#ffffff" />}
            className="w-full"
          />
        </Card>

        {/* Logs and Analytics */}
        <AttendanceCalendar logs={logs} />
      </ScrollView>
    </View>
  );
};
