export type AuthStackParamList = {
  Login: undefined;
  ForgotPassword: undefined;
};

export type StudentTabParamList = {
  StudentHomeTab: undefined;
  StudentAttendanceTab: undefined;
  StudentFeesTab: undefined;
  StudentNotificationsTab: undefined;
  StudentProfileTab: undefined;
};

export type StudentStackParamList = {
  StudentTabs: undefined;
  StudentHome: undefined;
  StudentAttendance: undefined;
  StudentFees: undefined;
  StudentNotifications: undefined;
  StudentProfile: undefined;
  BillDetails: { billId: string };
  Payment: { billId: string; amount: number; billNumber?: string };
  PaymentHistory: undefined;
  NotificationDetails: { notificationId: string };
  SeatDetails: undefined;
};

export type LibraryTabParamList = {
  TabHome: undefined;
  TabStudents: undefined;
  TabSeats: undefined;
  TabAttendance: undefined;
  TabFees: undefined;
  TabMore: undefined;
  LibraryHomeTab: undefined;
  LibraryStudentsTab: undefined;
  LibrarySeatsTab: undefined;
  LibraryAttendanceTab: undefined;
  LibraryFeesTab: undefined;
  LibraryMoreTab: undefined;
};

export type LibraryStackParamList = {
  LibraryTabs: undefined;
  LibraryHome: undefined;
  LibraryStudents: undefined;
  LibraryStudentDetails: { studentId: string };
  AddStudent: undefined;
  EditStudent: { studentId: string };
  LibrarySeats: undefined;
  LibraryAttendance: undefined;
  LibraryFees: undefined;
  LibraryBillDetails: { billId: string };
  CreateBill: { studentUid?: string; studentName?: string };
  Inquiries: undefined;
  Notifications: undefined;
  Profile: undefined;
  LibraryInquiries: undefined;
  LibraryNotifications: undefined;
  LibrarySettings: undefined;
  LibraryProfile: undefined;
  LibraryMore: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  StudentApp: undefined;
  LibraryApp: undefined;
  SuperAdminNotice: undefined;
};
