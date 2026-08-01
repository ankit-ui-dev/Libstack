const fs = require('fs');
let code = fs.readFileSync('src/components/LibraryAdminDashboard.tsx', 'utf8');

const oldCode = `    setIsSubmitting(true);
    try {
      const libNamePart = (library?.name || 'lib').replace(/\\s+/g, '').toLowerCase().substring(0, 4);
      const tempPassword = \`\${libNamePart}1234\`;
      console.log('DEBUG: Temp Password is:', tempPassword);
      const authRes = await createUserWithEmailAndPassword(secondaryAuth, newStaff.email, tempPassword);
      const newStaffUid = authRes.user.uid;
      await signOut(secondaryAuth);
      const userProfile: UserProfile = {
        uid: newStaffUid,
        email: newStaff.email,
        name: newStaff.name,
        role: newStaff.role,
        approvalStatus: 'approved',
        accountStatus: 'active',
        libraryId: library.id
      };
      await setDoc(doc(db, 'users', newStaffUid), userProfile);
      // Send password reset email
      await sendPasswordResetEmail(auth, newStaff.email);
      await logAction('ADD_STAFF', { staffUid: newStaffUid, name: newStaff.name });
      
      // Create library invitation doc
      const invRef = await addDoc(collection(db, 'library_invitations'), {
        libraryId: library.id,
        libraryName: library.name,
        email: newStaff.email.trim().toLowerCase(),
        invitedByUid: user.uid,
        invitedByName: user.name || 'Library Admin',
        role: newStaff.role,
        status: 'pending',
        createdAt: serverTimestamp()
      });

      await addDoc(collection(db, 'notifications'), {
        user_uid: newStaffUid,
        title: 'Library Invitation',
        message: \`You have been invited to join \${library.name} as \${newStaff.role}. Please accept your invitation.\`,
        type: 'library_invitation',
        libraryId: library.id,
        libraryName: library.name,
        invitationId: invRef.id,
        read: false,
        created_at: serverTimestamp()
      });
      
      setIsAddingStaff(false);
      setNewStaff({ name: '', email: '', role: 'library-staff' });
      toast.success('Staff added successfully!', {
        description: \`Temporary password: \${tempPassword}. A password reset link has been sent to \${newStaff.email}.\`,
        duration: 20000,
      });
    } catch (error: any) {`;

const newCode = `    setIsSubmitting(true);
    try {
      let targetUid = '';
      let isNewStaff = false;
      const libNamePart = (library?.name || 'lib').replace(/\\s+/g, '').toLowerCase().substring(0, 4);
      const tempPassword = \`\${libNamePart}1234\`;
      
      const userQ = query(collection(db, 'users'), where('email', '==', newStaff.email.trim().toLowerCase()));
      const userSnap = await getDocs(userQ);

      if (!userSnap.empty) {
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
          role: newStaff.role,
          status: 'active',
          libraryName: library.name
        };

        await updateDoc(doc(db, 'users', targetUid), { memberships: newMemberships });
        toast.success('Existing user added as staff to this library!');
      } else {
        isNewStaff = true;
        const authRes = await createUserWithEmailAndPassword(secondaryAuth, newStaff.email.trim().toLowerCase(), tempPassword);
        targetUid = authRes.user.uid;
        await signOut(secondaryAuth);
        
        const userProfile: UserProfile = {
          uid: targetUid,
          email: newStaff.email.trim().toLowerCase(),
          name: newStaff.name,
          role: newStaff.role,
          approvalStatus: 'approved',
          accountStatus: 'active',
          libraryId: library.id,
          memberships: {
            [library.id]: {
              role: newStaff.role,
              status: 'active',
              libraryName: library.name
            }
          }
        };
        await setDoc(doc(db, 'users', targetUid), userProfile);
        // Send password reset email
        await sendPasswordResetEmail(auth, newStaff.email.trim().toLowerCase());
      }

      await logAction('ADD_STAFF', { staffUid: targetUid, name: newStaff.name });
      
      // Create library invitation doc
      const invRef = await addDoc(collection(db, 'library_invitations'), {
        libraryId: library.id,
        libraryName: library.name,
        email: newStaff.email.trim().toLowerCase(),
        invitedByUid: user.uid,
        invitedByName: user.name || 'Library Admin',
        role: newStaff.role,
        status: 'pending',
        createdAt: serverTimestamp()
      });

      await addDoc(collection(db, 'notifications'), {
        user_uid: targetUid,
        title: 'Library Invitation',
        message: \`You have been invited to join \${library.name} as \${newStaff.role}. Please accept your invitation.\`,
        type: 'library_invitation',
        libraryId: library.id,
        libraryName: library.name,
        invitationId: invRef.id,
        read: false,
        created_at: serverTimestamp()
      });
      
      setIsAddingStaff(false);
      setNewStaff({ name: '', email: '', role: 'library-staff' });
      
      if (isNewStaff) {
        toast.success('Staff added successfully!', {
          description: \`Temporary password: \${tempPassword}. A password reset link has been sent to \${newStaff.email}.\`,
          duration: 20000,
        });
      }
    } catch (error: any) {`;

code = code.replace(oldCode, newCode);
fs.writeFileSync('src/components/LibraryAdminDashboard.tsx', code);
