import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Bell, ArrowLeft } from 'lucide-react-native';

interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  showNotification?: boolean;
  onNotificationPress?: () => void;
  unreadNotificationsCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  showBack,
  onBack,
  showNotification,
  onNotificationPress,
  unreadNotificationsCount = 0
}) => {
  return (
    <View className="bg-dark-900 pt-12 pb-4 px-5 border-b border-slate-800 flex-row items-center justify-between">
      <View className="flex-row items-center flex-1">
        {showBack && (
          <TouchableOpacity onPress={onBack} className="mr-3 p-1 rounded-full bg-slate-800">
            <ArrowLeft size={22} color="#ffffff" />
          </TouchableOpacity>
        )}
        <View className="flex-1">
          <Text className="text-white text-xl font-bold">{title}</Text>
          {subtitle ? (
            <Text className="text-slate-400 text-xs mt-0.5" numberOfLines={1}>{subtitle}</Text>
          ) : null}
        </View>
      </View>

      {showNotification && (
        <TouchableOpacity 
          onPress={onNotificationPress}
          className="relative p-2 rounded-xl bg-slate-800/80 border border-slate-700/50"
        >
          <Bell size={20} color="#cbd5e1" />
          {unreadNotificationsCount > 0 && (
            <View className="absolute -top-1 -right-1 bg-red-500 rounded-full w-4 h-4 items-center justify-center">
              <Text className="text-white text-[9px] font-bold">{unreadNotificationsCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};
