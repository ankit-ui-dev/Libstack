import fs from 'fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

const serviceAccount = JSON.parse(fs.readFileSync('./service-account.json', 'utf8'));
const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));

initializeApp({
  credential: cert(serviceAccount),
  projectId: firebaseConfig.projectId
});

const db = getFirestore(firebaseConfig.firestoreDatabaseId);

async function run() {
    const users = await db.collection('users').where('role', '==', 'student').limit(1).get();
    if (!users.empty) {
        const user = users.docs[0].data();
        console.log("Student User:", user);
    }
}
run();
