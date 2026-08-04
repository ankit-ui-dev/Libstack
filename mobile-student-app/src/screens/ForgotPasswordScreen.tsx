import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { Input } from '../components/Input';
import { Button } from '../components/Button';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation }) => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReset = async () => {
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setError(null);
    setLoading(true);

    const res = await resetPassword(email);
    setLoading(false);

    if (res.success) {
      setSent(true);
    } else {
      setError(res.error || 'Failed to send reset link.');
    }
  };

  return (
    <View className="flex-1 bg-dark-900 px-6 py-12">
      <TouchableOpacity 
        onPress={() => navigation.goBack()}
        className="w-10 h-10 rounded-full bg-slate-800 items-center justify-center mb-6"
      >
        <ArrowLeft size={20} color="#ffffff" />
      </TouchableOpacity>

      <Text className="text-white text-2xl font-bold mb-1">Reset Password</Text>
      <Text className="text-slate-400 text-xs mb-8">Enter your registered email to receive reset instructions.</Text>

      {sent ? (
        <View className="bg-emerald-500/15 border border-emerald-500/30 rounded-2xl p-6 items-center my-4">
          <CheckCircle2 size={40} color="#10b981" className="mb-3" />
          <Text className="text-emerald-400 font-bold text-lg mb-1">Link Sent!</Text>
          <Text className="text-slate-300 text-xs text-center mb-6">
            We have sent password reset instructions to {email}. Check your inbox or spam folder.
          </Text>
          <Button 
            title="Back to Sign In" 
            onPress={() => navigation.navigate('Login')}
            className="w-full"
          />
        </View>
      ) : (
        <>
          {error && (
            <View className="bg-red-500/15 border border-red-500/30 rounded-xl p-3 mb-4">
              <Text className="text-red-400 text-xs font-semibold">{error}</Text>
            </View>
          )}

          <Input
            label="Registered Email"
            placeholder="student@library.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            icon={<Mail size={18} color="#64748b" />}
          />

          <Button
            title="Send Reset Link"
            onPress={handleReset}
            loading={loading}
            className="w-full mt-2"
          />
        </>
      )}
    </View>
  );
};
