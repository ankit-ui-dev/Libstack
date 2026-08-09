import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";

const serviceAccount = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf8"));
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

async function findDoc(id) {
  const collections = ["users", "students", "inquiries", "bills", "invoices", "attendance_logs"];
  for (const c of collections) {
    const doc = await db.collection(c).doc(id).get();
    if (doc.exists) {
      console.log(`Found ${id} in ${c}`);
      return;
    }
  }
  console.log(`Not found: ${id}`);
}

findDoc("fmsRM1GcAAY194PPiktq");
findDoc("r5DiCffPuxIJJzWCIUn8");
