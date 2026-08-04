import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  initializeAuth, 
  getReactNativePersistence 
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Reusing existing project Firebase configuration
const firebaseConfig = {
  projectId: "subtle-presence-200406",
  appId: "1:2185411235:web:16f4a6fd467029bc015d16",
  apiKey: "AIzaSyCcedVwqSDDBKinEhUpvkLwtIEaF81AsYA",
  authDomain: "subtle-presence-200406.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-db4fb652-2c4b-45f2-a9ed-700d575f45eb",
  storageBucket: "subtle-presence-200406.firebasestorage.app",
  messagingSenderId: "2185411235"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
  });
} catch (e) {
  auth = getAuth(app);
}

const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const storage = getStorage(app);

export { app, auth, db, storage };
