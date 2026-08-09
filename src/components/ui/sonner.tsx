"use client"

import * as React from "react"
import { useState, useEffect, useRef } from "react"
import { Toaster as Sonner, toast as sonnerToast, type ToasterProps } from "sonner"
import { CheckCircle2, CircleX, TriangleAlert, Info } from "lucide-react"

export type NotificationType = 'success' | 'error' | 'warning' | 'info' | 'default';

export interface ModernToastProps {
  id: string | number;
  type: NotificationType;
  title?: string;
  description?: string;
  duration?: number;
  onDismiss: () => void;
  action?: {
    label: string;
    onClick: () => void;
  };
}

const colorConfigs = {
  success: {
    defaultTitle: 'Success',
    icon: CheckCircle2,
    cardClasses: 'bg-[#ECFDF5] dark:bg-[#064E3B] border-[#A7F3D0] dark:border-[#047857]',
    accentClasses: 'bg-[#10B981]',
    iconClasses: 'text-[#10B981] dark:text-[#34D399]',
    titleClasses: 'text-[#065F46] dark:text-[#A7F3D0]',
    messageClasses: 'text-[#374151] dark:text-[#D1FAE5]',
    progressClasses: 'bg-[#10B981]',
    closeBtnClasses: 'text-[#065F46]/70 hover:text-[#065F46] hover:bg-[#10B981]/15 dark:text-[#A7F3D0]/70 dark:hover:text-[#A7F3D0] dark:hover:bg-[#10B981]/25',
  },
  error: {
    defaultTitle: 'Error',
    icon: CircleX,
    cardClasses: 'bg-[#FEF2F2] dark:bg-[#450A0A] border-[#FECACA] dark:border-[#991B1B]',
    accentClasses: 'bg-[#EF4444]',
    iconClasses: 'text-[#EF4444] dark:text-[#F87171]',
    titleClasses: 'text-[#991B1B] dark:text-[#FECACA]',
    messageClasses: 'text-[#374151] dark:text-[#FEE2E2]',
    progressClasses: 'bg-[#EF4444]',
    closeBtnClasses: 'text-[#991B1B]/70 hover:text-[#991B1B] hover:bg-[#EF4444]/15 dark:text-[#FECACA]/70 dark:hover:text-[#FECACA] dark:hover:bg-[#EF4444]/25',
  },
  warning: {
    defaultTitle: 'Warning',
    icon: TriangleAlert,
    cardClasses: 'bg-[#FFFBEB] dark:bg-[#451A03] border-[#FDE68A] dark:border-[#92400E]',
    accentClasses: 'bg-[#F59E0B]',
    iconClasses: 'text-[#F59E0B] dark:text-[#FBBF24]',
    titleClasses: 'text-[#92400E] dark:text-[#FDE68A]',
    messageClasses: 'text-[#374151] dark:text-[#FEF3C7]',
    progressClasses: 'bg-[#F59E0B]',
    closeBtnClasses: 'text-[#92400E]/70 hover:text-[#92400E] hover:bg-[#F59E0B]/15 dark:text-[#FDE68A]/70 dark:hover:text-[#FDE68A] dark:hover:bg-[#F59E0B]/25',
  },
  info: {
    defaultTitle: 'Information',
    icon: Info,
    cardClasses: 'bg-[#EFF6FF] dark:bg-[#172554] border-[#BFDBFE] dark:border-[#1E40AF]',
    accentClasses: 'bg-[#3B82F6]',
    iconClasses: 'text-[#3B82F6] dark:text-[#60A5FA]',
    titleClasses: 'text-[#1D4ED8] dark:text-[#BFDBFE]',
    messageClasses: 'text-[#374151] dark:text-[#DBEAFE]',
    progressClasses: 'bg-[#3B82F6]',
    closeBtnClasses: 'text-[#1D4ED8]/70 hover:text-[#1D4ED8] hover:bg-[#3B82F6]/15 dark:text-[#BFDBFE]/70 dark:hover:text-[#BFDBFE] dark:hover:bg-[#3B82F6]/25',
  },
  default: {
    defaultTitle: 'Information',
    icon: Info,
    cardClasses: 'bg-[#EFF6FF] dark:bg-[#172554] border-[#BFDBFE] dark:border-[#1E40AF]',
    accentClasses: 'bg-[#3B82F6]',
    iconClasses: 'text-[#3B82F6] dark:text-[#60A5FA]',
    titleClasses: 'text-[#1D4ED8] dark:text-[#BFDBFE]',
    messageClasses: 'text-[#374151] dark:text-[#DBEAFE]',
    progressClasses: 'bg-[#3B82F6]',
    closeBtnClasses: 'text-[#1D4ED8]/70 hover:text-[#1D4ED8] hover:bg-[#3B82F6]/15 dark:text-[#BFDBFE]/70 dark:hover:text-[#BFDBFE] dark:hover:bg-[#3B82F6]/25',
  }
};

export const ModernToast: React.FC<ModernToastProps> = ({
  id,
  type = 'info',
  title,
  description,
  duration = 5000,
  onDismiss,
  action,
}) => {
  const config = colorConfigs[type] || colorConfigs.info;
  const IconComponent = config.icon;
  const displayTitle = title || config.defaultTitle;

  const [isHovered, setIsHovered] = useState(false);
  const [progress, setProgress] = useState(100);
  const remainingTimeRef = useRef(duration);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    if (duration <= 0) return;

    let animationFrameId: number;

    const update = (now: number) => {
      if (!lastTickRef.current) {
        lastTickRef.current = now;
      }

      if (!isHovered) {
        const delta = now - lastTickRef.current;
        remainingTimeRef.current -= delta;

        const newProgress = Math.max(0, (remainingTimeRef.current / duration) * 100);
        setProgress(newProgress);

        if (remainingTimeRef.current <= 0) {
          onDismiss();
          return;
        }
      }

      lastTickRef.current = now;
      animationFrameId = requestAnimationFrame(update);
    };

    animationFrameId = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(animationFrameId);
      lastTickRef.current = null;
    };
  }, [isHovered, duration, onDismiss]);

  return (
    <div
      role="alert"
      aria-live="polite"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative overflow-hidden w-full max-w-[480px] rounded-xl border px-4 py-3 flex items-start gap-3 transition-all duration-250 ease-out animate-toast-slide-down ${config.cardClasses}`}
      style={{
        boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
      }}
    >
      {/* Left 4px Accent Bar */}
      <div className={`absolute left-0 top-0 bottom-0 w-[4px] ${config.accentClasses}`} />

      {/* Contextual Icon */}
      <div className="shrink-0 pt-0.5">
        <IconComponent size={24} className={`shrink-0 ${config.iconClasses}`} />
      </div>

      {/* Content Column */}
      <div className="flex-1 min-w-0">
        <h4 className={`text-sm font-bold leading-tight tracking-tight ${config.titleClasses}`}>
          {displayTitle}
        </h4>
        {description && (
          <p className={`text-xs font-medium leading-relaxed mt-0.5 break-words ${config.messageClasses}`}>
            {description}
          </p>
        )}
        {action && (
          <button
            onClick={() => {
              action.onClick();
              onDismiss();
            }}
            className={`mt-2 inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${config.accentClasses} text-white hover:opacity-90`}
          >
            {action.label}
          </button>
        )}
      </div>

      {/* Bottom Progress Indicator Bar */}
      {duration > 0 && (
        <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-black/5 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all ease-linear ${config.progressClasses}`}
            style={{
              width: `${progress}%`,
              opacity: 0.6,
              transitionDuration: isHovered ? '0ms' : '50ms',
            }}
          />
        </div>
      )}
    </div>
  );
};

const rawCustom = sonnerToast.custom.bind(sonnerToast);

export function showCustomToast(
  type: NotificationType,
  messageOrTitle: React.ReactNode,
  options?: any
) {
  let title: string | undefined = undefined;
  let description: string | undefined = undefined;

  if (options?.description) {
    title = typeof messageOrTitle === 'string' ? messageOrTitle : undefined;
    description = typeof options.description === 'string' ? options.description : String(options.description);
  } else if (typeof messageOrTitle === 'string') {
    description = messageOrTitle;
    if (options?.title) {
      title = String(options.title);
    }
  } else if (React.isValidElement(messageOrTitle)) {
    description = messageOrTitle as any;
  } else {
    description = messageOrTitle ? String(messageOrTitle) : undefined;
  }

  const duration = typeof options?.duration === 'number' ? options.duration : 5000;

  return rawCustom(
    (id) => (
      <ModernToast
        id={id}
        type={type}
        title={title}
        description={description}
        duration={duration}
        action={options?.action}
        onDismiss={() => sonnerToast.dismiss(id)}
      />
    ),
    {
      duration: duration,
      id: options?.id,
      position: options?.position || 'top-center',
      onAutoClose: options?.onAutoClose,
      onDismiss: options?.onDismiss,
    }
  );
}

// Override sonnerToast methods globally
sonnerToast.success = (msg: any, opts?: any) => showCustomToast('success', msg, opts);
sonnerToast.error = (msg: any, opts?: any) => showCustomToast('error', msg, opts);
sonnerToast.warning = (msg: any, opts?: any) => showCustomToast('warning', msg, opts);
sonnerToast.info = (msg: any, opts?: any) => showCustomToast('info', msg, opts);
sonnerToast.message = (msg: any, opts?: any) => showCustomToast('info', msg, opts);

// Custom toast wrapper export
export const toast = Object.assign(
  (msg: any, opts?: any) => showCustomToast('info', msg, opts),
  {
    success: (msg: any, opts?: any) => showCustomToast('success', msg, opts),
    error: (msg: any, opts?: any) => showCustomToast('error', msg, opts),
    warning: (msg: any, opts?: any) => showCustomToast('warning', msg, opts),
    info: (msg: any, opts?: any) => showCustomToast('info', msg, opts),
    custom: (fn: any, opts?: any) => rawCustom(fn, opts),
    dismiss: (id?: string | number) => sonnerToast.dismiss(id),
    promise: sonnerToast.promise.bind(sonnerToast),
    loading: (msg: any, opts?: any) => showCustomToast('info', msg, { ...opts, duration: 0 }),
  }
);

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      position="top-center"
      className="toaster group"
      toastOptions={{
        style: {
          background: 'transparent',
          border: 'none',
          boxShadow: 'none',
          padding: 0,
          width: '100%',
          maxWidth: '500px',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };


