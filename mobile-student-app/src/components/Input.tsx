import React from 'react';
import { View, Text, TextInput, TextInputProps } from 'react-native';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  icon,
  className = '',
  ...props
}) => {
  return (
    <View className="mb-4 w-full">
      {label && <Text className="text-slate-300 text-xs font-semibold uppercase mb-1.5">{label}</Text>}
      <View className="relative flex-row items-center">
        {icon && <View className="absolute left-3.5 z-10">{icon}</View>}
        <TextInput
          placeholderTextColor="#64748b"
          className={`w-full h-12 bg-slate-900 border ${error ? 'border-red-500' : 'border-slate-800'} text-white rounded-xl ${icon ? 'pl-11' : 'px-4'} pr-4 text-base ${className}`}
          {...props}
        />
      </View>
      {error && <Text className="text-red-400 text-xs mt-1 font-medium">{error}</Text>}
    </View>
  );
};
