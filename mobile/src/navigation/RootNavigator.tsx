import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../hooks/useAuth';
import { RootStackParamList } from './types';
import { AuthNavigator } from './AuthNavigator';
import { StudentNavigator } from './StudentNavigator';
import { LibraryNavigator } from './LibraryNavigator';
import { SuperAdminNoticeScreen } from '../screens/auth/SuperAdminNoticeScreen';
import { LoadingScreen } from '../components/common/LoadingScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen message="Loading LibStack Mobile..." />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!session ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : session.role === 'super-admin' ? (
          <Stack.Screen name="SuperAdminNotice" component={SuperAdminNoticeScreen} />
        ) : session.role === 'student' ? (
          <Stack.Screen name="StudentApp" component={StudentNavigator} />
        ) : (
          <Stack.Screen name="LibraryApp" component={LibraryNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
