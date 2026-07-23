import fs from 'fs';
let code = fs.readFileSync('src/components/StudentDashboard.tsx', 'utf8');

code = code.replace(
  `      if (!pSnap.empty) {
        paymentDocId = pSnap.docs[0].id;
        finalPaymentRef = doc(db, 'student_payments', paymentDocId);`,
  `      const paymentDoc = pSnap.docs.find(d => d.data().studentUid === student.id);
      if (paymentDoc) {
        paymentDocId = paymentDoc.id;
        finalPaymentRef = doc(db, 'student_payments', paymentDocId);`
);

fs.writeFileSync('src/components/StudentDashboard.tsx', code);
