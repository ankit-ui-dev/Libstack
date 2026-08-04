import 'react-native-gesture-handler';
import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from './src/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { UserProfile } from './src/types';
import { View, ActivityIndicator } from 'react-native';

// Import screens (to be created)
import LoginScreen from './src/screens/LoginScreen';
import SuperAdminDashboard from './src/screens/SuperAdminDashboard';
import LibraryAdminDashboard from './src/screens/LibraryAdminDashboard';
import StudentDashboard from './src/screens/StudentDashboard';

import "./src/global.css";

const Stack = createStackNavigator();

export default function App() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const docRef = doc(db, 'users', firebaseUser.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          }
        } catch (error) {
          console.error("Error fetching user profile:", error);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0f172a" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            {profile?.role === 'super-admin' && (
              <Stack.Screen name="SuperAdminDashboard" component={SuperAdminDashboard} />
            )}
            {(profile?.role === 'library-admin' || profile?.role === 'library-staff') && (
              <Stack.Screen name="LibraryAdminDashboard" component={LibraryAdminDashboard} />
            )}
            {profile?.role === 'student' && (
              <Stack.Screen name="StudentDashboard" component={StudentDashboard} />
            )}
            {/* Fallback if no role found */}
            {!profile?.role && (
              <Stack.Screen name="Login" component={LoginScreen} />
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
