import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import fs from 'fs';

const config = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8'));

// Initialize Firebase Admin like server.ts
const app = admin.initializeApp();

const db = getFirestore(app, config.firestoreDatabaseId);
const auth = getAuth(app);

async function run() {
  try {
    console.log("Listing users in Firestore...");
    const usersSnap = await db.collection('users').get();
    console.log(`Found ${usersSnap.size} users in Firestore.`);
    usersSnap.forEach(doc => {
      console.log(`- User ID: ${doc.id}, Email: ${doc.data().email}, Role: ${doc.data().role}, Phone: ${doc.data().phone}, Name: ${doc.data().name}`);
    });
  } catch (error) {
    console.error("Error connecting or listing users:", error);
  }
}

run();
