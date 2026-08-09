const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
  "return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;",
  "return request.auth.token.role != null ? request.auth.token.role : get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;"
);

rules = rules.replace(
  "return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.libraryId;",
  "return request.auth.token.libraryId != null ? request.auth.token.libraryId : get(/databases/$(database)/documents/users/$(request.auth.uid)).data.libraryId;"
);

fs.writeFileSync('firestore.rules', rules);
