import fs from 'fs';
import { initializeApp as initializeAppClient } from 'firebase/app';
import { getAuth as getAuthClient, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore as getFirestoreClient, collection, addDoc, doc, updateDoc, writeBatch, serverTimestamp, getDocs, query, where } from 'firebase/firestore';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));

// Init Client
const clientApp = initializeAppClient(firebaseConfig);
const clientAuth = getAuthClient(clientApp);
const clientDb = getFirestoreClient(clientApp, firebaseConfig.firestoreDatabaseId);

async function run() {
    try {
        console.log("Signing in as Admin...");
        const adminCred = await signInWithEmailAndPassword(clientAuth, 'ankit111pandey@gmail.com', 'lib87654!');
    } catch (e) {
        // Can't login as admin
    }
}
run();
