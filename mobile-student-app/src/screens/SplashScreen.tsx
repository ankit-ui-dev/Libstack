import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { BookOpen } from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        if (user) {
          navigation.replace('MainTabs');
        } else {
          navigation.replace('Login');
        }
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [loading, user]);

  return (
    <View className="flex-1 bg-dark-900 items-center justify-center p-6">
      <View className="w-20 h-20 rounded-3xl bg-primary/20 items-center justify-center mb-6 border border-primary/30">
        <BookOpen size={40} color="#3b82f6" />
      </View>
      <Text className="text-white text-3xl font-extrabold tracking-tight mb-2">LibStack</Text>
      <Text className="text-primary-light text-sm font-semibold tracking-wider uppercase mb-12">Student Portal</Text>
      
      <ActivityIndicator size="large" color="#3b82f6" />
      <Text className="text-slate-500 text-xs mt-4">Connecting to library database...</Text>
    </View>
  );
};
