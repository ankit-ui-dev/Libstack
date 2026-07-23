import fs from 'fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { initializeApp as initializeAppClient } from 'firebase/app';
import { getAuth as getAuthClient, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore as getFirestoreClient, collection, addDoc, doc, updateDoc, writeBatch, serverTimestamp, getDocs, query, where, getDoc } from 'firebase/firestore';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));

const clientApp = initializeAppClient(firebaseConfig);
const clientAuth = getAuthClient(clientApp);
const clientDb = getFirestoreClient(clientApp, firebaseConfig.firestoreDatabaseId);

async function run() {
    try {
        const testEmail = 'ankit111pandey@gmail.com'; // using a known super admin is easier, wait...
        
        // I have a test user from credentials
        const creds = JSON.parse(fs.readFileSync('test-credentials.json', 'utf8'));
        
        console.log("Signing in as Student...");
        await signInWithEmailAndPassword(clientAuth, creds.email, creds.password);
        console.log("Signed in.");
        
        const studentUid = creds.uid;
        const libraryId = creds.libraryId;
        const billId = creds.billId;
        
        console.log("Student submitting manual payment...");
        
        // Need to find existing payment?
        const qP = query(collection(clientDb, 'student_payments'), where('billId', '==', billId), where('studentUid', '==', studentUid));
        const pSnap = await getDocs(qP);
        let paymentDocId = null;
        if (!pSnap.empty) {
            paymentDocId = pSnap.docs[0].id;
        }
        
        const finalPaymentRef = paymentDocId ? doc(clientDb, 'student_payments', paymentDocId) : doc(collection(clientDb, 'student_payments'));
        const batch = writeBatch(clientDb);
        
        batch.update(doc(clientDb, 'bills', billId), {
            status: 'verifying',
            transactionId: 'TXN123',
            screenshotUrl: null,
            updatedAt: serverTimestamp()
        });
        
        batch.set(finalPaymentRef, {
            studentUid: studentUid,
            studentName: 'Test Student',
            libraryId: libraryId,
            amount: 500,
            method: 'manual',
            status: 'verifying',
            billId: billId,
            transactionId: 'TXN123',
            screenshotUrl: null,
            createdAt: serverTimestamp()
        });
        
        const studentDocs = await getDocs(query(collection(clientDb, 'students'), where('uid', '==', studentUid)));
        if (!studentDocs.empty) {
            batch.update(doc(clientDb, 'students', studentDocs.docs[0].id), {
                paymentStatus: 'verifying'
            });
        } else {
            console.log("No student doc found!");
        }
        
        console.log("Committing batch...");
        await batch.commit();
        console.log("Batch committed successfully!");
        
        process.exit(0);
    } catch (e) {
        console.error("Test failed:", e);
        process.exit(1);
    }
}
run();
