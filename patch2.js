import fs from 'fs';
let code = fs.readFileSync('src/components/StudentDashboard.tsx', 'utf8');

code = code.replace(
  `          const pSnap = await getDocs(qP);
          if (!pSnap.empty) {
            await updateDoc(doc(db, 'student_payments', pSnap.docs[0].id), {`,
  `          const pSnap = await getDocs(qP);
          const paymentDoc = pSnap.docs.find(d => d.data().studentUid === student.id);
          if (paymentDoc) {
            await updateDoc(doc(db, 'student_payments', paymentDoc.id), {`
);

fs.writeFileSync('src/components/StudentDashboard.tsx', code);
