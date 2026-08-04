import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { QrCode, Clock, CreditCard, UserCheck, MapPin, Phone, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { StudentApiService } from '../services/api';
import { AttendanceRecord, BillRecord } from '../types';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { QRCodeModal } from '../components/QRCodeModal';

type Props = NativeStackScreenProps<RootStackParamList, 'MainTabs'>;

export const StudentDashboardScreen: React.FC<Props> = ({ navigation }) => {
  const { student, library, refreshStudentData } = useAuth();
  const [activeSession, setActiveSession] = useState<AttendanceRecord | null>(null);
  const [pendingBills, setPendingBills] = useState<BillRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);

  const loadDashboardData = async () => {
    if (student) {
      const session = await StudentApiService.getActiveAttendanceSession(student.id);
      setActiveSession(session);

      const bills = await StudentApiService.getStudentBills(student.uid || student.id);
      setPendingBills(bills.filter(b => b.status === 'pending'));
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [student]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshStudentData();
    await loadDashboardData();
    setRefreshing(false);
  };

  const handleQuickClockToggle = async () => {
    if (!student) return;
    setActionLoading(true);
    const result = await StudentApiService.recordAttendanceScan(student, 'auto');
    setActionLoading(false);

    Alert.alert(result.success ? 'Success' : 'Notice', result.message);
    await loadDashboardData();
  };

  const expiryDateStr = student?.expiryDate?.toDate 
    ? student.expiryDate.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : (student?.expiryDate ? new Date(student.expiryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A');

  return (
    <ScrollView 
      className="flex-1 bg-dark-900 px-5 pt-12 pb-8"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3b82f6" />}
    >
      {/* Header Greeting */}
      <View className="flex-row items-center justify-between mb-6">
        <View>
          <Text className="text-slate-400 text-xs font-semibold">Welcome Back,</Text>
          <Text className="text-white text-2xl font-bold">{student?.name || 'Student'}</Text>
        </View>

        <TouchableOpacity 
          onPress={() => setQrModalVisible(true)}
          className="p-3 bg-primary/20 border border-primary/40 rounded-2xl flex-row items-center space-x-2"
        >
          <QrCode size={20} color="#3b82f6" />
          <Text className="text-primary-light font-bold text-xs">Digital Pass</Text>
        </TouchableOpacity>
      </View>

      {/* Library Branding Card */}
      {library && (
        <Card className="mb-5 bg-gradient-to-r from-slate-900 to-slate-800 border-slate-700/60 p-4">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-primary-light font-bold text-xs uppercase tracking-wider">{library.code}</Text>
            <StatusBadge status={student?.status || 'active'} size="sm" />
          </View>
          <Text className="text-white font-extrabold text-lg">{library.name}</Text>
          <View className="flex-row items-center mt-1">
            <MapPin size={13} color="#94a3b8" className="mr-1" />
            <Text className="text-slate-400 text-xs flex-1" numberOfLines={1}>{library.address || 'Central City'}</Text>
          </View>
        </Card>
      )}

      {/* Active Seat & Plan Quick Card */}
      <View className="flex-row space-x-3 mb-5">
        <Card className="flex-1 p-3.5 bg-slate-900 border-slate-800">
          <Text className="text-slate-400 text-xs font-semibold mb-1">Assigned Seat</Text>
          <Text className="text-white text-2xl font-black">
            #{student?.seatNumber || 'Unassigned'}
          </Text>
          <Text className="text-slate-500 text-[10px] mt-1">{student?.planDuration || 'Full Day'} Plan</Text>
        </Card>

        <Card className="flex-1 p-3.5 bg-slate-900 border-slate-800">
          <Text className="text-slate-400 text-xs font-semibold mb-1">Membership Expiry</Text>
          <Text className="text-amber-400 text-sm font-bold mt-1">{expiryDateStr}</Text>
          <Text className="text-slate-500 text-[10px] mt-1.5 uppercase">{student?.planType || 'monthly'} billing</Text>
        </Card>
      </View>

      {/* Instant Attendance Clock In/Out Action */}
      <Card className="mb-5 p-4 border-slate-800 bg-slate-900/90">
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-row items-center space-x-2">
            <View className={`w-8 h-8 rounded-xl items-center justify-center ${activeSession ? 'bg-amber-500/20' : 'bg-slate-800'}`}>
              <Clock size={18} color={activeSession ? '#f59e0b' : '#94a3b8'} />
            </View>
            <View>
              <Text className="text-white font-bold text-sm">Attendance Status</Text>
              <Text className="text-slate-400 text-xs">
                {activeSession ? 'Currently Clocked In' : 'Not Clocked In'}
              </Text>
            </View>
          </View>

          <StatusBadge status={activeSession ? 'active' : 'inactive'} size="sm" />
        </View>

        <Button 
          title={activeSession ? 'Clock Out of Library' : 'Clock In to Library'} 
          onPress={handleQuickClockToggle}
          loading={actionLoading}
          variant={activeSession ? 'secondary' : 'primary'}
          icon={<UserCheck size={18} color="#ffffff" />}
          className="w-full"
        />
      </Card>

      {/* Dues / Pending Bills Alert */}
      {pendingBills.length > 0 && (
        <Card className="mb-5 p-4 bg-rose-500/10 border-rose-500/30">
          <View className="flex-row items-center space-x-2 mb-2">
            <AlertCircle size={20} color="#f43f5e" />
            <Text className="text-rose-400 font-bold text-sm">Pending Library Dues ({pendingBills.length})</Text>
          </View>
          <Text className="text-slate-300 text-xs mb-3">
            You have an unpaid library membership fee of ₹{pendingBills.reduce((a, c) => a + (c.amount || 0), 0)}. Please complete payment to avoid seat suspension.
          </Text>
          <Button 
            title="View & Pay Dues" 
            onPress={() => (navigation as any).navigate('Payments')}
            variant="danger"
            className="w-full h-10"
          />
        </Card>
      )}

      {/* Quick Access Menu */}
      <Text className="text-slate-300 font-bold text-sm mb-3">Quick Navigation</Text>
      <View className="flex-row flex-wrap justify-between mb-8">
        <TouchableOpacity 
          onPress={() => (navigation as any).navigate('Attendance')}
          className="w-[48%] bg-slate-900 border border-slate-800 p-4 rounded-2xl mb-3 flex-row items-center space-x-3"
        >
          <View className="p-2.5 bg-blue-500/20 rounded-xl">
            <Clock size={20} color="#3b82f6" />
          </View>
          <View>
            <Text className="text-white font-bold text-sm">Attendance</Text>
            <Text className="text-slate-400 text-[10px]">Log & History</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => (navigation as any).navigate('QRCodeTab')}
          className="w-[48%] bg-slate-900 border border-slate-800 p-4 rounded-2xl mb-3 flex-row items-center space-x-3"
        >
          <View className="p-2.5 bg-emerald-500/20 rounded-xl">
            <QrCode size={20} color="#10b981" />
          </View>
          <View>
            <Text className="text-white font-bold text-sm">QR Scanner</Text>
            <Text className="text-slate-400 text-[10px]">Gate Entry</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => (navigation as any).navigate('Payments')}
          className="w-[48%] bg-slate-900 border border-slate-800 p-4 rounded-2xl mb-3 flex-row items-center space-x-3"
        >
          <View className="p-2.5 bg-amber-500/20 rounded-xl">
            <CreditCard size={20} color="#f59e0b" />
          </View>
          <View>
            <Text className="text-white font-bold text-sm">Payment Dues</Text>
            <Text className="text-slate-400 text-[10px]">Bills & Receipts</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => (navigation as any).navigate('Profile')}
          className="w-[48%] bg-slate-900 border border-slate-800 p-4 rounded-2xl mb-3 flex-row items-center space-x-3"
        >
          <View className="p-2.5 bg-purple-500/20 rounded-xl">
            <UserCheck size={20} color="#a855f7" />
          </View>
          <View>
            <Text className="text-white font-bold text-sm">My Profile</Text>
            <Text className="text-slate-400 text-[10px]">Personal Details</Text>
          </View>
        </TouchableOpacity>
      </View>

      <QRCodeModal 
        visible={qrModalVisible} 
        onClose={() => setQrModalVisible(false)} 
        student={student} 
      />
    </ScrollView>
  );
};
