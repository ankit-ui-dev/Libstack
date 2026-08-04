import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { LogOut, LayoutDashboard, Users, Library, Shield } from 'lucide-react-native';

export default function SuperAdminDashboard() {
  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <View className="px-6 py-4 flex-row justify-between items-center bg-white border-b border-slate-100">
        <View className="flex-row items-center">
          <Shield size={24} color="#0f172a" />
          <Text className="text-xl font-black text-slate-900 ml-2">Super Admin</Text>
        </View>
        <TouchableOpacity onPress={() => signOut(auth)}>
          <LogOut size={20} color="#64748b" />
        </TouchableOpacity>
      </View>

      <ScrollView className="p-6">
        <View className="bg-blue-600 p-6 rounded-3xl shadow-xl mb-6">
          <Text className="text-blue-100 font-bold mb-1">Platform Overview</Text>
          <Text className="text-white text-3xl font-black">LibStack SaaS</Text>
        </View>

        <View className="flex-row flex-wrap justify-between">
          <TouchableOpacity className="w-[48%] bg-white p-4 rounded-2xl shadow-sm border border-slate-100 mb-4 items-center">
            <Library size={32} color="#2563eb" />
            <Text className="text-slate-900 font-black mt-2">Libraries</Text>
            <Text className="text-slate-500 text-xs font-bold">Manage All</Text>
          </TouchableOpacity>

          <TouchableOpacity className="w-[48%] bg-white p-4 rounded-2xl shadow-sm border border-slate-100 mb-4 items-center">
            <Users size={32} color="#8b5cf6" />
            <Text className="text-slate-900 font-black mt-2">Admins</Text>
            <Text className="text-slate-500 text-xs font-bold">User Management</Text>
          </TouchableOpacity>

          <TouchableOpacity className="w-[48%] bg-white p-4 rounded-2xl shadow-sm border border-slate-100 mb-4 items-center">
            <LayoutDashboard size={32} color="#10b981" />
            <Text className="text-slate-900 font-black mt-2">Analytics</Text>
            <Text className="text-slate-500 text-xs font-bold">Revenue Stats</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
