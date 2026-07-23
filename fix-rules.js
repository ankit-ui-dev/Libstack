import fs from 'fs';
let rules = fs.readFileSync('firestore.rules', 'utf8');

// For bills
rules = rules.replace(
  `request.auth.uid == resource.data.studentUid &&
          resource.data.status != 'paid' &&
          request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status', 'transactionId', 'screenshotUrl', 'updatedAt', 'paidAt', 'paymentId', 'paymentMethod', 'method'])`,
  `request.auth.uid == resource.data.studentUid &&
          resource.data.status != 'paid'`
);

// For student_payments
rules = rules.replace(
  `request.auth.uid == resource.data.studentUid &&
          resource.data.status != 'paid' &&
          request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status', 'transactionId', 'screenshotUrl', 'updatedAt', 'paidAt', 'razorpayPaymentId', 'method'])`,
  `request.auth.uid == resource.data.studentUid &&
          resource.data.status != 'paid'`
);

fs.writeFileSync('firestore.rules', rules);
