import { collection, doc, getDocs, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { SubscriptionPlan, BillingDuration } from '../types';

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'micro',
    name: 'Micro Library',
    seatLimit: 50,
    price: 499,
    billingCycle: 'monthly',
    features: ['Up to 50 Active Students', 'Attendance & Overtime Tracking', 'Seat Layout Manager', 'Inquiry Management'],
    isActive: true,
  },
  {
    id: 'standard',
    name: 'Standard',
    seatLimit: 100,
    price: 899,
    billingCycle: 'monthly',
    features: ['Up to 100 Active Students', 'Full Feature Access', 'Attendance & Overtime Alerts', 'Custom Reports'],
    isActive: true,
  },
  {
    id: 'growth',
    name: 'Growth Pro',
    seatLimit: 200,
    price: 1499,
    billingCycle: 'monthly',
    features: ['Up to 200 Active Students', 'Priority Support', 'Advanced Analytics', 'Unlimited Staff Accounts'],
    isActive: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    seatLimit: 999,
    price: 2999,
    billingCycle: 'monthly',
    features: ['Up to 999 Active Students', 'Dedicated Support', 'Custom Branding', 'SLA Guarantee'],
    isActive: true,
  },
  {
    id: 'custom',
    name: 'Custom Plan',
    seatLimit: 150,
    price: 1200,
    billingCycle: 'monthly',
    features: ['Custom Active Seat Capacity', 'Tailored Custom Pricing'],
    isActive: true,
    isCustom: true,
  }
];

export const DEFAULT_BILLING_DURATIONS: BillingDuration[] = [
  { id: 'monthly', name: 'Monthly', months: 1, discountPercent: 0, isActive: true },
  { id: 'quarterly', name: 'Quarterly (3 Months)', months: 3, discountPercent: 5, isActive: true },
  { id: 'half_yearly', name: 'Half-Yearly (6 Months)', months: 6, discountPercent: 10, isActive: true },
  { id: 'yearly', name: 'Yearly (12 Months)', months: 12, discountPercent: 20, isActive: true }
];

export interface BillingSettings {
  trialPeriodDays: number;
  gstPercentage: number;
}

const DEFAULT_BILLING_SETTINGS: BillingSettings = {
  trialPeriodDays: 7,
  gstPercentage: 18
};

// Cached values to avoid unnecessary reads within a session
let cachedPlans: SubscriptionPlan[] | null = null;
let cachedDurations: BillingDuration[] | null = null;
let cachedSettings: BillingSettings | null = null;

export const clearSubscriptionCache = () => {
  cachedPlans = null;
  cachedDurations = null;
  cachedSettings = null;
};

/**
 * Fetches all subscription plans. Seeds Firestore with defaults if empty.
 */
export const getSubscriptionPlans = async (forceRefresh = false): Promise<SubscriptionPlan[]> => {
  if (cachedPlans && !forceRefresh) {
    return cachedPlans;
  }

  try {
    const collRef = collection(db, 'subscription_plans');
    const snap = await getDocs(collRef);

    if (snap.empty) {
      // Seed plans
      for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
        await setDoc(doc(db, 'subscription_plans', plan.id), plan);
      }
      cachedPlans = DEFAULT_SUBSCRIPTION_PLANS;
      return DEFAULT_SUBSCRIPTION_PLANS;
    }

    const plans = snap.docs.map(d => d.data() as SubscriptionPlan);
    // Sort custom plan to the end, or sort by price
    plans.sort((a, b) => {
      if (a.isCustom) return 1;
      if (b.isCustom) return -1;
      return a.price - b.price;
    });

    cachedPlans = plans;
    return plans;
  } catch (err) {
    console.error('Error fetching subscription plans:', err);
    return DEFAULT_SUBSCRIPTION_PLANS;
  }
};

/**
 * Saves a subscription plan (Create or Update)
 */
export const saveSubscriptionPlan = async (plan: SubscriptionPlan): Promise<string> => {
  if (!plan.name || !plan.name.trim()) {
    throw new Error('Plan name is required.');
  }

  const collectionRef = collection(db, 'subscription_plans');
  let planId = plan.id ? plan.id.trim() : '';

  if (planId) {
    // Update existing record
    const docRef = doc(db, 'subscription_plans', planId);
    await setDoc(docRef, { ...plan, id: planId, updatedAt: serverTimestamp() }, { merge: true });
  } else {
    // Create new record with auto-generated ID from Firestore
    const newDocRef = doc(collectionRef);
    planId = newDocRef.id;
    await setDoc(newDocRef, {
      ...plan,
      id: planId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  cachedPlans = null; // Invalidate cache
  return planId;
};

/**
 * Deletes a subscription plan
 */
export const deleteSubscriptionPlan = async (id: string): Promise<void> => {
  if (!id || !id.trim()) return;
  const docRef = doc(db, 'subscription_plans', id.trim());
  await deleteDoc(docRef);
  cachedPlans = null; // Invalidate cache
};

/**
 * Fetches all billing durations. Seeds Firestore with defaults if empty.
 */
export const getBillingDurations = async (forceRefresh = false): Promise<BillingDuration[]> => {
  if (cachedDurations && !forceRefresh) {
    return cachedDurations;
  }

  try {
    const collRef = collection(db, 'billing_durations');
    const snap = await getDocs(collRef);

    if (snap.empty) {
      // Seed durations
      for (const duration of DEFAULT_BILLING_DURATIONS) {
        await setDoc(doc(db, 'billing_durations', duration.id), duration);
      }
      cachedDurations = DEFAULT_BILLING_DURATIONS;
      return DEFAULT_BILLING_DURATIONS;
    }

    const durations = snap.docs.map(d => d.data() as BillingDuration);
    durations.sort((a, b) => a.months - b.months);

    cachedDurations = durations;
    return durations;
  } catch (err) {
    console.error('Error fetching billing durations:', err);
    return DEFAULT_BILLING_DURATIONS;
  }
};

/**
 * Saves a billing duration (Create or Update)
 */
export const saveBillingDuration = async (duration: BillingDuration): Promise<string> => {
  if (!duration.name || !duration.name.trim()) {
    throw new Error('Duration name is required.');
  }
  if (typeof duration.months !== 'number' || duration.months < 1) {
    throw new Error('Valid months duration (at least 1) is required.');
  }

  const collectionRef = collection(db, 'billing_durations');
  let durationId = duration.id ? duration.id.trim() : '';

  if (durationId) {
    // Update existing record
    const docRef = doc(db, 'billing_durations', durationId);
    await setDoc(docRef, { ...duration, id: durationId, updatedAt: serverTimestamp() }, { merge: true });
  } else {
    // Create new record with auto-generated ID from Firestore
    const newDocRef = doc(collectionRef);
    durationId = newDocRef.id;
    await setDoc(newDocRef, {
      ...duration,
      id: durationId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  cachedDurations = null; // Invalidate cache
  return durationId;
};

/**
 * Deletes a billing duration
 */
export const deleteBillingDuration = async (id: string): Promise<void> => {
  if (!id || !id.trim()) return;
  const docRef = doc(db, 'billing_durations', id.trim());
  await deleteDoc(docRef);
  cachedDurations = null; // Invalidate cache
};

/**
 * Fetches billing settings (trial duration, GST %, etc.)
 */
export const getBillingSettings = async (forceRefresh = false): Promise<BillingSettings> => {
  if (cachedSettings && !forceRefresh) {
    return cachedSettings;
  }

  try {
    const docRef = doc(db, 'system_settings', 'billing');
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      try {
        await setDoc(docRef, DEFAULT_BILLING_SETTINGS);
      } catch (e) {
        // Suppress write error for unauthenticated/guest users
      }
      cachedSettings = DEFAULT_BILLING_SETTINGS;
      return DEFAULT_BILLING_SETTINGS;
    }

    const data = docSnap.data() as BillingSettings;
    cachedSettings = data;
    return data;
  } catch (err) {
    console.warn('Billing settings unreadable, using default system values:', err);
    return DEFAULT_BILLING_SETTINGS;
  }
};

/**
 * Saves billing settings
 */
export const saveBillingSettings = async (settings: BillingSettings): Promise<void> => {
  const docRef = doc(db, 'system_settings', 'billing');
  await setDoc(docRef, settings, { merge: true });
  cachedSettings = settings;
};
