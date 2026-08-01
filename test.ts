import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'fs';
const config = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8'));
const app = admin.initializeApp({projectId: config.projectId});
const db = getFirestore(app, config.firestoreDatabaseId); // will this compile?
console.log(db);
