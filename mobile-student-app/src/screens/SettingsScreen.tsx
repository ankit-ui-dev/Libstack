import React, { useState } from 'react';
import { View, Text, ScrollView, Switch, TouchableOpacity, Alert, Linking } from 'react-native';
import { Settings, Moon, Bell, Shield, PhoneCall, HelpCircle, LogOut, Info } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

export const SettingsScreen: React.FC = () => {
  const { library, logout } = useAuth();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [darkModeEnabled, setDarkModeEnabled] = useState(true);

  const handleCallSupport = () => {
    if (library?.ownerPhone) {
      Linking.openURL(`tel:${library.ownerPhone}`);
    } else {
      Alert.alert('Library Contact', 'Contact your library administrator desk for immediate help.');
    }
  };

  return (
    <View className="flex-1 bg-dark-900">
      <Header title="App Settings" subtitle="Preferences & Library Help" />

      <ScrollView className="flex-1 px-5 pt-5 pb-8">
        {/* App Preferences */}
        <Text className="text-slate-300 font-bold text-sm mb-3">Preferences</Text>
        
        <Card className="mb-5 p-4 border-slate-800">
          <View className="flex-row items-center justify-between py-2 border-b border-slate-800">
            <View className="flex-row items-center space-x-3">
              <View className="p-2 bg-blue-500/20 rounded-lg">
                <Bell size={18} color="#3b82f6" />
              </View>
              <Text className="text-white font-semibold text-sm">Push Notifications</Text>
            </View>
            <Switch 
              value={notificationsEnabled}
              onValueChange={setNotificationsEnabled}
              trackColor={{ false: '#334155', true: '#2563eb' }}
            />
          </View>

          <View className="flex-row items-center justify-between py-2 pt-3">
            <View className="flex-row items-center space-x-3">
              <View className="p-2 bg-purple-500/20 rounded-lg">
                <Moon size={18} color="#a855f7" />
              </View>
              <Text className="text-white font-semibold text-sm">Dark Theme Always</Text>
            </View>
            <Switch 
              value={darkModeEnabled}
              onValueChange={setDarkModeEnabled}
              trackColor={{ false: '#334155', true: '#2563eb' }}
            />
          </View>
        </Card>

        {/* Library Support & Desk */}
        <Text className="text-slate-300 font-bold text-sm mb-3">Help & Desk Contact</Text>
        
        <Card className="mb-6 p-4 border-slate-800">
          <TouchableOpacity 
            onPress={handleCallSupport}
            className="flex-row items-center justify-between py-2 border-b border-slate-800"
          >
            <View className="flex-row items-center space-x-3">
              <View className="p-2 bg-emerald-500/20 rounded-lg">
                <PhoneCall size={18} color="#10b981" />
              </View>
              <View>
                <Text className="text-white font-semibold text-sm">Call Library Admin</Text>
                <Text className="text-slate-400 text-xs">{library?.ownerPhone || 'Branch Helpline'}</Text>
              </View>
            </View>
          </TouchableOpacity>

          <View className="flex-row items-center justify-between py-2 pt-3">
            <View className="flex-row items-center space-x-3">
              <View className="p-2 bg-slate-800 rounded-lg">
                <Info size={18} color="#cbd5e1" />
              </View>
              <View>
                <Text className="text-white font-semibold text-sm">App Version</Text>
                <Text className="text-slate-400 text-xs">LibStack Student v1.0.0 (Expo SDK 51)</Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Logout */}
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
