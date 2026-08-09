const fs = require('fs');

const rules = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAuthenticated() {
      return request.auth != null;
    }
    
    function getUserRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }
    
    function getUserLibrary() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.libraryId;
    }
    
    function isSuperAdmin() {
      return isAuthenticated() && getUserRole() == 'super-admin';
    }
    
    function isLibraryStaff(libraryId) {
      return isAuthenticated() && (
        getUserRole() in ['library-admin', 'library-staff'] && getUserLibrary() == libraryId
      );
    }
    
    function isOwner(userId) {
      return isAuthenticated() && request.auth.uid == userId;
    }
    
    function paymentFieldsUnmodified() {
      let sensitiveFields = ['paymentId', 'razorpayOrderId', 'razorpayPaymentId', 'paymentMethod', 'paymentStatus', 'status', 'paidAt', 'refundedAt', 'transactionReference'];
      return !request.resource.data.diff(resource.data).affectedKeys().hasAny(sensitiveFields);
    }

    match /users/{userId} {
      allow read: if isOwner(userId) || isSuperAdmin() || isLibraryStaff(resource.data.libraryId);
      allow write: if isSuperAdmin() || (isOwner(userId) && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['role', 'accountStatus', 'libraryId']));
      allow create: if isOwner(userId);
    }

    match /libraries/{libraryId} {
      allow read: if true;
      allow write: if isSuperAdmin() || (isAuthenticated() && resource.data.ownerUid == request.auth.uid);
      allow create: if isAuthenticated();
    }

    match /library_secrets/{libraryId} {
      allow read: if isSuperAdmin() || isLibraryStaff(libraryId);
      allow write: if isSuperAdmin() || isLibraryStaff(libraryId);
    }

    match /students/{studentId} {
      allow read: if isAuthenticated() && (
        isOwner(studentId) || 
        (resource.data.studentUid != null && isOwner(resource.data.studentUid)) ||
        isSuperAdmin() || 
        isLibraryStaff(resource.data.libraryId)
      );
      allow write: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId);
    }

    match /bills/{billId} {
      allow read: if isAuthenticated() && (
        isSuperAdmin() || 
        isLibraryStaff(resource.data.libraryId) || 
        (resource.data.studentId != null && isOwner(get(/databases/$(database)/documents/students/$(resource.data.studentId)).data.studentUid))
      );
      allow write: if isSuperAdmin() || (isLibraryStaff(request.resource.data.libraryId) && paymentFieldsUnmodified());
      allow create: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId);
    }
    
    match /student_payments/{paymentId} {
      allow read: if isAuthenticated() && (isSuperAdmin() || isLibraryStaff(resource.data.libraryId));
      allow write: if isSuperAdmin() || (isLibraryStaff(request.resource.data.libraryId) && paymentFieldsUnmodified());
      allow create: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId);
    }

    match /invoices/{invoiceId} {
      allow read: if isAuthenticated() && (
        isSuperAdmin() || 
        isLibraryStaff(resource.data.libraryId)
      );
      allow write: if isSuperAdmin() || (isLibraryStaff(request.resource.data.libraryId) && paymentFieldsUnmodified());
      allow create: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId);
    }

    match /expenses/{expenseId} {
      allow read: if isAuthenticated() && (isSuperAdmin() || isLibraryStaff(resource.data.libraryId));
      allow write: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId);
      allow create: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId);
    }

    match /inquiries/{inquiryId} {
      allow read: if isAuthenticated() && (isSuperAdmin() || isLibraryStaff(resource.data.libraryId));
      allow write: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId);
      allow create: if true;
    }

    match /attendance_logs/{logId} {
      allow read: if isAuthenticated() && (isSuperAdmin() || isLibraryStaff(resource.data.libraryId));
      allow write: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId);
      allow create: if isSuperAdmin() || isLibraryStaff(request.resource.data.libraryId) || isAuthenticated();
    }

    match /platform_config/{docId} {
      allow read, write: if isSuperAdmin();
    }
    
    match /public_settings/{docId} {
      allow read: if true;
      allow write: if isSuperAdmin();
    }
    
    match /notifications/{notificationId} {
      allow read, write: if isAuthenticated() && resource.data.user_uid == request.auth.uid;
      allow create: if isAuthenticated() && request.resource.data.user_uid == request.auth.uid;
    }
    
    match /subscription_plans/{planId} {
      allow read: if true;
      allow write: if isSuperAdmin();
    }

    match /billing_durations/{durationId} {
      allow read: if true;
      allow write: if isSuperAdmin();
    }
    
    match /admin_requests/{requestId} {
      allow read, write: if isSuperAdmin();
      allow create: if isAuthenticated();
    }

    match /{document=**} {
      allow read, write: if isSuperAdmin();
    }
  }
}
`;
fs.writeFileSync('firestore.rules', rules);
