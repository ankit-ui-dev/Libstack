import { db, auth } from './firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

export enum LogLevel {
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

export interface LogEntry {
  userId?: string;
  userEmail?: string;
  page: string;
  module: string;
  action: string;
  message: string;
  stack?: string;
  level: LogLevel;
  metadata?: any;
  timestamp: any;
}

function deepClean(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(deepClean);
  
  const cleaned: any = {};
  Object.keys(obj).forEach(key => {
    const value = obj[key];
    if (value !== undefined) {
      cleaned[key] = deepClean(value);
    }
  });
  return cleaned;
}

function getBrowserInfo() {
  const ua = navigator.userAgent;
  let browser = "Unknown";
  if (ua.indexOf("Firefox") > -1) browser = "Firefox";
  else if (ua.indexOf("SamsungBrowser") > -1) browser = "Samsung Browser";
  else if (ua.indexOf("Opera") > -1 || ua.indexOf("OPR") > -1) browser = "Opera";
  else if (ua.indexOf("Trident") > -1) browser = "IE";
  else if (ua.indexOf("Edge") > -1 || ua.indexOf("Edg") > -1) browser = "Edge";
  else if (ua.indexOf("Chrome") > -1) browser = "Chrome";
  else if (ua.indexOf("Safari") > -1) browser = "Safari";
  return browser;
}

function getOSInfo() {
  const ua = navigator.userAgent;
  let os = "Unknown";
  if (ua.indexOf("Win") > -1) os = "Windows";
  else if (ua.indexOf("Mac") > -1) os = "MacOS";
  else if (ua.indexOf("X11") > -1) os = "UNIX";
  else if (ua.indexOf("Linux") > -1) os = "Linux";
  else if (/Android/.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/.test(ua)) os = "iOS";
  return os;
}

export async function logError(module: string, action: string, error: any, metadata?: any) {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  
  const entry: any = {
    userId: auth.currentUser?.uid || null,
    userEmail: auth.currentUser?.email || null,
    userName: auth.currentUser?.displayName || null,
    page: window.location.pathname,
    route: window.location.hash || window.location.pathname,
    module,
    action,
    message,
    stack: stack || null,
    level: LogLevel.ERROR,
    browser: getBrowserInfo(),
    os: getOSInfo(),
    device: /Mobile|Android|iPhone/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop',
    sessionId: sessionStorage.getItem('sessionId') || (Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)),
    requestId: Math.random().toString(36).substring(2, 9),
    metadata: deepClean(metadata),
    timestamp: serverTimestamp(),
  };

  // If session ID wasn't set, set it now
  if (!sessionStorage.getItem('sessionId')) {
    sessionStorage.setItem('sessionId', entry.sessionId);
  }

  // Extract API info if available in metadata
  if (metadata?.apiEndpoint) entry.apiEndpoint = metadata.apiEndpoint;
  if (metadata?.httpMethod) entry.httpMethod = metadata.httpMethod;
  if (metadata?.statusCode) entry.statusCode = metadata.statusCode;
  if (metadata?.requestPayload) entry.requestPayload = metadata.requestPayload;
  if (metadata?.responsePayload) entry.responsePayload = metadata.responsePayload;
  if (metadata?.component) entry.component = metadata.component;

  if (message.toLowerCase().includes('vite') || 
      message.toLowerCase().includes('websocket') || 
      message.toLowerCase().includes('hmr')) {
     return;
  }

  if (!message.includes('vite') && !message.includes('websocket')) {
     console.error(`[${module}:${action}]`, entry);
  }

  try {
    await addDoc(collection(db, 'system_logs'), entry);
  } catch (e) {
    // console.error('Failed to save log to Firestore:', e);
  }
}

export function initGlobalErrorLogging() {
  window.onerror = (message, source, lineno, colno, error) => {
    logError('Global', 'onerror', error || message, { source, lineno, colno }).catch(() => {});
  };

  window.onunhandledrejection = (event) => {
    logError('Global', 'unhandledrejection', event.reason).catch(() => {});
    // event.preventDefault();
  };
}
