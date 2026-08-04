import React from 'react';
import { View, Text, ViewStyle } from 'react-native';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  style?: ViewStyle;
}

export const Card: React.FC<CardProps> = ({ children, className = '', style }) => {
  return (
    <View 
      className={`bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm ${className}`}
      style={style}
    >
      {children}
    </View>
  );
};
