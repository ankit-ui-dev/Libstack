const fs = require('fs');
let code = fs.readFileSync('src/components/LibraryAdminDashboard.tsx', 'utf8');

const newLogic = `
    try {
      let targetUid = '';
      let isNewUser = false;
      const tempPassword = \`lib\${newStudent.phone.substring(0, 5)}!\`;

      // 1. Check if user exists by email
      const userQ = query(collection(db, 'users'), where('email', '==', newStudent.email.trim().toLowerCase()));
      const userSnap = await getDocs(userQ);

      if (!userSnap.empty) {
        // User exists, add membership
        const existingDoc = userSnap.docs[0];
        targetUid = existingDoc.id;
        const existingData = existingDoc.data() as UserProfile;
        
        const newMemberships = existingData.memberships || {};
        if (newMemberships[library.id]) {
          toast.error('This user is already a member of this library.');
          setIsSubmitting(false);
          return;
        }

        newMemberships[library.id] = {
          role: 'student',
          status: 'active',
          libraryName: library.name
        };

        await updateDoc(doc(db, 'users', targetUid), { memberships: newMemberships });
        toast.success('Existing user successfully linked to this library!');
      } else {
        // Create new Auth User
        const authRes = await createUserWithEmailAndPassword(secondaryAuth, newStudent.email.trim().toLowerCase(), tempPassword);
        targetUid = authRes.user.uid;
        isNewUser = true;
        await signOut(secondaryAuth);

        // Add to 'users' collection
        const userProfile: UserProfile = {
          uid: targetUid,
          email: newStudent.email.trim().toLowerCase(),
          name: newStudent.name,
          role: 'student',
          approvalStatus: 'approved',
          libraryId: library.id,
          memberships: {
            [library.id]: {
              role: 'student',
              status: 'active',
              libraryName: library.name
            }
          }
        };
        await setDoc(doc(db, 'users', targetUid), userProfile);
      }

      // 4. Add to 'students' tracking collection (using targetUid)
`;

code = code.replace(
  /try \{\s*\/\/\ 1\. Generate temp password[\s\S]*?\/\/\ 4\. Add to 'students' tracking collection \(using the same UID as document ID for consistency\)/,
  newLogic.trim()
);

// We need to also replace 'newStudentUid' with 'targetUid' in the rest of the function!
// The rest of the function goes from "// 4. Add to 'students'..." to "setIsAddingStudent(false);"
// Let's just do a regex replace on newStudentUid -> targetUid for that block, or manually write a patch.
