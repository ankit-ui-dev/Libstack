const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');
content = content.replace("            if (firebaseUser.email === 'ankit111pandey@gmail.com') {\n              uid: firebaseUser.uid,", "            if (firebaseUser.email === 'ankit111pandey@gmail.com') {\n              const newUser: UserProfile = {\n                uid: firebaseUser.uid,");
fs.writeFileSync('src/App.tsx', content);
