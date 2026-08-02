import React from 'react';
import { Label } from './label';
import { Input } from './input';
import { cn } from '../../lib/utils';
import { AlertCircle } from 'lucide-react';

export interface FormFieldProps {
  label?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  containerClassName?: string;
  labelClassName?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  required,
  error,
  hint,
  className,
  containerClassName,
  labelClassName,
  children
}) => {
  return (
    <div className={cn("flex flex-col gap-1.5 w-full", containerClassName || className)}>
      {label && (
        <Label className={cn("text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1", labelClassName)}>
          {label}
          {required && <span className="text-red-500 font-bold">*</span>}
        </Label>
      )}
      {children}
      {hint && !error && (
        <p className="text-[10px] font-medium text-slate-400 mt-0.5">{hint}</p>
      )}
      {error && (
        <p className="text-[10px] font-bold text-red-500 flex items-center gap-1 mt-0.5 animate-in fade-in duration-200">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};

export interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  containerClassName?: string;
  icon?: React.ReactNode;
}

export const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ label, required, error, hint, containerClassName, icon, className, ...props }, ref) => {
    return (
      <FormField label={label} required={required} error={error} hint={hint} className={containerClassName}>
        <div className="relative flex items-center w-full">
          {icon && (
            <div className="absolute left-3.5 text-slate-400 pointer-events-none flex items-center justify-center">
              {icon}
            </div>
          )}
          <Input
            ref={ref}
            className={cn(
              "rounded-xl h-11 border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all",
              icon && "pl-10",
              error && "border-red-500 focus:border-red-500 focus:ring-red-500/20 bg-red-50/10",
              className
            )}
            {...props}
          />
        </div>
      </FormField>
    );
  }
);

FormInput.displayName = 'FormInput';
