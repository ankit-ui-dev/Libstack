const fs = require('fs');
let code = fs.readFileSync('src/components/LibraryAdminDashboard.tsx', 'utf8');

const oldSave = `                    const { id, ...data } = library;
                    await updateDoc(doc(db, 'libraries', id), data);`;

const newSave = `                    const { id, ...data } = library;
                    const secretData: any = {};
                    let hasSecrets = false;
                    if (data.razorpayKeySecret !== undefined && data.razorpayKeySecret !== '') {
                      secretData.razorpayKeySecret = data.razorpayKeySecret;
                      hasSecrets = true;
                    }
                    if (data.razorpayWebhookSecret !== undefined && data.razorpayWebhookSecret !== '') {
                      secretData.razorpayWebhookSecret = data.razorpayWebhookSecret;
                      hasSecrets = true;
                    }
                    if (hasSecrets) {
                      await setDoc(doc(db, 'library_secrets', id), secretData, { merge: true });
                    }
                    delete data.razorpayKeySecret;
                    delete data.razorpayWebhookSecret;
                    
                    await updateDoc(doc(db, 'libraries', id), data);`;

code = code.replace(oldSave, newSave);
fs.writeFileSync('src/components/LibraryAdminDashboard.tsx', code);
