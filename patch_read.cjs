const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
  /allow read: if isAuthenticated\(\) && \([\s\S]*?isLibraryStaff\(resource\.data\.libraryId\)\)\n\s*\);/,
  'allow read: if isAuthenticated();'
);

fs.writeFileSync('firestore.rules', rules);
