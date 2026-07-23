import fs from 'fs';
import { initializeApp as initializeAppClient } from 'firebase/app';
import { getAuth as getAuthClient, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore as getFirestoreClient, collection, addDoc, doc, updateDoc, writeBatch, serverTimestamp, getDocs, query, where, getDoc } from 'firebase/firestore';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));

// Init Client
const clientApp = initializeAppClient(firebaseConfig);
const clientAuth = getAuthClient(clientApp);
const clientDb = getFirestoreClient(clientApp, firebaseConfig.firestoreDatabaseId);

async function run() {
    try {
        console.log("Signing in as Admin...");
        const adminCred = await signInWithEmailAndPassword(clientAuth, 'ankit111pandey@gmail.com', 'lib87654!');
        const adminUid = adminCred.user.uid;
        
        console.log("Fetching libraries to get a libraryId...");
        const libs = await getDocs(query(collection(clientDb, 'libraries')));
        if(libs.empty) {
            console.log("No libraries found.");
            return;
        }
        const libraryId = libs.docs[0].id;
        console.log("Using library:", libraryId);
        
        const testEmail = `test_student_${Date.now()}@test.com`;
        const testPassword = 'password123';
        console.log("Creating test student user...", testEmail);
        
        const newStudentCred = await createUserWithEmailAndPassword(clientAuth, testEmail, testPassword);
        const uid = newStudentCred.user.uid;
        
        await signOut(clientAuth);
        
        await signInWithEmailAndPassword(clientAuth, 'ankit111pandey@gmail.com', 'lib87654!');
        
        await updateDoc(doc(clientDb, 'users', uid), {
            role: 'student'
        }).catch(e => console.log("User doc might not exist yet, ignoring", e.message));
        
        console.log("Creating student record...");
        await addDoc(collection(clientDb, 'students'), {
            uid: uid,
            id: uid,
            name: 'Test Student',
            libraryId: libraryId,
            paymentStatus: 'pending',
            role: 'student'
        });
        
        const billRef = await addDoc(collection(clientDb, 'bills'), {
            studentUid: uid,
            libraryId: libraryId,
            amount: 500,
            status: 'pending',
            billingMonth: 'March 2025'
        });
        const billId = billRef.id;
        
        console.log("Signing out admin...");
        await signOut(clientAuth);
        
        console.log("Signing in as Student...");
        await signInWithEmailAndPassword(clientAuth, testEmail, testPassword);
        
        console.log("Student fetching their bills...");
        const billsSnap = await getDocs(query(collection(clientDb, 'bills'), where('studentUid', '==', uid)));
        console.log("Found bills:", billsSnap.size);
        
        console.log("Student submitting manual payment...");
        
        const finalPaymentRef = doc(collection(clientDb, 'student_payments'));
        const batch = writeBatch(clientDb);
        
        batch.update(doc(clientDb, 'bills', billId), {
            status: 'verifying',
            transactionId: 'TXN123',
            screenshotUrl: null,
            updatedAt: serverTimestamp()
        });
        
        batch.set(finalPaymentRef, {
            studentUid: uid,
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
        
        const studentDocs = await getDocs(query(collection(clientDb, 'students'), where('uid', '==', uid)));
        if (!studentDocs.empty) {
            batch.update(doc(clientDb, 'students', studentDocs.docs[0].id), {
                paymentStatus: 'verifying'
            });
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
