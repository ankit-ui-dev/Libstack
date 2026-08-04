import React from 'react';
import { View, Text } from 'react-native';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const normStatus = status?.toLowerCase() || '';
  
  let bg = 'bg-slate-800';
  let text = 'text-slate-300';
  let label = status;

  if (['active', 'paid', 'completed', 'approved'].includes(normStatus)) {
    bg = 'bg-emerald-500/20 border border-emerald-500/30';
    text = 'text-emerald-400';
  } else if (['pending', 'verifying', 'grace_period'].includes(normStatus)) {
    bg = 'bg-amber-500/20 border border-amber-500/30';
    text = 'text-amber-400';
  } else if (['expired', 'inactive', 'rejected', 'overdue', 'suspended'].includes(normStatus)) {
    bg = 'bg-rose-500/20 border border-rose-500/30';
    text = 'text-rose-400';
  }

  const px = size === 'sm' ? 'px-2 py-0.5' : 'px-3 py-1';
  const textSize = size === 'sm' ? 'text-[10px]' : 'text-xs';

  return (
    <View className={`rounded-full ${bg} ${px} self-start`}>
      <Text className={`${text} ${textSize} font-bold uppercase tracking-wider`}>{label}</Text>
    </View>
  );
};
