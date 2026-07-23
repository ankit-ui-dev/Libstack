import fs from 'fs';
import { initializeApp as initializeAppClient } from 'firebase/app';
import { getAuth as getAuthClient, signInWithEmailAndPassword } from 'firebase/auth';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));

// Init Client
const clientApp = initializeAppClient(firebaseConfig);
const clientAuth = getAuthClient(clientApp);

async function run() {
    try {
        console.log("Trying to login as admin...");
        await signInWithEmailAndPassword(clientAuth, 'ankit111pandey@gmail.com', 'lib87654!');
        console.log("Success!");
    } catch(e) {
        console.log("Error:", e.message);
    }
    process.exit(0);
}
run();
