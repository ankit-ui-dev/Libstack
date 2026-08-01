const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');
content = content.replace("const foundUser: UserProfile = {\n                    const newUser: UserProfile = {                uid: firebaseUser.uid,", "const foundUser: UserProfile = {\n                      uid: firebaseUser.uid,");
fs.writeFileSync('src/App.tsx', content);
