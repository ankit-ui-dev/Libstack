import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Initialize App Check for production
if (typeof window !== 'undefined' && (import.meta as any).env.PROD) {
  // Use VITE_RECAPTCHA_SITE_KEY from environment variables
  const siteKey = (import.meta as any).env.VITE_RECAPTCHA_SITE_KEY;
  if (siteKey) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true
    });
  }
}

let db: any;
let auth: any;

try {
  db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
} catch (err) {
  console.error("Firestore initialization failed:", err);
  db = getFirestore(app); // Fallback to default
}

try {
  auth = getAuth(app);
} catch (err) {
  console.error("Auth initialization failed:", err);
}

export { db, auth };

// Secondary app for creating accounts without logging out the active admin
export const secondaryApp = initializeApp(firebaseConfig, 'SecondaryApp');
export const secondaryAuth = getAuth(secondaryApp);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

import { logError } from './logger';

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null, shouldThrow = true) {
  const errMessage = error instanceof Error ? error.message : String(error);
  
  logError('Firestore', operationType, error, { path }).catch(e => console.error('Failed to log firestore error:', e));

  const errInfo: FirestoreErrorInfo = {
    error: errMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider: any) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };

  if (shouldThrow) {
    throw new Error(JSON.stringify(errInfo));
  } else {
    console.error("Firestore error (suppressed throw):", errInfo);
  }
}


