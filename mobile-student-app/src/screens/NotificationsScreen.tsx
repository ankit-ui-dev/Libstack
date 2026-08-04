import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { Bell, Check, Info, AlertTriangle, CreditCard } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { StudentApiService } from '../services/api';
import { AppNotification } from '../types';
import { Header } from '../components/Header';
import { Card } from '../components/Card';

export const NotificationsScreen: React.FC = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (user?.uid) {
      const unsubscribe = StudentApiService.subscribeNotifications(user.uid, (data) => {
        setNotifications(data);
      });
      return () => unsubscribe();
    }
  }, [user]);

  const handleMarkRead = async (id: string) => {
    await StudentApiService.markNotificationRead(id);
  };

  const renderIcon = (type: string) => {
    switch (type) {
      case 'bill':
      case 'payment':
        return <CreditCard size={18} color="#f59e0b" />;
      case 'reminder':
        return <AlertTriangle size={18} color="#ef4444" />;
      default:
        return <Info size={18} color="#3b82f6" />;
    }
  };

  return (
    <View className="flex-1 bg-dark-900">
      <Header title="Notifications" subtitle="Alerts & Library Announcements" />

      {notifications.length === 0 ? (
        <View className="flex-1 items-center justify-center p-6">
          <View className="w-16 h-16 rounded-full bg-slate-800 items-center justify-center mb-3">
            <Bell size={28} color="#64748b" />
          </View>
          <Text className="text-white font-bold text-base">No Notifications</Text>
          <Text className="text-slate-400 text-xs text-center mt-1">
            You are up to date! Library announcements and fee reminders will appear here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20 }}
          renderItem={({ item }) => (
            <TouchableOpacity 
              onPress={() => handleMarkRead(item.id)}
              activeOpacity={0.8}
            >
              <Card className={`mb-3 p-4 flex-row items-start space-x-3 border-slate-800 ${item.read ? 'opacity-70' : 'bg-slate-900 border-primary/40'}`}>
                <View className="p-2.5 rounded-xl bg-slate-800 mt-0.5">
                  {renderIcon(item.type)}
                </View>

                <View className="flex-1">
                  <View className="flex-row items-center justify-between mb-1">
                    <Text className="text-white font-bold text-sm flex-1 mr-2">{item.title}</Text>
                    {!item.read && (
                      <View className="w-2 h-2 rounded-full bg-primary" />
                    )}
                  </View>
                  <Text className="text-slate-300 text-xs leading-relaxed">{item.message}</Text>
                </View>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};
