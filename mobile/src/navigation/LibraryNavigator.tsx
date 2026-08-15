import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { AddStudentScreen } from '../screens/library/AddStudentScreen';
import { CreateBillScreen } from '../screens/library/CreateBillScreen';
import { EditStudentScreen } from '../screens/library/EditStudentScreen';
import { LibraryAttendanceScreen } from '../screens/library/LibraryAttendanceScreen';
import { LibraryBillDetailsScreen } from '../screens/library/LibraryBillDetailsScreen';
import { LibraryFeesScreen } from '../screens/library/LibraryFeesScreen';
import { LibraryInquiriesScreen } from '../screens/library/LibraryInquiriesScreen';
import { LibraryNotificationsScreen } from '../screens/library/LibraryNotificationsScreen';
import { LibraryProfileScreen } from '../screens/library/LibraryProfileScreen';
import { LibrarySeatsScreen } from '../screens/library/LibrarySeatsScreen';
import { LibraryStudentDetailsScreen } from '../screens/library/LibraryStudentDetailsScreen';
import { LibraryStudentsScreen } from '../screens/library/LibraryStudentsScreen';
import { LibraryTabNavigator } from './LibraryTabNavigator';
import { LibraryStackParamList } from './types';

const Stack = createNativeStackNavigator<LibraryStackParamList>();

export const LibraryNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="LibraryTabs" component={LibraryTabNavigator} />
      <Stack.Screen name="LibraryStudents" component={LibraryStudentsScreen} />
      <Stack.Screen name="LibraryStudentDetails" component={LibraryStudentDetailsScreen} />
      <Stack.Screen name="AddStudent" component={AddStudentScreen} />
      <Stack.Screen name="EditStudent" component={EditStudentScreen} />
      <Stack.Screen name="LibrarySeats" component={LibrarySeatsScreen} />
      <Stack.Screen name="LibraryAttendance" component={LibraryAttendanceScreen} />
      <Stack.Screen name="LibraryFees" component={LibraryFeesScreen} />
      <Stack.Screen name="LibraryBillDetails" component={LibraryBillDetailsScreen} />
      <Stack.Screen name="CreateBill" component={CreateBillScreen} />
      <Stack.Screen name="Inquiries" component={LibraryInquiriesScreen} />
      <Stack.Screen name="Notifications" component={LibraryNotificationsScreen} />
      <Stack.Screen name="Profile" component={LibraryProfileScreen} />
    </Stack.Navigator>
  );
};
