import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';
import { LibraryAttendanceScreen } from '../screens/library/LibraryAttendanceScreen';
import { LibraryFeesScreen } from '../screens/library/LibraryFeesScreen';
import { LibraryHomeScreen } from '../screens/library/LibraryHomeScreen';
import { LibraryMoreScreen } from '../screens/library/LibraryMoreScreen';
import { LibrarySeatsScreen } from '../screens/library/LibrarySeatsScreen';
import { LibraryStudentsScreen } from '../screens/library/LibraryStudentsScreen';
import { LibraryTabParamList } from './types';

const Tab = createBottomTabNavigator<LibraryTabParamList>();

const TabIcon: React.FC<{ icon: string; focused: boolean }> = ({ icon, focused }) => (
  <View style={[styles.iconContainer, focused && styles.focusedIconContainer]}>
    <Text style={[styles.iconText, focused && styles.focusedIconText]}>{icon}</Text>
  </View>
);

export const LibraryTabNavigator: React.FC = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 60,
          paddingBottom: 8,
          paddingTop: 8
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: 'bold'
        }
      }}
    >
      <Tab.Screen
        name="TabHome"
        component={LibraryHomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="🏠" focused={focused} />
        }}
      />
      <Tab.Screen
        name="TabStudents"
        component={LibraryStudentsScreen}
        options={{
          tabBarLabel: 'Students',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="👥" focused={focused} />
        }}
      />
      <Tab.Screen
        name="TabSeats"
        component={LibrarySeatsScreen}
        options={{
          tabBarLabel: 'Seats',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="🪑" focused={focused} />
        }}
      />
      <Tab.Screen
        name="TabAttendance"
        component={LibraryAttendanceScreen}
        options={{
          tabBarLabel: 'Attendance',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="📅" focused={focused} />
        }}
      />
      <Tab.Screen
        name="TabFees"
        component={LibraryFeesScreen}
        options={{
          tabBarLabel: 'Fees',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="💳" focused={focused} />
        }}
      />
      <Tab.Screen
        name="TabMore"
        component={LibraryMoreScreen}
        options={{
          tabBarLabel: 'More',
          tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon="⚙️" focused={focused} />
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  focusedIconContainer: {},
  iconText: {
    fontSize: 18,
    opacity: 0.6
  },
  focusedIconText: {
    opacity: 1.0
  }
});
