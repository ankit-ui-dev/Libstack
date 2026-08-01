const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');
content = content.replace(/const newUser: UserProfile = {\s*uid: firebaseUser.uid,/g, 'uid: firebaseUser.uid,');
fs.writeFileSync('src/App.tsx', content);
