import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { LogOut, User, QrCode, Calendar, Clock } from 'lucide-react-native';

export default function StudentDashboard() {
  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <View className="px-6 py-4 flex-row justify-between items-center bg-white border-b border-slate-100">
        <View className="flex-row items-center">
          <User size={24} color="#0f172a" />
          <Text className="text-xl font-black text-slate-900 ml-2">My Profile</Text>
        </View>
        <TouchableOpacity onPress={() => signOut(auth)}>
          <LogOut size={20} color="#64748b" />
        </TouchableOpacity>
      </View>

      <ScrollView className="p-6">
        <View className="bg-amber-500 p-6 rounded-3xl shadow-xl mb-6 items-center">
          <View className="bg-white p-4 rounded-2xl mb-4">
            <QrCode size={120} color="#000" />
          </View>
          <Text className="text-white font-black text-xl">My Entry QR</Text>
          <Text className="text-amber-100 text-xs mt-1">Scan at library entrance</Text>
        </View>

        <View className="flex-row justify-between mb-6">
          <View className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 w-[48%] items-center">
            <Calendar size={24} color="#2563eb" />
            <Text className="text-slate-900 font-black mt-1">Validity</Text>
            <Text className="text-slate-500 text-[10px]">15 Aug 2026</Text>
          </View>
          <View className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 w-[48%] items-center">
            <Clock size={24} color="#10b981" />
            <Text className="text-slate-900 font-black mt-1">Attendance</Text>
            <Text className="text-slate-500 text-[10px]">22 Days</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
