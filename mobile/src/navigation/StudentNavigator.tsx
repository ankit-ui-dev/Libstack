import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StudentStackParamList, StudentTabParamList } from './types';
import { StudentHomeScreen } from '../screens/student/StudentHomeScreen';
import { StudentAttendanceScreen } from '../screens/student/StudentAttendanceScreen';
import { StudentFeesScreen } from '../screens/student/StudentFeesScreen';
import { StudentNotificationsScreen } from '../screens/student/StudentNotificationsScreen';
import { StudentProfileScreen } from '../screens/student/StudentProfileScreen';
import { BillDetailsScreen } from '../screens/student/BillDetailsScreen';
import { PaymentScreen } from '../screens/student/PaymentScreen';
import { PaymentHistoryScreen } from '../screens/student/PaymentHistoryScreen';
import { SeatDetailsScreen } from '../screens/student/SeatDetailsScreen';
import { NotificationDetailsScreen } from '../screens/student/NotificationDetailsScreen';
import { COLORS, TYPOGRAPHY } from '../constants/theme';

const Tab = createBottomTabNavigator<StudentTabParamList>();
const Stack = createNativeStackNavigator<StudentStackParamList>();

function TabIcon({ icon, focused }: { icon: string; focused: boolean }) {
  return (
    <View style={styles.iconContainer}>
      <Text style={[styles.iconText, focused && styles.focusedIconText]}>{icon}</Text>
    </View>
  );
}

const StudentTabNavigator: React.FC = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabBarLabel
      }}
    >
      <Tab.Screen
        name="StudentHomeTab"
        component={StudentHomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="🏠" focused={focused} />
        }}
      />
      <Tab.Screen
        name="StudentAttendanceTab"
        component={StudentAttendanceScreen}
        options={{
          tabBarLabel: 'Attendance',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="📅" focused={focused} />
        }}
      />
      <Tab.Screen
        name="StudentFeesTab"
        component={StudentFeesScreen}
        options={{
          tabBarLabel: 'Fees',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="💳" focused={focused} />
        }}
      />
      <Tab.Screen
        name="StudentNotificationsTab"
        component={StudentNotificationsScreen}
        options={{
          tabBarLabel: 'Alerts',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="🔔" focused={focused} />
        }}
      />
      <Tab.Screen
        name="StudentProfileTab"
        component={StudentProfileScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="👤" focused={focused} />
        }}
      />
    </Tab.Navigator>
  );
};

export const StudentNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="StudentTabs" component={StudentTabNavigator} />
      <Stack.Screen name="StudentHome" component={StudentHomeScreen} />
      <Stack.Screen name="StudentAttendance" component={StudentAttendanceScreen} />
      <Stack.Screen name="StudentFees" component={StudentFeesScreen} />
      <Stack.Screen name="StudentNotifications" component={StudentNotificationsScreen} />
      <Stack.Screen name="StudentProfile" component={StudentProfileScreen} />
      <Stack.Screen name="BillDetails" component={BillDetailsScreen} />
      <Stack.Screen name="Payment" component={PaymentScreen} />
      <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} />
      <Stack.Screen name="SeatDetails" component={SeatDetailsScreen} />
      <Stack.Screen name="NotificationDetails" component={NotificationDetailsScreen} />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: COLORS.surface,
    borderTopColor: COLORS.border,
    borderTopWidth: 1,
    height: 60,
    paddingBottom: 6,
    paddingTop: 6
  },
  tabBarLabel: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    fontWeight: TYPOGRAPHY.fontWeight.medium
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconText: {
    fontSize: 20,
    opacity: 0.7
  },
  focusedIconText: {
    opacity: 1
  }
});
