import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const validatePhone = (phone: string) => /^[1-9][0-9]{9}$/.test(phone);
export const normalizePhone = (phone: string) => {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.replace(/^0+/, '').slice(0, 10);
};
export const validateGST = (gst: string) => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gst);
export const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Failed to copy text: ', err);
    return false;
  }
}

export const formatDuration = (minutes: number) => {
  if (minutes < 60) return `${minutes} mins`;
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;
  return `${hours} hr${hours > 1 ? 's' : ''}${remainingMins > 0 ? ` ${remainingMins} min${remainingMins !== 1 ? 's' : ''}` : ''}`;
};

export const toJSDate = (date: any): Date | null => {
  if (!date) return null;
  if (date.toDate && typeof date.toDate === 'function') return date.toDate();
  if (date instanceof Date) return date;
  if (typeof date === 'string' || typeof date === 'number') return new Date(date);
  return null;
};

export function getFriendlyErrorMessage(error: any): string {
  if (!error) return "An unexpected error occurred. Please try again.";
  
  const errStr = typeof error === 'string' ? error : (error.message || String(error));
  const errCode = error.code || '';

  // Firebase Auth Error Codes
  if (errCode === 'auth/quota-exceeded' || errStr.includes('quota-exceeded')) {
    return "SMS verification quota reached for today. Please log in with your password or contact your library administrator.";
  }
  if (errCode === 'auth/email-already-in-use' || errStr.includes('email-already-in-use')) {
    return "This email is already registered.";
  }
  if (errCode === 'auth/invalid-email' || errStr.includes('invalid-email')) {
    return "Please enter a valid email address.";
  }
  if (errCode === 'auth/weak-password' || errStr.includes('weak-password')) {
    return "The password is too weak. Please use at least 8 characters with uppercase, lowercase, numbers, and special characters.";
  }
  if (errCode === 'auth/user-not-found' || errStr.includes('user-not-found')) {
    return "No account found with this email address.";
  }
  if (errCode === 'auth/wrong-password' || errStr.includes('wrong-password') || errCode === 'auth/invalid-credential' || errStr.includes('invalid-credential')) {
    return "Incorrect password. Please try again.";
  }
  if (errCode === 'auth/invalid-verification-code' || errStr.includes('invalid-verification-code') || errStr.includes('invalid-otp')) {
    return "Invalid OTP. Please regenerate the OTP and try again.";
  }
  if (errCode === 'auth/network-request-failed' || errStr.includes('network-request-failed')) {
    return "Network error. Please check your internet connection and try again.";
  }
  if (errCode === 'auth/too-many-requests' || errStr.includes('too-many-requests')) {
    return "Your account has been temporarily locked for 24 hours due to multiple failed login attempts. Please try again later or reset your password.";
  }
  if (errCode === 'auth/operation-not-allowed' || errStr.includes('operation-not-allowed')) {
    return "Unable to send OTP. Phone authentication is not enabled for this project. Please contact your administrator.";
  }
  if (errCode === 'auth/captcha-check-failed' || errStr.includes('captcha-check-failed')) {
    return "reCAPTCHA verification failed. Please try again.";
  }
  if (errStr.includes('reCAPTCHA') || errStr.includes('captcha')) {
    return "Something went wrong with the security check. Please refresh and try again.";
  }
  if (errStr.includes('SMS') || errStr.includes('OTP')) {
    return "Unable to send OTP. Please try again later.";
  }

  // Firestore / General Permission & Operation Errors
  if (errStr.includes('permission-denied') || errStr.includes('Permission denied') || errStr.includes('permissions') || errStr.includes('insufficient permissions')) {
    return "Something went wrong with the access check. Please try again or contact support.";
  }
  if (errStr.includes('already-exists')) {
    return "This record already exists in the system.";
  }
  if (errStr.includes('not-found')) {
    return "The requested record was not found.";
  }
  if (errStr.includes('resource-exhausted')) {
    return "The system is currently busy. Please wait a moment and try again.";
  }
  if (errStr.includes('invalid-argument')) {
    return "Invalid data was provided. Please verify your input and try again.";
  }
  if (errStr.includes('unauthenticated')) {
    return "Your session has expired. Please sign in again.";
  }

  // Generic clean replacement
  if (errCode && errCode.startsWith('auth/')) {
    return "Something went wrong with the authentication. Please try again later.";
  }
  if (errStr.toLowerCase().includes('firebase') || errStr.toLowerCase().includes('permission')) {
    return "Something went wrong. Please try again later or contact support.";
  }

  return errStr;
}

export function getContrastColor(hexColor?: string): string {
  if (!hexColor) return '#ffffff';
  
  // Remove the hash if it's there
  const hex = hexColor.replace('#', '');
  
  // If short hex (e.g. #FFF)
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#000000' : '#ffffff';
  }
  
  // Convert to RGB
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  
  // Calculate relative luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  
  return luminance > 0.5 ? '#000000' : '#ffffff';
}

