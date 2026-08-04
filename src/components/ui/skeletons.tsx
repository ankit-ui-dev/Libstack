import React from 'react';
import { cn } from '../../lib/utils';

export function SkeletonBase({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('shimmer-effect rounded-md bg-slate-200/80', className)}
      {...props}
    />
  );
}

export function SkeletonAvatar({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-14 h-14',
    xl: 'w-20 h-20',
  };
  return <SkeletonBase className={cn('rounded-full shrink-0', sizeClasses[size], className)} />;
}

export function SkeletonCard({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn('p-5 rounded-2xl bg-white border border-slate-100 shadow-sm space-y-4', className)}>
      {children || (
        <>
          <div className="flex items-center justify-between">
            <SkeletonBase className="h-4 w-28" />
            <SkeletonAvatar size="sm" />
          </div>
          <SkeletonBase className="h-8 w-20" />
          <SkeletonBase className="h-3 w-36" />
        </>
      )}
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4, className }: { rows?: number; cols?: number; className?: string }) {
  return (
    <div className={cn('w-full bg-white rounded-2xl border border-slate-100 p-4 shadow-sm space-y-4', className)}>
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 px-2">
        <SkeletonBase className="h-5 w-32" />
        <SkeletonBase className="h-9 w-24 rounded-xl" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 py-2 px-2 border-b border-slate-50">
            <SkeletonAvatar size="sm" />
            <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array.from({ length: cols }).map((_, c) => (
                <SkeletonBase key={c} className={cn('h-4 rounded', c === 0 ? 'w-3/4' : 'w-1/2')} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonList({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('space-y-3 w-full', className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-100 shadow-xs">
          <div className="flex items-center gap-3">
            <SkeletonAvatar size="md" />
            <div className="space-y-2">
              <SkeletonBase className="h-4 w-32" />
              <SkeletonBase className="h-3 w-20" />
            </div>
          </div>
          <SkeletonBase className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonStudentCard({ className }: { className?: string }) {
  return (
    <div className={cn('p-5 rounded-2xl bg-white border border-slate-100 shadow-sm space-y-4', className)}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <SkeletonAvatar size="lg" />
          <div className="space-y-2">
            <SkeletonBase className="h-5 w-36" />
            <SkeletonBase className="h-3.5 w-24" />
          </div>
        </div>
        <SkeletonBase className="h-6 w-14 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 pt-2">
        <div className="p-3 bg-slate-50/80 rounded-xl space-y-1.5">
          <SkeletonBase className="h-3 w-16" />
          <SkeletonBase className="h-4 w-20" />
        </div>
        <div className="p-3 bg-slate-50/80 rounded-xl space-y-1.5">
          <SkeletonBase className="h-3 w-16" />
          <SkeletonBase className="h-4 w-20" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonProfile({ className }: { className?: string }) {
  return (
    <div className={cn('p-6 bg-white rounded-2xl border border-slate-100 shadow-sm space-y-6', className)}>
      <div className="flex items-center gap-4">
        <SkeletonAvatar size="xl" />
        <div className="space-y-2 flex-1">
          <SkeletonBase className="h-6 w-48" />
          <SkeletonBase className="h-4 w-32" />
          <SkeletonBase className="h-4 w-24 rounded-full" />
        </div>
      </div>
      <div className="space-y-4 pt-4 border-t border-slate-100">
        <SkeletonBase className="h-10 w-full rounded-xl" />
        <SkeletonBase className="h-10 w-full rounded-xl" />
        <SkeletonBase className="h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function SkeletonForm({ fields = 4, className }: { fields?: number; className?: string }) {
  return (
    <div className={cn('p-6 bg-white rounded-2xl border border-slate-100 shadow-sm space-y-5', className)}>
      <SkeletonBase className="h-6 w-40" />
      <div className="space-y-4">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-2">
            <SkeletonBase className="h-3.5 w-24" />
            <SkeletonBase className="h-11 w-full rounded-xl" />
          </div>
        ))}
      </div>
      <SkeletonBase className="h-11 w-full rounded-xl" />
    </div>
  );
}

export function SkeletonChart({ className }: { className?: string }) {
  return (
    <div className={cn('p-6 bg-white rounded-2xl border border-slate-100 shadow-sm space-y-6', className)}>
      <div className="flex items-center justify-between">
        <SkeletonBase className="h-5 w-40" />
        <SkeletonBase className="h-8 w-24 rounded-lg" />
      </div>
      <div className="h-48 flex items-end justify-between gap-3 pt-6 border-b border-slate-100 pb-2">
        {[40, 65, 30, 85, 55, 70, 90, 45, 60, 75, 50, 80].map((h, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2">
            <SkeletonBase className="w-full rounded-t-sm" style={{ height: `${h}%` }} />
            <SkeletonBase className="h-2.5 w-4" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonNotification({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-4 bg-white rounded-xl border border-slate-100 shadow-xs flex items-start gap-3">
          <SkeletonAvatar size="sm" />
          <div className="space-y-2 flex-1">
            <SkeletonBase className="h-4 w-3/4" />
            <SkeletonBase className="h-3 w-1/2" />
            <SkeletonBase className="h-2.5 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonImage({ className, aspectRatio = 'aspect-video' }: { className?: string; aspectRatio?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-xl bg-slate-100 relative', aspectRatio, className)}>
      <SkeletonBase className="w-full h-full" />
    </div>
  );
}

export function SkeletonDashboard({ className }: { className?: string }) {
  return (
    <div className={cn('space-y-6 p-4 md:p-6 max-w-7xl mx-auto', className)}>
      {/* Top Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-white rounded-2xl border border-slate-100 shadow-sm">
        <div className="space-y-2">
          <SkeletonBase className="h-7 w-48" />
          <SkeletonBase className="h-4 w-64" />
        </div>
        <div className="flex items-center gap-3">
          <SkeletonBase className="h-10 w-28 rounded-xl" />
          <SkeletonBase className="h-10 w-10 rounded-xl" />
        </div>
      </div>

      {/* Grid of Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <SkeletonTable rows={5} cols={4} />
        </div>
        <div className="space-y-6">
          <SkeletonChart />
          <SkeletonList count={3} />
        </div>
      </div>
    </div>
  );
}
