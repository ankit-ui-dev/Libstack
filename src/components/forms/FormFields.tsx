import React, { useState, useRef } from 'react';
import { 
  Eye, 
  EyeOff, 
  Mail, 
  Phone, 
  Lock, 
  Calendar, 
  Clock, 
  Search, 
  X, 
  Upload, 
  Image as ImageIcon, 
  AlertCircle, 
  CheckCircle2, 
  ChevronDown, 
  DollarSign, 
  IndianRupee,
  FileText
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Switch } from '../ui/switch';

// ----------------------------------------------------------------------
// 1. FORM FIELD WRAPPER
// ----------------------------------------------------------------------
export interface FormFieldWrapperProps {
  id?: string;
  label?: React.ReactNode;
  required?: boolean;
  description?: React.ReactNode;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

export const FormFieldWrapper: React.FC<FormFieldWrapperProps> = ({
  id,
  label,
  required,
  description,
  error,
  className,
  children
}) => {
  return (
    <div className={cn("flex flex-col gap-1.5 w-full", className)}>
      {label && (
        <Label htmlFor={id} className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center justify-between">
          <span>
            {label}
            {required && <span className="text-red-500 ml-1">*</span>}
          </span>
        </Label>
      )}
      {children}
      {description && !error && (
        <p className="text-[11px] text-slate-500 leading-tight">{description}</p>
      )}
      {error && (
        <p className="text-[10px] font-bold text-red-500 flex items-center gap-1 mt-0.5 animate-in fade-in-50">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};

// ----------------------------------------------------------------------
// 2. TEXT INPUT
// ----------------------------------------------------------------------
export interface FormTextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClear?: () => void;
}

export const FormTextInput = React.forwardRef<HTMLInputElement, FormTextInputProps>(({
  id,
  label,
  required,
  description,
  error,
  leftIcon,
  rightIcon,
  onClear,
  className,
  value,
  disabled,
  ...props
}, ref) => {
  return (
    <FormFieldWrapper id={id} label={label} required={required} description={description} error={error}>
      <div className="relative flex items-center w-full">
        {leftIcon && (
          <div className="absolute left-3.5 pointer-events-none text-slate-400">
            {leftIcon}
          </div>
        )}
        <Input
          ref={ref}
          id={id}
          value={value}
          disabled={disabled}
          className={cn(
            "h-11 rounded-xl border-slate-200 focus:border-primary text-sm font-medium transition-colors placeholder:text-slate-400",
            leftIcon && "pl-10",
            (rightIcon || (onClear && value)) && "pr-10",
            error && "border-red-500 focus-visible:ring-red-500 bg-red-50/20",
            disabled && "bg-slate-50 text-slate-400 cursor-not-allowed",
            className
          )}
          {...props}
        />
        {onClear && value && !disabled && (
          <button
            type="button"
            onClick={onClear}
            className="absolute right-3 p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        {!onClear && rightIcon && (
          <div className="absolute right-3.5 pointer-events-none text-slate-400">
            {rightIcon}
          </div>
        )}
      </div>
    </FormFieldWrapper>
  );
});
FormTextInput.displayName = 'FormTextInput';

// ----------------------------------------------------------------------
// 3. EMAIL INPUT
// ----------------------------------------------------------------------
export const FormEmailInput = React.forwardRef<HTMLInputElement, FormTextInputProps>((props, ref) => {
  return (
    <FormTextInput
      ref={ref}
      type="email"
      placeholder="student@example.com"
      leftIcon={<Mail className="w-4 h-4" />}
      {...props}
    />
  );
});
FormEmailInput.displayName = 'FormEmailInput';

// ----------------------------------------------------------------------
// 4. PASSWORD INPUT
// ----------------------------------------------------------------------
export const FormPasswordInput = React.forwardRef<HTMLInputElement, FormTextInputProps>((props, ref) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <FormTextInput
      ref={ref}
      type={showPassword ? "text" : "password"}
      placeholder="••••••••"
      leftIcon={<Lock className="w-4 h-4" />}
      rightIcon={
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setShowPassword(!showPassword)}
          className="pointer-events-auto text-slate-400 hover:text-slate-600 focus:outline-none"
        >
          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      }
      {...props}
    />
  );
});
FormPasswordInput.displayName = 'FormPasswordInput';

// ----------------------------------------------------------------------
// 5. PHONE INPUT
// ----------------------------------------------------------------------
export const FormPhoneInput = React.forwardRef<HTMLInputElement, FormTextInputProps>((props, ref) => {
  return (
    <FormTextInput
      ref={ref}
      type="tel"
      placeholder="9876543210"
      leftIcon={<Phone className="w-4 h-4" />}
      {...props}
    />
  );
});
FormPhoneInput.displayName = 'FormPhoneInput';

// ----------------------------------------------------------------------
// 6. NUMBER INPUT
// ----------------------------------------------------------------------
export interface FormNumberInputProps extends FormTextInputProps {
  prefixText?: string;
  suffixText?: string;
}

export const FormNumberInput = React.forwardRef<HTMLInputElement, FormNumberInputProps>(({
  prefixText,
  suffixText,
  ...props
}, ref) => {
  return (
    <FormTextInput
      ref={ref}
      type="number"
      leftIcon={prefixText ? <span className="text-xs font-bold text-slate-500">{prefixText}</span> : props.leftIcon}
      rightIcon={suffixText ? <span className="text-xs font-bold text-slate-500">{suffixText}</span> : props.rightIcon}
      {...props}
    />
  );
});
FormNumberInput.displayName = 'FormNumberInput';

// ----------------------------------------------------------------------
// 7. CURRENCY / AMOUNT INPUT
// ----------------------------------------------------------------------
export const FormCurrencyInput = React.forwardRef<HTMLInputElement, FormTextInputProps>((props, ref) => {
  return (
    <FormTextInput
      ref={ref}
      type="number"
      placeholder="0"
      leftIcon={<IndianRupee className="w-4 h-4 text-emerald-600" />}
      {...props}
    />
  );
});
FormCurrencyInput.displayName = 'FormCurrencyInput';

// ----------------------------------------------------------------------
// 8. DATE PICKER
// ----------------------------------------------------------------------
export const FormDatePicker = React.forwardRef<HTMLInputElement, FormTextInputProps>((props, ref) => {
  return (
    <FormTextInput
      ref={ref}
      type="date"
      leftIcon={<Calendar className="w-4 h-4" />}
      {...props}
    />
  );
});
FormDatePicker.displayName = 'FormDatePicker';

// ----------------------------------------------------------------------
// 9. TIME PICKER
// ----------------------------------------------------------------------
export const FormTimePicker = React.forwardRef<HTMLInputElement, FormTextInputProps>((props, ref) => {
  return (
    <FormTextInput
      ref={ref}
      type="time"
      leftIcon={<Clock className="w-4 h-4" />}
      {...props}
    />
  );
});
FormTimePicker.displayName = 'FormTimePicker';

// ----------------------------------------------------------------------
// 10. DATE TIME PICKER
// ----------------------------------------------------------------------
export const FormDateTimePicker = React.forwardRef<HTMLInputElement, FormTextInputProps>((props, ref) => {
  return (
    <FormTextInput
      ref={ref}
      type="datetime-local"
      leftIcon={<Calendar className="w-4 h-4" />}
      {...props}
    />
  );
});
FormDateTimePicker.displayName = 'FormDateTimePicker';

// ----------------------------------------------------------------------
// 11. TEXTAREA
// ----------------------------------------------------------------------
export interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: string;
  maxLength?: number;
}

export const FormTextarea = React.forwardRef<HTMLTextAreaElement, FormTextareaProps>(({
  id,
  label,
  required,
  description,
  error,
  className,
  value,
  maxLength,
  disabled,
  ...props
}, ref) => {
  const currentLength = typeof value === 'string' ? value.length : 0;

  return (
    <FormFieldWrapper id={id} label={label} required={required} description={description} error={error}>
      <div className="relative w-full">
        <textarea
          ref={ref}
          id={id}
          value={value}
          disabled={disabled}
          maxLength={maxLength}
          className={cn(
            "w-full min-h-[100px] p-3 rounded-xl border border-slate-200 focus:border-primary text-sm font-medium transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20",
            error && "border-red-500 focus:ring-red-500/20 bg-red-50/20",
            disabled && "bg-slate-50 text-slate-400 cursor-not-allowed",
            className
          )}
          {...props}
        />
        {maxLength && (
          <div className="text-[10px] text-slate-400 text-right mt-1 font-medium">
            {currentLength} / {maxLength}
          </div>
        )}
      </div>
    </FormFieldWrapper>
  );
});
FormTextarea.displayName = 'FormTextarea';

// ----------------------------------------------------------------------
// 12. SELECT DROPDOWN
// ----------------------------------------------------------------------
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface FormSelectInputProps {
  id?: string;
  label?: React.ReactNode;
  required?: boolean;
  description?: React.ReactNode;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

export const FormSelectInput: React.FC<FormSelectInputProps> = ({
  id,
  label,
  required,
  description,
  error,
  options,
  placeholder = "Select an option...",
  value,
  onValueChange,
  disabled,
  className
}) => {
  return (
    <FormFieldWrapper id={id} label={label} required={required} description={description} error={error}>
      <Select value={value} onValueChange={(val) => onValueChange && onValueChange(val || '')} disabled={disabled}>
        <SelectTrigger 
          id={id}
          className={cn(
            "h-11 rounded-xl border-slate-200 text-sm font-medium focus:border-primary bg-white",
            error && "border-red-500 focus:ring-red-500/20",
            className
          )}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="rounded-xl max-h-[260px] overflow-y-auto">
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} disabled={opt.disabled} className="text-sm rounded-lg">
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormFieldWrapper>
  );
};

// ----------------------------------------------------------------------
// 13. MULTI-SELECT
// ----------------------------------------------------------------------
export interface FormMultiSelectProps {
  id?: string;
  label?: React.ReactNode;
  required?: boolean;
  description?: React.ReactNode;
  error?: string;
  options: SelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  className?: string;
}

export const FormMultiSelect: React.FC<FormMultiSelectProps> = ({
  id,
  label,
  required,
  description,
  error,
  options,
  value = [],
  onChange,
  placeholder = "Select items...",
  className
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleOption = (optValue: string) => {
    if (value.includes(optValue)) {
      onChange(value.filter(v => v !== optValue));
    } else {
      onChange([...value, optValue]);
    }
  };

  const removeTag = (e: React.MouseEvent, optValue: string) => {
    e.stopPropagation();
    onChange(value.filter(v => v !== optValue));
  };

  return (
    <FormFieldWrapper id={id} label={label} required={required} description={description} error={error}>
      <div className="relative">
        <div
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "min-h-[44px] p-2 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center gap-1.5 cursor-pointer text-sm transition-colors",
            error && "border-red-500",
            className
          )}
        >
          {value.length === 0 ? (
            <span className="text-slate-400 px-1">{placeholder}</span>
          ) : (
            value.map((val) => {
              const labelText = options.find(o => o.value === val)?.label || val;
              return (
                <span
                  key={val}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-bold text-xs"
                >
                  {labelText}
                  <X className="w-3 h-3 cursor-pointer hover:opacity-75" onClick={(e) => removeTag(e, val)} />
                </span>
              );
            })
          )}
          <ChevronDown className="w-4 h-4 ml-auto text-slate-400" />
        </div>

        {isOpen && (
          <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto p-1.5 animate-in fade-in-50">
            {options.map((opt) => {
              const isSelected = value.includes(opt.value);
              return (
                <div
                  key={opt.value}
                  onClick={() => toggleOption(opt.value)}
                  className={cn(
                    "flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium cursor-pointer transition-colors",
                    isSelected ? "bg-primary/10 text-primary font-bold" : "hover:bg-slate-100 text-slate-700"
                  )}
                >
                  <span>{opt.label}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-primary" />}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </FormFieldWrapper>
  );
};

// ----------------------------------------------------------------------
// 14. CHECKBOX
// ----------------------------------------------------------------------
export interface FormCheckboxProps {
  id?: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  error?: string;
  className?: string;
}

export const FormCheckbox: React.FC<FormCheckboxProps> = ({
  id,
  label,
  description,
  checked,
  onChange,
  disabled,
  error,
  className
}) => {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label
        htmlFor={id}
        className={cn(
          "flex items-start gap-2.5 cursor-pointer select-none",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="w-4 h-4 mt-0.5 rounded border-slate-300 text-primary focus:ring-primary/20 accent-primary"
        />
        <div className="flex flex-col">
          <span className="text-xs font-bold text-slate-700">{label}</span>
          {description && <span className="text-[11px] text-slate-500">{description}</span>}
        </div>
      </label>
      {error && (
        <p className="text-[10px] font-bold text-red-500 flex items-center gap-1 mt-0.5">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};

// ----------------------------------------------------------------------
// 15. RADIO GROUP
// ----------------------------------------------------------------------
export interface RadioOption {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
}

export interface FormRadioGroupProps {
  id?: string;
  label?: React.ReactNode;
  required?: boolean;
  description?: React.ReactNode;
  error?: string;
  options: RadioOption[];
  value: string;
  onChange: (value: string) => void;
  layout?: 'grid' | 'stack';
  className?: string;
}

export const FormRadioGroup: React.FC<FormRadioGroupProps> = ({
  id,
  label,
  required,
  description,
  error,
  options,
  value,
  onChange,
  layout = 'grid',
  className
}) => {
  return (
    <FormFieldWrapper id={id} label={label} required={required} description={description} error={error}>
      <div className={cn(
        layout === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 gap-3" : "flex flex-col gap-2.5",
        className
      )}>
        {options.map((opt) => {
          const isSelected = value === opt.value;
          return (
            <div
              key={opt.value}
              onClick={() => onChange(opt.value)}
              className={cn(
                "cursor-pointer rounded-2xl border p-3.5 flex flex-col justify-between transition-all select-none",
                isSelected 
                  ? "border-primary bg-primary/5 shadow-sm" 
                  : "border-slate-200 bg-white hover:border-slate-300"
              )}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  {opt.icon}
                  <span className="text-xs font-bold text-slate-900">{opt.label}</span>
                </div>
                <div className={cn(
                  "w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors",
                  isSelected ? "border-primary bg-primary" : "border-slate-300"
                )}>
                  {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
              </div>
              {opt.description && (
                <p className="text-[11px] text-slate-500 font-medium pl-0.5">{opt.description}</p>
              )}
            </div>
          );
        })}
      </div>
    </FormFieldWrapper>
  );
};

// ----------------------------------------------------------------------
// 16. TOGGLE SWITCH
// ----------------------------------------------------------------------
export interface FormSwitchProps {
  id?: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export const FormSwitch: React.FC<FormSwitchProps> = ({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
  className
}) => {
  return (
    <div className={cn("flex items-center justify-between p-3 rounded-2xl border border-slate-200 bg-white", className)}>
      <div className="flex flex-col gap-0.5">
        <Label htmlFor={id} className="text-xs font-bold text-slate-800 cursor-pointer">{label}</Label>
        {description && <p className="text-[11px] text-slate-500">{description}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </div>
  );
};

// ----------------------------------------------------------------------
// 17. SEARCH INPUT
// ----------------------------------------------------------------------
export const FormSearchInput = React.forwardRef<HTMLInputElement, FormTextInputProps>((props, ref) => {
  return (
    <FormTextInput
      ref={ref}
      type="text"
      placeholder="Search..."
      leftIcon={<Search className="w-4 h-4" />}
      {...props}
    />
  );
});
FormSearchInput.displayName = 'FormSearchInput';

// ----------------------------------------------------------------------
// 18. FILE UPLOAD
// ----------------------------------------------------------------------
export interface FormFileUploadProps {
  id?: string;
  label?: React.ReactNode;
  required?: boolean;
  description?: React.ReactNode;
  error?: string;
  accept?: string;
  onFileSelect: (file: File | null) => void;
  selectedFileName?: string;
  className?: string;
}

export const FormFileUpload: React.FC<FormFileUploadProps> = ({
  id,
  label,
  required,
  description,
  error,
  accept,
  onFileSelect,
  selectedFileName,
  className
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    onFileSelect(file);
  };

  return (
    <FormFieldWrapper id={id} label={label} required={required} description={description} error={error}>
      <div
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          "border-2 border-dashed border-slate-200 hover:border-primary rounded-2xl p-4 text-center cursor-pointer transition-colors bg-slate-50/50 flex flex-col items-center justify-center gap-2",
          error && "border-red-400 bg-red-50/20",
          className
        )}
      >
        <input
          ref={fileInputRef}
          id={id}
          type="file"
          accept={accept}
          onChange={handleChange}
          className="hidden"
        />
        <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
          <Upload className="w-5 h-5" />
        </div>
        {selectedFileName ? (
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <FileText className="w-4 h-4 text-primary" />
            <span className="truncate max-w-[200px]">{selectedFileName}</span>
            <X 
              className="w-3.5 h-3.5 text-slate-400 hover:text-red-500 cursor-pointer ml-1" 
              onClick={(e) => {
                e.stopPropagation();
                onFileSelect(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
            />
          </div>
        ) : (
          <div>
            <p className="text-xs font-bold text-slate-700">Click to upload file</p>
            <p className="text-[10px] text-slate-400 mt-0.5">PDF, PNG, JPG up to 10MB</p>
          </div>
        )}
      </div>
    </FormFieldWrapper>
  );
};

// ----------------------------------------------------------------------
// 19. IMAGE UPLOAD / AVATAR
// ----------------------------------------------------------------------
export interface FormImageUploadProps {
  id?: string;
  label?: React.ReactNode;
  required?: boolean;
  description?: React.ReactNode;
  error?: string;
  imageUrl?: string;
  onImageChange: (file: File | null) => void;
  className?: string;
}

export const FormImageUpload: React.FC<FormImageUploadProps> = ({
  id,
  label,
  required,
  description,
  error,
  imageUrl,
  onImageChange,
  className
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <FormFieldWrapper id={id} label={label} required={required} description={description} error={error}>
      <div className={cn("flex items-center gap-4", className)}>
        <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center relative shrink-0">
          {imageUrl ? (
            <img src={imageUrl} alt="Upload preview" className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-7 h-7 text-slate-400" />
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onImageChange(e.target.files?.[0] || null)}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
            >
              Choose Image
            </button>
            {imageUrl && (
              <button
                type="button"
                onClick={() => onImageChange(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-colors"
              >
                Remove
              </button>
            )}
          </div>
          <span className="text-[10px] text-slate-400">JPG, PNG or GIF (max 5MB)</span>
        </div>
      </div>
    </FormFieldWrapper>
  );
};

// ----------------------------------------------------------------------
// 20. OTP / PIN INPUT
// ----------------------------------------------------------------------
export interface FormOTPInputProps {
  id?: string;
  label?: React.ReactNode;
  length?: number;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  className?: string;
}

export const FormOTPInput: React.FC<FormOTPInputProps> = ({
  id,
  label,
  length = 6,
  value = '',
  onChange,
  error,
  className
}) => {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  const handleDigitChange = (index: number, digit: string) => {
    const valArr = value.split('');
    valArr[index] = digit.slice(-1); // keep last digit
    const newLengthVal = valArr.join('');
    onChange(newLengthVal);

    if (digit && index < length - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  return (
    <FormFieldWrapper id={id} label={label} error={error}>
      <div className={cn("flex items-center gap-2 justify-between", className)}>
        {Array.from({ length }).map((_, idx) => (
          <input
            key={idx}
            ref={(el) => { inputsRef.current[idx] = el; }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={value[idx] || ''}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className={cn(
              "w-11 h-12 text-center text-lg font-bold rounded-xl border border-slate-200 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20",
              error && "border-red-500 bg-red-50/20"
            )}
          />
        ))}
      </div>
    </FormFieldWrapper>
  );
};

// ----------------------------------------------------------------------
// 21. FORM ERROR / ALERT MESSAGE COMPONENT
// ----------------------------------------------------------------------
export interface FormErrorMessageProps {
  message?: string | null;
  type?: 'error' | 'warning' | 'success' | 'info';
  className?: string;
}

export const FormErrorMessage: React.FC<FormErrorMessageProps> = ({
  message,
  type = 'error',
  className
}) => {
  if (!message) return null;

  const styles = {
    error: "bg-red-50 border-red-200 text-red-800",
    warning: "bg-amber-50 border-amber-200 text-amber-800",
    success: "bg-emerald-50 border-emerald-200 text-emerald-800",
    info: "bg-blue-50 border-blue-200 text-blue-800"
  };

  const icons = {
    error: <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />,
    warning: <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />,
    success: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
    info: <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
  };

  return (
    <div className={cn("p-3 rounded-xl border text-xs font-medium flex items-center gap-2 animate-in fade-in-50", styles[type], className)}>
      {icons[type]}
      <span>{message}</span>
    </div>
  );
};
