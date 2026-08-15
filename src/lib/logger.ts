import { db, auth } from './firebase';
import { collection, addDoc, serverTimestamp, doc, getDoc } from 'firebase/firestore';

export enum LogLevel {
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  CRITICAL = 'critical',
  SUCCESS = 'success',
}

// Local cache to prevent duplicate logs (errors only)
const recentLogs = new Set<string>();

export async function logSystemEvent(
  level: LogLevel,
  module: string,
  action: string,
  message: string,
  metadata?: any
) {
  // Filter out development noise
  if (message.toLowerCase().includes('vite') || 
      message.toLowerCase().includes('websocket') || 
      message.toLowerCase().includes('hmr')) {
     return;
  }

  const logKey = `${level}:${module}:${action}:${message.slice(0, 100)}`;
  if (recentLogs.has(logKey)) return;
  recentLogs.add(logKey);
  setTimeout(() => recentLogs.delete(logKey), 60000); // 1 minute deduplication

  // Calculate TTL (30 days)
  const expireDate = new Date();
  expireDate.setDate(expireDate.getDate() + 30);

  const entry: any = {
    userId: auth.currentUser?.uid || null,
    userEmail: auth.currentUser?.email || null,
    userName: auth.currentUser?.displayName || null,
    page: window.location.pathname,
    route: window.location.hash || window.location.pathname,
    module,
    action,
    message,
    level,
    browser: getBrowserInfo(),
    os: getOSInfo(),
    device: /Mobile|Android|iPhone/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop',
    sessionId: sessionStorage.getItem('sessionId') || (Math.random().toString(36).substring(2, 15)),
    requestId: Math.random().toString(36).substring(2, 9),
    metadata: deepClean(metadata),
    timestamp: serverTimestamp(),
    expireAt: expireDate, // For Firestore TTL
  };

  if (!sessionStorage.getItem('sessionId')) {
    sessionStorage.setItem('sessionId', entry.sessionId);
  }

  if (metadata?.stack) entry.stack = metadata.stack;
  if (metadata?.component) entry.component = metadata.component;
  if (metadata?.libraryId) entry.libraryId = metadata.libraryId;
  if (metadata?.libraryName) entry.libraryName = metadata.libraryName;

  // Log to console for developer visibility
  if (level === LogLevel.ERROR || level === LogLevel.CRITICAL) {
    console.error(`[${level.toUpperCase()}] ${module}:${action} - ${message}`, entry);
  } else if (level === LogLevel.WARN) {
    console.warn(`[${level.toUpperCase()}] ${module}:${action} - ${message}`, entry);
  }

  try {
    await addDoc(collection(db, 'system_logs'), entry);
  } catch (e) {
    // Fail silently in UI to not disrupt user
  }
}

export async function logError(module: string, action: string, error: any, metadata?: any) {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  
  return logSystemEvent(
    LogLevel.ERROR, 
    module, 
    action, 
    message, 
    { ...metadata, stack }
  );
}

export async function logCritical(module: string, action: string, error: any, metadata?: any) {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  
  return logSystemEvent(
    LogLevel.CRITICAL, 
    module, 
    action, 
    message, 
    { ...metadata, stack }
  );
}

export async function logInfo(module: string, action: string, message: string, metadata?: any) {
  return logSystemEvent(LogLevel.INFO, module, action, message, metadata);
}

export async function logWarn(module: string, action: string, message: string, metadata?: any) {
  return logSystemEvent(LogLevel.WARN, module, action, message, metadata);
}

export async function logSuccess(module: string, action: string, message: string, metadata?: any) {
  return logSystemEvent(LogLevel.SUCCESS, module, action, message, metadata);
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

export async function logAudit(
  action: string, 
  details: any, 
  entityType?: string, 
  entityId?: string, 
  oldData?: any, 
  newData?: any
) {
  try {
    let userData = null;
    try {
      if (auth.currentUser) {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        userData = userDoc.exists() ? userDoc.data() : null;
      }
    } catch (readErr) {
      console.warn("Could not fetch user data for audit log:", readErr);
    }

    const entry = {
      action,
      who: auth.currentUser?.uid || 'anonymous',
      whoEmail: auth.currentUser?.email || null,
      userRole: userData?.role || 'guest',
      when: serverTimestamp(),
      timestamp: serverTimestamp(), // Keep for legacy
      userId: auth.currentUser?.uid || 'anonymous', // Keep for legacy
      libraryId: (details?.libraryId || userData?.libraryId || null) as string | null,
      entityType: entityType || null,
      entityId: entityId || null,
      oldData: deepClean(oldData) || null,
      newData: deepClean(newData) || null,
      details: deepClean(details) || {},
    };
    await addDoc(collection(db, 'audit_logs'), entry);
  } catch (err) {
    console.error("Audit log failed:", err);
  }
}

function getBrowserInfo(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Firefox')) return 'Firefox';
  if (ua.includes('Chrome')) return 'Chrome';
  if (ua.includes('Safari')) return 'Safari';
  if (ua.includes('Edge')) return 'Edge';
  return 'Unknown';
}

function getOSInfo(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Windows')) return 'Windows';
  if (ua.includes('Mac')) return 'MacOS';
  if (ua.includes('Linux')) return 'Linux';
  if (ua.includes('Android')) return 'Android';
  if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
  return 'Unknown';
}

function deepClean(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== 'object') return obj;
  if (obj instanceof Error) return { message: obj.message, stack: obj.stack };
  
  if (Array.isArray(obj)) {
    return obj.map(item => deepClean(item)).filter(item => item !== undefined);
  }

  const clean: any = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const val = obj[key];
      if (val === undefined) continue;
      // Skip potentially circular or too large objects
      if (typeof val === 'function') continue;
      if (val instanceof HTMLElement) continue;
      
      const cleanedVal = deepClean(val);
      if (cleanedVal !== undefined) {
        clean[key] = cleanedVal;
      }
    }
  }
  return clean;
}
