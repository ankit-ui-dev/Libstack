const fs = require('fs');
let code = fs.readFileSync('src/components/LibraryAdminDashboard.tsx', 'utf8');

code = code.replace(
  "onSnapshot(doc(db, 'platform_config', 'payment'), (docSnap) => {",
  "onSnapshot(doc(db, 'public_settings', 'payment'), (docSnap) => {"
);

code = code.replace(
  "getDoc(doc(db, 'platform_config', 'main')).then(mSnap => {",
  "getDoc(doc(db, 'public_settings', 'main')).then(mSnap => {"
);

fs.writeFileSync('src/components/LibraryAdminDashboard.tsx', code);
