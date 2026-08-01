const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
  /allow update: if isAuthenticated\(\) && \(\s*request\.auth\.uid == userId \|\|\s*isSuperAdmin\(\) \|\|\s*isLibraryAdmin\(resource\.data\.libraryId\)\s*\);/,
  `allow update: if isAuthenticated() && (
        request.auth.uid == userId || 
        isSuperAdmin() || 
        isLibraryAdmin(resource.data.libraryId) ||
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'library-admin' ||
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'library-staff'
      );`
);

fs.writeFileSync('firestore.rules', rules);
