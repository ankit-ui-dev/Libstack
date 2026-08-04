import React from 'react';
import { View, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { LayoutDashboard, Clock, QrCode, CreditCard, User } from 'lucide-react-native';

import { RootStackParamList, MainTabParamList } from './types';
import { SplashScreen } from '../screens/SplashScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { StudentDashboardScreen } from '../screens/StudentDashboardScreen';
import { MyProfileScreen } from '../screens/MyProfileScreen';
import { MyAttendanceScreen } from '../screens/MyAttendanceScreen';
import { QRCodeScreen } from '../screens/QRCodeScreen';
import { PaymentHistoryScreen } from '../screens/PaymentHistoryScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#0f172a',
          borderTopColor: '#1e293b',
          height: 65,
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarActiveTintColor: '#3b82f6',
        tabBarInactiveTintColor: '#64748b',
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: 'bold',
        }
      }}
    >
      <Tab.Screen 
        name="Dashboard" 
        component={StudentDashboardScreen} 
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size} color={color} />
        }}
      />
      <Tab.Screen 
        name="Attendance" 
        component={MyAttendanceScreen} 
        options={{
          tabBarLabel: 'Attendance',
          tabBarIcon: ({ color, size }) => <Clock size={size} color={color} />
        }}
      />
      <Tab.Screen 
        name="QRCodeTab" 
        component={QRCodeScreen} 
        options={{
          tabBarLabel: 'Pass & QR',
          tabBarIcon: ({ color, size }) => <QrCode size={size} color={color} />
        }}
      />
      <Tab.Screen 
        name="Payments" 
        component={PaymentHistoryScreen} 
        options={{
          tabBarLabel: 'Payments',
          tabBarIcon: ({ color, size }) => <CreditCard size={size} color={color} />
        }}
      />
      <Tab.Screen 
        name="Profile" 
        component={MyProfileScreen} 
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />
        }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator 
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#0f172a' }
        }}
      >
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen name="MainTabs" component={MainTabNavigator} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
