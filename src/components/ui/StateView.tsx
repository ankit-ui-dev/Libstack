import React from 'react';
import { motion } from 'motion/react';
import { WifiOff, AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './button';
import { SkeletonList } from './skeletons';

interface StateViewProps {
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: React.ReactNode;
  emptyAction?: React.ReactNode;
  isOffline?: boolean;
  onRetry?: () => void;
  skeleton?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function StateView({
  isLoading,
  isError,
  errorMessage,
  isEmpty,
  emptyTitle = 'No data available',
  emptyDescription = 'There are no items to display at this time.',
  emptyIcon,
  emptyAction,
  isOffline,
  onRetry,
  skeleton,
  children,
  className,
}: StateViewProps) {
  // 1. Offline State
  if (isOffline) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center p-8 text-center bg-white rounded-2xl border border-slate-100 shadow-xs my-4"
      >
        <div className="p-4 bg-amber-50 text-amber-500 rounded-2xl mb-3">
          <WifiOff className="w-8 h-8" />
        </div>
        <h3 className="text-base font-bold text-slate-800">You are offline</h3>
        <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
          Check your internet connection and try again.
        </p>
        {onRetry && (
          <Button onClick={onRetry} variant="outline" size="sm" className="rounded-xl font-medium">
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Try Reconnecting
          </Button>
        )}
      </motion.div>
    );
  }

  // 2. Loading State (Shows Skeleton, NEVER Empty State)
  if (isLoading) {
    return <div className={className}>{skeleton || <SkeletonList count={4} />}</div>;
  }

  // 3. Error State
  if (isError) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center p-8 text-center bg-white rounded-2xl border border-red-100 shadow-xs my-4"
      >
        <div className="p-4 bg-red-50 text-red-500 rounded-2xl mb-3">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-base font-bold text-slate-800">Something went wrong</h3>
        <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
          {errorMessage || 'Unable to load data. Please try again.'}
        </p>
        {onRetry && (
          <Button onClick={onRetry} variant="default" size="sm" className="rounded-xl font-medium">
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Retry
          </Button>
        )}
      </motion.div>
    );
  }

  // 4. Empty State (Only shown when request finished successfully AND count is zero)
  if (isEmpty) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center p-10 text-center bg-white rounded-2xl border border-dashed border-slate-200 my-4"
      >
        <div className="p-4 bg-slate-50 text-slate-400 rounded-2xl mb-3">
          {emptyIcon || <Inbox className="w-8 h-8" />}
        </div>
        <h3 className="text-base font-bold text-slate-800">{emptyTitle}</h3>
        <p className="text-xs text-slate-500 max-w-xs mt-1 mb-4">{emptyDescription}</p>
        {emptyAction}
      </motion.div>
    );
  }

  // 5. Success State
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
