const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

const newLibraryAdmin = `
    function isLibraryAdmin(libraryId) {
      if (!isAuthenticated()) return false;
      if (isSuperAdmin()) return true;
      let userDoc = get(/databases/$(database)/documents/users/$(request.auth.uid));
      if (userDoc == null) return false;
      let userData = userDoc.data;
      
      let isOwner = exists(/databases/$(database)/documents/libraries/$(libraryId)) && get(/databases/$(database)/documents/libraries/$(libraryId)).data.ownerUid == request.auth.uid;
      let isLegacyAdmin = userData.role == 'library-admin' && userData.get('libraryId', '') == libraryId;
      let isMembershipAdmin = 'memberships' in userData && libraryId in userData.memberships && userData.memberships[libraryId].role == 'library-admin';
      
      let hasAccess = isOwner || isLegacyAdmin || isMembershipAdmin;
      let isActive = userData.get('approvalStatus', 'approved') == 'approved' && userData.get('accountStatus', 'active') == 'active';
      return hasAccess && isActive;
    }
`;

const newLibraryStaff = `
    function isLibraryStaff(libraryId) {
      if (!isAuthenticated()) return false;
      if (isSuperAdmin()) return true;
      let userDoc = get(/databases/$(database)/documents/users/$(request.auth.uid));
      if (userDoc == null) return false;
      let userData = userDoc.data;

      let isOwner = exists(/databases/$(database)/documents/libraries/$(libraryId)) && get(/databases/$(database)/documents/libraries/$(libraryId)).data.ownerUid == request.auth.uid;
      let isLegacyStaff = (userData.role == 'library-admin' || userData.role == 'library-staff') && userData.get('libraryId', '') == libraryId;
      let isMembershipStaff = 'memberships' in userData && libraryId in userData.memberships && (userData.memberships[libraryId].role == 'library-admin' || userData.memberships[libraryId].role == 'library-staff');
      
      let hasAccess = isOwner || isLegacyStaff || isMembershipStaff;
      let isActive = userData.get('approvalStatus', 'approved') == 'approved' && userData.get('accountStatus', 'active') == 'active';
      return hasAccess && isActive;
    }
`;

rules = rules.replace(/function isLibraryAdmin\(libraryId\) \{[\s\S]*?\}\n/, newLibraryAdmin.trim() + '\n');
rules = rules.replace(/function isLibraryStaff\(libraryId\) \{[\s\S]*?\}\n/, newLibraryStaff.trim() + '\n');

fs.writeFileSync('firestore.rules', rules);
