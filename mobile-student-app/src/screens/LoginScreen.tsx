import React, { useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Mail, Lock, BookOpen } from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { Input } from '../components/Input';
import { Button } from '../components/Button';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setError(null);
    setLoading(true);

    const res = await login(email, password);
    setLoading(false);

    if (res.success) {
      navigation.replace('MainTabs');
    } else {
      setError(res.error || 'Failed to sign in. Please verify your credentials.');
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-dark-900"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="px-6 py-12 justify-center">
        <View className="items-center mb-8">
          <View className="w-16 h-16 rounded-2xl bg-primary/20 items-center justify-center mb-3 border border-primary/30">
            <BookOpen size={32} color="#3b82f6" />
          </View>
          <Text className="text-white text-2xl font-bold">Student Sign In</Text>
          <Text className="text-slate-400 text-xs mt-1">Access your seat, attendance & library dues</Text>
        </View>

        {error && (
          <View className="bg-red-500/15 border border-red-500/30 rounded-xl p-3 mb-4">
            <Text className="text-red-400 text-xs font-semibold">{error}</Text>
          </View>
        )}

        <Input
          label="Email Address"
          placeholder="student@library.com"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
          icon={<Mail size={18} color="#64748b" />}
        />

        <Input
          label="Password"
          placeholder="••••••••"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          icon={<Lock size={18} color="#64748b" />}
        />

        <TouchableOpacity 
          onPress={() => navigation.navigate('ForgotPassword')}
          className="align-self-end mb-6"
        >
          <Text className="text-primary-light text-xs font-semibold text-right">Forgot Password?</Text>
        </TouchableOpacity>

        <Button
          title="Sign In"
          onPress={handleLogin}
          loading={loading}
          className="w-full mb-4"
        />

        <View className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 mt-4">
          <Text className="text-slate-400 text-xs text-center">
            New student? Contact your Library Admin to receive your registered login credentials.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
