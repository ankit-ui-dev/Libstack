import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Mail, Lock, LogIn, Smartphone } from 'lucide-react-native';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-slate-50"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="px-6 py-12">
        <View className="items-center mb-10">
          <View className="w-16 h-16 bg-blue-600 rounded-2xl items-center justify-center shadow-lg mb-4">
            <Smartphone size={32} color="white" />
          </View>
          <Text className="text-3xl font-black text-slate-900">LibStack</Text>
          <Text className="text-slate-500 font-bold mt-1">Mobile Library Management</Text>
        </View>

        <View className="bg-white p-6 rounded-3xl shadow-xl border border-slate-100">
          <Text className="text-xl font-black text-slate-900 mb-6">Welcome Back</Text>

          {error && (
            <View className="bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
              <Text className="text-red-600 text-xs font-bold text-center">{error}</Text>
            </View>
          )}

          <View className="mb-4">
            <Text className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Email Address</Text>
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 h-14">
              <Mail size={20} color="#94a3b8" />
              <TextInput
                className="flex-1 ml-3 text-slate-900 font-bold"
                placeholder="name@example.com"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>
          </View>

          <View className="mb-6">
            <Text className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Password</Text>
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 h-14">
              <Lock size={20} color="#94a3b8" />
              <TextInput
                className="flex-1 ml-3 text-slate-900 font-bold"
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>
          </View>

          <TouchableOpacity 
            onPress={handleLogin}
            disabled={loading}
            className={`w-full h-14 rounded-2xl items-center justify-center shadow-lg ${loading ? 'bg-slate-400' : 'bg-slate-900'}`}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <View className="flex-row items-center">
                <Text className="text-white font-black text-lg mr-2">Sign In</Text>
                <LogIn size={20} color="white" />
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View className="mt-10 items-center">
          <Text className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            LibStack Enterprise © 2026
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
