import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { LogOut, Users, BookOpen, CreditCard, Settings } from 'lucide-react-native';

export default function LibraryAdminDashboard() {
  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <View className="px-6 py-4 flex-row justify-between items-center bg-white border-b border-slate-100">
        <View className="flex-row items-center">
          <BookOpen size={24} color="#0f172a" />
          <Text className="text-xl font-black text-slate-900 ml-2">Library Admin</Text>
        </View>
        <TouchableOpacity onPress={() => signOut(auth)}>
          <LogOut size={20} color="#64748b" />
        </TouchableOpacity>
      </View>

      <ScrollView className="p-6">
        <View className="bg-slate-900 p-6 rounded-3xl shadow-xl mb-6">
          <Text className="text-slate-400 font-bold mb-1">Welcome Back</Text>
          <Text className="text-white text-3xl font-black">Admin Panel</Text>
        </View>

        <View className="flex-row flex-wrap justify-between">
          <TouchableOpacity className="w-[48%] bg-white p-4 rounded-2xl shadow-sm border border-slate-100 mb-4 items-center">
            <Users size={32} color="#2563eb" />
            <Text className="text-slate-900 font-black mt-2">Students</Text>
          </TouchableOpacity>

          <TouchableOpacity className="w-[48%] bg-white p-4 rounded-2xl shadow-sm border border-slate-100 mb-4 items-center">
            <CreditCard size={32} color="#10b981" />
            <Text className="text-slate-900 font-black mt-2">Payments</Text>
          </TouchableOpacity>

          <TouchableOpacity className="w-[48%] bg-white p-4 rounded-2xl shadow-sm border border-slate-100 mb-4 items-center">
            <Settings size={32} color="#64748b" />
            <Text className="text-slate-900 font-black mt-2">Settings</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
