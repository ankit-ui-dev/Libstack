const fs = require('fs');
let code = fs.readFileSync('src/components/SuperAdminDashboard.tsx', 'utf8');

code = code.replace(
  "await setDoc(doc(db, 'platform_config', 'main'), data, { merge: true });",
  "await setDoc(doc(db, 'platform_config', 'main'), data, { merge: true });\n      const publicData = { upiId, name, razorpayKeyId: razorpayKeyId || '' };\n      await setDoc(doc(db, 'public_settings', 'payment'), publicData, { merge: true });\n      await setDoc(doc(db, 'public_settings', 'main'), publicData, { merge: true });"
);

code = code.replace(
  "const unsubConfig = onSnapshot(doc(db, 'platform_config', 'main'), (docSnap) => {",
  "const unsubConfig = onSnapshot(doc(db, 'platform_config', 'main'), (docSnap) => {"
); // we actually don't need to change SuperAdminDashboard reading platform_config because Super Admin has access to platform_config.

fs.writeFileSync('src/components/SuperAdminDashboard.tsx', code);
