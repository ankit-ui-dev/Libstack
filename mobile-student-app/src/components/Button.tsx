import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, ViewStyle, TextStyle } from 'react-native';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  className?: string;
  style?: ViewStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  className = '',
  style
}) => {
  let bgStyle = 'bg-primary';
  let textStyle = 'text-white font-bold';

  if (variant === 'secondary') {
    bgStyle = 'bg-slate-800';
    textStyle = 'text-slate-200 font-semibold';
  } else if (variant === 'outline') {
    bgStyle = 'bg-transparent border border-slate-700';
    textStyle = 'text-slate-300 font-semibold';
  } else if (variant === 'danger') {
    bgStyle = 'bg-red-600';
    textStyle = 'text-white font-bold';
  }

  if (disabled || loading) {
    bgStyle += ' opacity-50';
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      className={`h-12 rounded-xl flex-row items-center justify-center px-4 ${bgStyle} ${className}`}
      style={style}
    >
      {loading ? (
        <ActivityIndicator color="#ffffff" />
      ) : (
        <>
          {icon ? <View className="mr-2">{icon}</View> : null}
          <Text className={`text-center text-base ${textStyle}`}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};
