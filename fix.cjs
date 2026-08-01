const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');
const searchString = "const foundUser: UserProfile = {\n                    const newUser: UserProfile = {                uid: firebaseUser.uid,";
const replaceString = "const foundUser: UserProfile = {\n                      uid: firebaseUser.uid,";
content = content.replace(searchString, replaceString);
fs.writeFileSync('src/App.tsx', content);
