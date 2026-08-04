import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { User, Mail, Phone, MapPin, Calendar, Hash, Shield, LogOut } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';

export const MyProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { student, library, logout } = useAuth();

  const joiningStr = student?.joiningDate?.toDate 
    ? student.joiningDate.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : (student?.joiningDate ? new Date(student.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A');

  const expiryStr = student?.expiryDate?.toDate 
    ? student.expiryDate.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : (student?.expiryDate ? new Date(student.expiryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A');

  return (
    <View className="flex-1 bg-dark-900">
      <Header title="My Profile" subtitle="Student Account Details" />

      <ScrollView className="flex-1 px-5 pt-6 pb-8">
        {/* Avatar & Main Card */}
        <Card className="items-center p-6 mb-5 bg-slate-900 border-slate-800">
          <View className="w-20 h-20 rounded-full bg-primary/20 items-center justify-center border-2 border-primary mb-3">
            <User size={38} color="#3b82f6" />
          </View>
          <Text className="text-white text-xl font-bold">{student?.name || 'Student Name'}</Text>
          <Text className="text-slate-400 text-xs mb-3">{student?.email || 'No Email Registered'}</Text>
          <StatusBadge status={student?.status || 'active'} />
        </Card>

        {/* Seat & Library Membership */}
        <Card className="mb-5 p-4 border-slate-800">
          <Text className="text-slate-300 font-bold text-sm mb-4">Library Membership</Text>

          <View className="flex-row items-center space-x-3 mb-3.5">
            <View className="w-8 h-8 rounded-lg bg-blue-500/20 items-center justify-center">
              <Hash size={16} color="#3b82f6" />
            </View>
            <View>
              <Text className="text-slate-400 text-[10px] font-semibold">Seat Number</Text>
              <Text className="text-white text-sm font-bold">Seat #{student?.seatNumber || 'Not Allocated'}</Text>
            </View>
          </View>

          <View className="flex-row items-center space-x-3 mb-3.5">
            <View className="w-8 h-8 rounded-lg bg-purple-500/20 items-center justify-center">
              <MapPin size={16} color="#a855f7" />
            </View>
            <View>
              <Text className="text-slate-400 text-[10px] font-semibold">Library Branch</Text>
              <Text className="text-white text-sm font-bold">{library?.name || 'Main Library Branch'}</Text>
            </View>
          </View>

          <View className="flex-row items-center space-x-3 mb-3.5">
            <View className="w-8 h-8 rounded-lg bg-emerald-500/20 items-center justify-center">
              <Calendar size={16} color="#10b981" />
            </View>
            <View>
              <Text className="text-slate-400 text-[10px] font-semibold">Joined On</Text>
              <Text className="text-white text-sm font-bold">{joiningStr}</Text>
            </View>
          </View>

          <View className="flex-row items-center space-x-3">
            <View className="w-8 h-8 rounded-lg bg-amber-500/20 items-center justify-center">
              <Shield size={16} color="#f59e0b" />
            </View>
            <View>
              <Text className="text-slate-400 text-[10px] font-semibold">Plan Expiry</Text>
              <Text className="text-amber-400 text-sm font-bold">{expiryStr}</Text>
            </View>
          </View>
        </Card>

        {/* Contact Information */}
        <Card className="mb-6 p-4 border-slate-800">
          <Text className="text-slate-300 font-bold text-sm mb-4">Contact Information</Text>

          <View className="flex-row items-center space-x-3 mb-3.5">
            <View className="w-8 h-8 rounded-lg bg-slate-800 items-center justify-center">
              <Phone size={16} color="#cbd5e1" />
            </View>
            <View>
              <Text className="text-slate-400 text-[10px] font-semibold">Phone Number</Text>
              <Text className="text-white text-sm font-bold">{student?.phone || 'N/A'}</Text>
            </View>
          </View>

          <View className="flex-row items-center space-x-3">
            <View className="w-8 h-8 rounded-lg bg-slate-800 items-center justify-center">
              <Mail size={16} color="#cbd5e1" />
            </View>
            <View>
              <Text className="text-slate-400 text-[10px] font-semibold">Email Address</Text>
              <Text className="text-white text-sm font-bold">{student?.email || 'N/A'}</Text>
            </View>
          </View>
        </Card>

        {/* Logout Action */}
        <Button 
          title="Sign Out" 
          onPress={logout}
          variant="danger"
          icon={<LogOut size={18} color="#ffffff" />}
          className="w-full mb-8"
        />
      </ScrollView>
    </View>
  );
};
