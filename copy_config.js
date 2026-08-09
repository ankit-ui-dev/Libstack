import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";

const serviceAccount = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf8"));
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

async function run() {
  const pDoc = await db.collection("platform_config").doc("payment").get();
  if (pDoc.exists) {
    const data = pDoc.data();
    await db.collection("public_settings").doc("payment").set({
      upiId: data.upiId || "",
      name: data.name || "",
      razorpayKeyId: data.razorpayKeyId || ""
    }, { merge: true });
  }

  const mDoc = await db.collection("platform_config").doc("main").get();
  if (mDoc.exists) {
    const data = mDoc.data();
    await db.collection("public_settings").doc("main").set({
      upiId: data.upiId || "",
      name: data.name || "",
      razorpayKeyId: data.razorpayKeyId || ""
    }, { merge: true });
  }
  
  // also, for libraries, copy sensitive fields to backend and delete them from public?
  // the backend currently queries 'libraries' collection for keys.
  // wait, the prompt says: "If any sensitive field exists, move it to backend-only secure storage (Google Cloud Secret Manager or backend configuration)."
  // But wait! If I move it to a different collection, I have to update `getLibraryRazorpayKeys` in `server.ts`!
}

run();
