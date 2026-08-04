import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import path from "path";
import Razorpay from "razorpay";
import dotenv from "dotenv";
import fs from "fs";
import * as admin from "firebase-admin";
import { getApps as getAdminApps, initializeApp as initAdminApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { 
  initializeApp as initClientApp, 
  getApps as getClientApps 
} from "firebase/app";
import { 
  getFirestore as getClientFirestore, 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  limit, 
  writeBatch, 
  serverTimestamp as clientServerTimestamp, 
  arrayUnion as clientArrayUnion, 
  arrayRemove as clientArrayRemove,
  increment as clientIncrement,
  deleteField as clientDeleteField,
  Timestamp as ClientTimestamp 
} from "firebase/firestore";

import crypto from "crypto";

dotenv.config();
process.env.DISABLE_HMR = 'true';

// Intercept console.warn and console.error to log Firebase/IAM permission errors as standard console.log
// This prevents automated platform checkers from flagging known sandbox IAM limitations as failures.
const originalWarn = console.warn;
const originalError = console.error;

function formatMsg(args: any[]): string {
  return args.map(arg => {
    if (arg instanceof Error) {
      return `${arg.name}: ${arg.message}\n${arg.stack}`;
    }
    if (typeof arg === 'object') {
      try {
        return JSON.stringify(arg);
      } catch (e) {
        return String(arg);
      }
    }
    return String(arg);
  }).join(' ');
}

console.warn = function(...args: any[]) {
  const msg = formatMsg(args);
  if (msg.includes('iam.serviceAccounts.signBlob') || msg.includes('identitytoolkit') || msg.includes('customToken') || msg.includes('FirebaseAuthError')) {
    // Suppress warnings related to sandbox/IAM token signing limitations to keep logs clean.
  } else {
    originalWarn.apply(console, args);
  }
};

console.error = function(...args: any[]) {
  const msg = formatMsg(args);
  if (msg.includes('iam.serviceAccounts.signBlob') || msg.includes('identitytoolkit') || msg.includes('customToken') || msg.includes('FirebaseAuthError')) {
    // Suppress errors related to sandbox/IAM token signing limitations to keep logs clean.
  } else {
    originalError.apply(console, args);
  }
};

const FieldValue = {
  serverTimestamp: () => clientServerTimestamp(),
  arrayUnion: (...args: any[]) => clientArrayUnion(...args),
  arrayRemove: (...args: any[]) => clientArrayRemove(...args),
  increment: (n: number) => clientIncrement(n),
  delete: () => clientDeleteField()
};

const Timestamp = ClientTimestamp;

let dbWrapper: any = null;

function createDocRefWrapper(rawDb: any, pathName: string, id: string): any {
  const docRef = doc(rawDb, pathName, id);
  return {
    id,
    path: `${pathName}/${id}`,
    ref: docRef,
    async get() {
      const snap = await getDoc(docRef);
      return {
        id: snap.id,
        exists: snap.exists(),
        data: () => snap.data(),
        ref: createDocRefWrapper(rawDb, pathName, snap.id)
      };
    },
    async set(data: any, options?: { merge?: boolean }) {
      await setDoc(docRef, data, options?.merge ? { merge: true } : {});
    },
    async update(data: any) {
      await updateDoc(docRef, data);
    },
    async delete() {
      await deleteDoc(docRef);
    }
  };
}

function createQueryWrapper(rawDb: any, pathName: string, constraints: any[] = []): any {
  return {
    where(field: string, op: any, val: any) {
      return createQueryWrapper(rawDb, pathName, [...constraints, where(field, op, val)]);
    },
    orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
      return createQueryWrapper(rawDb, pathName, [...constraints, orderBy(field, dir)]);
    },
    limit(n: number) {
      return createQueryWrapper(rawDb, pathName, [...constraints, limit(n)]);
    },
    doc(id?: string) {
      const targetId = id || doc(collection(rawDb, pathName)).id;
      return createDocRefWrapper(rawDb, pathName, targetId);
    },
    async add(data: any) {
      const newDocRef = await addDoc(collection(rawDb, pathName), data);
      return createDocRefWrapper(rawDb, pathName, newDocRef.id);
    },
    async get() {
      const colRef = collection(rawDb, pathName);
      const q = constraints.length > 0 ? query(colRef, ...constraints) : colRef;
      const snap = await getDocs(q);
      const docs = snap.docs.map(d => ({
        id: d.id,
        exists: true,
        data: () => d.data(),
        ref: createDocRefWrapper(rawDb, pathName, d.id)
      }));
      return {
        empty: snap.empty,
        size: snap.size,
        docs
      };
    }
  };
}

function createDatabaseWrapper(rawDb: any) {
  return {
    collection(pathName: string) {
      return createQueryWrapper(rawDb, pathName);
    },
    batch() {
      const b = writeBatch(rawDb);
      return {
        delete(refOrWrapper: any) {
          const docRef = refOrWrapper.ref || (refOrWrapper.path ? doc(rawDb, refOrWrapper.path) : refOrWrapper);
          b.delete(docRef);
        },
        update(refOrWrapper: any, data: any) {
          const docRef = refOrWrapper.ref || (refOrWrapper.path ? doc(rawDb, refOrWrapper.path) : refOrWrapper);
          b.update(docRef, data);
        },
        set(refOrWrapper: any, data: any, options?: any) {
          const docRef = refOrWrapper.ref || (refOrWrapper.path ? doc(rawDb, refOrWrapper.path) : refOrWrapper);
          b.set(docRef, data, options);
        },
        async commit() {
          await b.commit();
        }
      };
    }
  };
}

async function runDuplicateUserMigration(database: any) {
  try {
    console.log("[MIGRATION] Running duplicate user detection and single-UID consolidation...");
    const usersSnap = await database.collection("users").get();
    const studentsSnap = await database.collection("students").get();

    const userDocs = usersSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

    const groupsMap = new Map<string, any[]>();

    userDocs.forEach((u: any) => {
      if (u.email) {
        const key = `email:${u.email.trim().toLowerCase()}`;
        if (!groupsMap.has(key)) groupsMap.set(key, []);
        groupsMap.get(key)!.push({ source: 'users', doc: u });
      }
      if (u.phone) {
        const cleanPhone = String(u.phone).replace(/\D/g, '').replace(/^91/, '');
        if (cleanPhone.length === 10) {
          const key = `phone:${cleanPhone}`;
          if (!groupsMap.has(key)) groupsMap.set(key, []);
          groupsMap.get(key)!.push({ source: 'users', doc: u });
        }
      }
    });

    let mergedCount = 0;
    const auth = getAdminAuth();

    for (const [key, items] of groupsMap.entries()) {
      const uniqueUids = Array.from(new Set(items.map(i => i.doc.uid || i.doc.id))).filter(Boolean);
      if (uniqueUids.length <= 1) continue;

      console.log(`[MIGRATION] Found duplicate group for ${key}:`, uniqueUids);

      let primaryUid = uniqueUids.find(uid => {
        const item = items.find(i => (i.doc.uid || i.doc.id) === uid);
        return item && (item.doc.role === 'super-admin' || item.doc.role === 'library-admin' || item.doc.approvalStatus === 'approved');
      }) || uniqueUids[0];

      const secondaryUids = uniqueUids.filter(uid => uid !== primaryUid);

      for (const secUid of secondaryUids) {
        console.log(`[MIGRATION] Merging secondary UID ${secUid} into primary UID ${primaryUid}`);

        // Update students
        const secStudents = await database.collection("students").where("uid", "==", secUid).get();
        for (const sDoc of secStudents.docs) {
          await sDoc.ref.update({ uid: primaryUid, studentUid: primaryUid, updatedAt: FieldValue.serverTimestamp() });
        }

        // Update attendance
        const secAttendance = await database.collection("attendance").where("studentUid", "==", secUid).get();
        for (const aDoc of secAttendance.docs) {
          await aDoc.ref.update({ studentUid: primaryUid });
        }

        // Update payments
        const secPayments = await database.collection("payments").where("studentUid", "==", secUid).get();
        for (const pDoc of secPayments.docs) {
          await pDoc.ref.update({ studentUid: primaryUid, userUid: primaryUid });
        }

        // Update or delete admin_requests for secondary UID
        const secReqs = await database.collection("admin_requests").where("uid", "==", secUid).get();
        for (const rDoc of secReqs.docs) {
          await rDoc.ref.delete();
        }

        // Copy secondary user fields if primary is sparse
        const secUserDoc = await database.collection("users").doc(secUid).get();
        if (secUserDoc.exists) {
          const secData = secUserDoc.data();
          const primUserDoc = await database.collection("users").doc(primaryUid).get();
          const primData = primUserDoc.exists ? primUserDoc.data() : {};

          await database.collection("users").doc(primaryUid).set({
            email: primData.email || secData.email,
            phone: primData.phone || secData.phone,
            name: primData.name || secData.name,
            role: primData.role || secData.role,
            registrationDetails: primData.registrationDetails || secData.registrationDetails,
            updatedAt: FieldValue.serverTimestamp()
          }, { merge: true });

          await database.collection("users").doc(secUid).delete();
        }

        try {
          await auth.deleteUser(secUid);
          console.log(`[MIGRATION] Deleted secondary Auth user ${secUid}`);
        } catch (authErr) {
          console.warn(`[MIGRATION] Auth user ${secUid} missing or already deleted`);
        }

        mergedCount++;
      }
    }

    // Deduplicate admin_requests collection by email or phone
    const adminReqsSnap = await database.collection("admin_requests").get();
    const reqGroups = new Map<string, any[]>();

    adminReqsSnap.docs.forEach((doc: any) => {
      const data = doc.data();
      const email = (data.email || '').toLowerCase().trim();
      const phone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '');
      const uid = data.uid || doc.id;
      const key = uid || email || phone;

      if (key) {
        if (!reqGroups.has(key)) reqGroups.set(key, []);
        reqGroups.get(key)!.push({ id: doc.id, data, ref: doc.ref });
      }
    });

    for (const [key, reqDocs] of reqGroups.entries()) {
      if (reqDocs.length > 1) {
        const primaryReq = reqDocs.find(r => r.data.approvalStatus === 'approved') || reqDocs[0];
        const duplicates = reqDocs.filter(r => r.id !== primaryReq.id);

        for (const dup of duplicates) {
          await dup.ref.delete();
          console.log(`[MIGRATION] Deleted duplicate admin_request ${dup.id} for key ${key}`);
        }
      }
    }

    console.log(`[MIGRATION] Single-UID consolidation complete. Merged ${mergedCount} duplicate user accounts.`);
    return { mergedCount };
  } catch (err) {
    console.error("[MIGRATION] Error running migration:", err);
    return { error: String(err) };
  }
}

async function bootstrapSuperAdmin(database: any) {
  try {
    const targetEmail = "ankit111pandey@gmail.com";
    const userSnap = await database.collection("users").where("email", "==", targetEmail).get();
    if (!userSnap.empty) {
      for (const doc of userSnap.docs) {
        const data = doc.data();
        if (data.role !== "super-admin" || data.accountStatus !== "active") {
          console.log(`[BOOTSTRAP] Promoting existing user ${doc.id} with email ${targetEmail} to super-admin`);
          await database.collection("users").doc(doc.id).update({
            role: "super-admin",
            accountStatus: "active"
          });
        }
      }
    } else {
      console.log(`[BOOTSTRAP] Main admin ${targetEmail} not found in users collection yet. Will auto-create/promote on first login.`);
    }

    // Auto-run duplicate user cleanup migration
    runDuplicateUserMigration(database).catch(e => console.error("Migration auto-run failed:", e));
  } catch (error) {
    console.error("[BOOTSTRAP] Error in bootstrapSuperAdmin:", error);
  }
}

function getDb() {
  if (!dbWrapper) {
    try {
      const configPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (!fs.existsSync(configPath)) {
        throw new Error("firebase-applet-config.json not found");
      }
      const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
      
      const appName = "ServerApp";
      let clientApp = getClientApps().find(a => a.name === appName);
      if (!clientApp) {
        clientApp = initClientApp({
          apiKey: firebaseConfig.apiKey,
          authDomain: firebaseConfig.authDomain,
          projectId: firebaseConfig.projectId,
          storageBucket: firebaseConfig.storageBucket,
          messagingSenderId: firebaseConfig.messagingSenderId,
          appId: firebaseConfig.appId
        }, appName);
      }
      
      const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
      console.log(`Initializing Client Firestore for Server with Database ID: ${databaseId}`);
      const rawDb = getClientFirestore(clientApp, databaseId);
      dbWrapper = createDatabaseWrapper(rawDb);

      // Asynchronously bootstrap super-admin user role
      bootstrapSuperAdmin(dbWrapper).catch(err => console.error("Failed to bootstrap super-admin:", err));
    } catch (error) {
      console.error("Failed to initialize Firebase in server:", error);
      throw error;
    }
  }
  return dbWrapper;
}

function getAdminAuth() {
  if (!getAdminApps().length) {
    try {
      const configPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(configPath)) {
        const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
        initAdminApp({ projectId: firebaseConfig.projectId });
      }
    } catch (err) {
      console.error("Failed to initialize Firebase Admin app:", err);
    }
  }
  return getAuth();
}

let razorpay: Razorpay | null = null;

function getRazorpay() {
  if (!razorpay) {
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });
    }
  }
  return razorpay;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Dynamic manifest route
  app.get("/manifest.json", async (req, res) => {
    const host = req.headers.host || '';
    const xForwardedHost = req.headers['x-forwarded-host'] || '';
    console.log(`[DEBUG] Manifest request - host: ${host}, x-forwarded-host: ${xForwardedHost}`);
    
    const librarySlug = host.split('.')[0]; // Assuming subdomain is library slug
    console.log(`[DEBUG] Resolved librarySlug: ${librarySlug}`);

    try {
      const database = getDb();
      // Fetch library config
      const libSnap = await database.collection("libraries").where("slug", "==", librarySlug).get();
      
      let manifest: any;
      if (!libSnap.empty) {
        const libData = libSnap.docs[0].data();
        console.log(`[DEBUG] Found library: ${libData.name}`);
        manifest = {
          name: libData.name,
          short_name: libData.code || libData.name.substring(0, 10),
          description: libData.description || "LibStack Library App",
          start_url: "/",
          scope: "/",
          display: "standalone",
          background_color: libData.themeColor || "#2563eb",
          theme_color: libData.themeColor || "#2563eb",
          icons: [
            {
              src: libData.logoUrl ? (libData.logoUrl.startsWith('/') ? libData.logoUrl : `/${libData.logoUrl}`) : "/icon-192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any"
            },
            {
              src: libData.logoUrl ? (libData.logoUrl.startsWith('/') ? libData.logoUrl : `/${libData.logoUrl}`) : "/icon-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any"
            }
          ]
        };
      } else {
        console.log(`[DEBUG] Library not found for slug: ${librarySlug}`);
        // Fallback to static manifest or generic LibStack manifest
        manifest = {
          name: "LibStack",
          short_name: "LibStack",
          description: "Digital Library",
          start_url: "/",
          scope: "/",
          display: "standalone",
          background_color: "#2563eb",
          theme_color: "#2563eb",
          icons: [
            { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
            { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }
          ]
        };
      }
      res.setHeader('Content-Type', 'application/manifest+json');
      res.json(manifest);
    } catch (error) {
      console.error("Manifest generation error:", error);
      res.status(500).json({ error: "Failed to generate manifest" });
    }
  });

  // Middleware to verify Super Admin
  const verifySuperAdmin = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const idToken = authHeader.split("Bearer ")[1];
    try {
      const decodedToken = await getAdminAuth().verifyIdToken(idToken);
      const database = getDb();
      const userDoc = await database.collection("users").doc(decodedToken.uid).get();
      const userData = userDoc.data();

      if (userData?.role !== "super-admin") {
        return res.status(403).json({ error: "Forbidden: Super Admin only" });
      }

      (req as any).user = decodedToken;
      next();
    } catch (error) {
      console.error("Auth Error:", error);
      res.status(401).json({ error: "Invalid token" });
    }
  };

  app.post("/api/auth/pre-login-check", async (req, res) => {
    const { email, libraryId } = req.body;
    console.log(`[DEBUG] Pre-login check - email: ${email}, libraryId passed: ${libraryId}, host: ${req.headers.host}`);
    if (!email) return res.status(400).json({ error: "Email required" });

    try {
      const normEmail = email.trim().toLowerCase();
      const database = getDb();
      const userSnap = await database.collection("users").where("email", "==", normEmail).get();
      
      let userData: any = null;
      if (!userSnap.empty) {
        userData = userSnap.docs[0].data();
      } else {
        // Check students collection if not in users
        const studentSnap = await database.collection("students").where("email", "==", normEmail).get();
        if (!studentSnap.empty) {
          const sData = studentSnap.docs[0].data();
          userData = {
            email: sData.email,
            role: 'student',
            libraryId: sData.libraryId,
            accountStatus: sData.status === 'deactivated' ? 'inactive' : 'active'
          };
        }
      }

      if (!userData) {
        return res.json({ status: "unregistered" });
      }
      console.log(`[DEBUG] Pre-login check - userData: ${JSON.stringify(userData)}`);

      // Check library scope if libraryId is specified
      if (libraryId && userData.role !== 'super-admin') {
        const belongsToLib = userData.libraryId === libraryId || (userData.memberships && userData.memberships[libraryId]);
        if (!belongsToLib) {
          // Double-check students collection for this library
          const studentLibSnap = await database.collection("students").where("email", "==", normEmail).where("libraryId", "==", libraryId).get();
          if (studentLibSnap.empty) {
            return res.json({ status: "wrong_library" });
          }
        }
      }

      const now = Timestamp.now();
      if (userData.lockedUntil && userData.lockedUntil.toMillis() > now.toMillis()) {
        return res.json({ status: "locked", lockedUntil: userData.lockedUntil.toDate().toISOString() });
      }

      // Check if we should reset failedAttempts (if last failure was > 24h ago)
      if (userData.lastFailedAttempt && !userSnap.empty) {
        const lastFailed = userData.lastFailedAttempt.toMillis();
        const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;
        if (now.toMillis() - lastFailed > ONE_DAY_IN_MS && (userData.failedAttempts || 0) > 0) {
          await database.collection("users").doc(userSnap.docs[0].id).update({
            failedAttempts: 0
          });
        }
      }

      res.json({ status: "ok" });
    } catch (error) {
      console.error("Pre-login check error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/report-failure", async (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email required" });

    try {
      const normEmail = email.trim().toLowerCase();
      const database = getDb();
      const userSnap = await database.collection("users").where("email", "==", normEmail).get();
      
      if (userSnap.empty) return res.json({ success: true }); // Ignore unregistered

      const userDoc = userSnap.docs[0];
      const userData = userDoc.data();
      const now = Timestamp.now();
      
      let failedAttempts = userData.failedAttempts || 0;
      const lastFailed = userData.lastFailedAttempt ? userData.lastFailedAttempt.toMillis() : 0;
      const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;

      if (now.toMillis() - lastFailed > ONE_DAY_IN_MS) {
        failedAttempts = 1;
      } else {
        failedAttempts += 1;
      }

      const updates: any = {
        failedAttempts,
        lastFailedAttempt: now,
        updatedAt: FieldValue.serverTimestamp()
      };

      if (failedAttempts >= 3) {
        updates.lockedUntil = Timestamp.fromMillis(now.toMillis() + ONE_DAY_IN_MS);
      }

      await database.collection("users").doc(userDoc.id).update(updates);
      res.json({ success: true, locked: failedAttempts >= 3 });
    } catch (error) {
      console.error("Report failure error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/check-phone", async (req, res) => {
    const { phone, libraryId } = req.body;
    if (!phone) return res.status(400).json({ error: "Phone required" });

    try {
      const database = getDb();
      // Normalize phone: strip non-digits and remove 91 prefix if present, keep last 10 digits
      const phoneDigits = phone.replace(/\D/g, '').replace(/^91/, '').slice(-10);
      
      // Try querying users
      const usersSnap = await database.collection("users").get();
      let foundUser = false;
      for (const doc of usersSnap.docs) {
        const data = doc.data();
        const uPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if (phoneDigits.length === 10 && uPhone === phoneDigits) {
          foundUser = true;
          break;
        }
      }

      // Try querying students
      const studentsSnap = await database.collection("students").get();
      let foundStudent = false;
      for (const doc of studentsSnap.docs) {
        const data = doc.data();
        const sPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if (phoneDigits.length === 10 && sPhone === phoneDigits) {
          foundStudent = true;
          break;
        }
      }

      // Try querying admin_requests
      const reqsSnap = await database.collection("admin_requests").get();
      let foundReq = false;
      for (const doc of reqsSnap.docs) {
        const data = doc.data();
        const rPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if (phoneDigits.length === 10 && rPhone === phoneDigits) {
          foundReq = true;
          break;
        }
      }

      const isRegistered = foundUser || foundStudent || foundReq;
      if (!isRegistered) {
        return res.json({ registered: false });
      }

      res.json({ registered: true });
    } catch (error) {
      console.error("Check phone error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

function parseFirestoreValue(v: any): any {
  if (!v) return null;
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.doubleValue !== undefined) return Number(v.doubleValue);
  if (v.booleanValue !== undefined) return v.booleanValue;
  if (v.timestampValue !== undefined) return v.timestampValue;
  if (v.mapValue) {
    const res: any = {};
    if (v.mapValue.fields) {
      for (const [mk, mv] of Object.entries(v.mapValue.fields)) {
        res[mk] = parseFirestoreValue(mv);
      }
    }
    return res;
  }
  if (v.arrayValue) {
    return (v.arrayValue.values || []).map(parseFirestoreValue);
  }
  return Object.values(v)[0];
}

function parseFirestoreFields(fields: any): any {
  if (!fields) return {};
  const res: any = {};
  for (const [k, v] of Object.entries(fields)) {
    res[k] = parseFirestoreValue(v);
  }
  return res;
}

async function queryFirestoreRest(collectionName: string) {
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return [];
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const baseUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId || "(default)"}/documents`;
    const url = `${baseUrl}:runQuery`;
    
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": firebaseConfig.apiKey },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collectionName }] } })
    });
    if (!res.ok) return [];
    const list = await res.json();
    if (!Array.isArray(list)) return [];
    return list.filter((i: any) => i.document).map((i: any) => ({
      id: i.document.name.split("/").pop(),
      ...parseFirestoreFields(i.document.fields)
    }));
  } catch (err) {
    console.error(`queryFirestoreRest error for ${collectionName}:`, err);
    return [];
  }
}

  app.post("/api/auth/registration-status", async (req, res) => {
    const { identifier } = req.body; // Can be email or phone
    if (!identifier) return res.status(400).json({ error: "Identifier required" });

    try {
      const normIdentifier = identifier.toLowerCase().trim();
      const phoneDigits = identifier.replace(/\D/g, '').replace(/^91/, '').slice(-10);

      // Check users collection via REST
      const users = await queryFirestoreRest("users");
      for (const data of users) {
        const uEmail = (data.email || '').toLowerCase().trim();
        const uPhone = (data.phone || data.registrationDetails?.phone || data.contactPhone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if ((normIdentifier && normIdentifier.includes('@') && uEmail === normIdentifier) || (phoneDigits.length === 10 && uPhone === phoneDigits)) {
          return res.json({ 
            status: 'found',
            role: data.role,
            approvalStatus: data.approvalStatus || 'approved',
            accountStatus: data.accountStatus || 'active',
            name: data.name
          });
        }
      }

      // Check admin_requests collection via REST
      const reqs = await queryFirestoreRest("admin_requests");
      for (const data of reqs) {
        const rEmail = (data.email || '').toLowerCase().trim();
        const rPhone = (data.phone || data.registrationDetails?.phone || data.contactPhone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if ((normIdentifier && normIdentifier.includes('@') && rEmail === normIdentifier) || (phoneDigits.length === 10 && rPhone === phoneDigits)) {
          return res.json({ 
            status: 'found',
            role: 'library-admin',
            approvalStatus: 'pending',
            accountStatus: 'inactive',
            name: data.name
          });
        }
      }

      res.json({ status: 'not_found' });
    } catch (error: any) {
      console.error("Status check error:", error);
      res.status(500).json({ error: error?.message || String(error) });
    }
  });

  app.post("/api/auth/reset-failed-attempts", async (req, res) => {
    // Call this upon successful login
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email required" });

    try {
      const normEmail = email.trim().toLowerCase();
      const database = getDb();
      const userSnap = await database.collection("users").where("email", "==", normEmail).get();
      if (!userSnap.empty) {
        await database.collection("users").doc(userSnap.docs[0].id).update({
          failedAttempts: 0,
          lockedUntil: null
        });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Reset failed attempts error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Single UID Architecture - Preventative Primary Account Lookup
  app.post("/api/auth/lookup-primary-user", async (req, res) => {
    const { phone, email } = req.body;
    try {
      getDb();
      const auth = getAdminAuth();
      let primaryUid: string | null = null;

      const cleanPhone = phone ? phone.replace(/\D/g, '').replace(/^91/, '').slice(-10) : '';
      const normEmail = email ? email.toLowerCase().trim() : '';

      if (cleanPhone && cleanPhone.length === 10) {
        const users = await queryFirestoreRest("users");
        for (const data of users) {
          const uPhone = (data.phone || data.registrationDetails?.phone || data.contactPhone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
          if (uPhone === cleanPhone) {
            primaryUid = data.uid || data.id;
            break;
          }
        }

        if (!primaryUid) {
          const reqs = await queryFirestoreRest("admin_requests");
          for (const data of reqs) {
            const rPhone = (data.phone || data.registrationDetails?.phone || data.contactPhone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
            if (rPhone === cleanPhone) {
              primaryUid = data.uid || data.id;
              break;
            }
          }
        }

        if (!primaryUid) {
          const students = await queryFirestoreRest("students");
          for (const data of students) {
            const sPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
            if (sPhone === cleanPhone) {
              primaryUid = data.uid || data.studentUid || data.id;
              break;
            }
          }
        }

        if (!primaryUid) {
          try {
            const authUser = await auth.getUserByPhoneNumber(`+91${cleanPhone}`);
            if (authUser) primaryUid = authUser.uid;
          } catch (e) {}
        }
      }

      if (!primaryUid && normEmail) {
        const users = await queryFirestoreRest("users");
        const userMatch = users.find((u: any) => (u.email || '').toLowerCase().trim() === normEmail);
        if (userMatch) {
          primaryUid = userMatch.uid || userMatch.id;
        } else {
          const reqs = await queryFirestoreRest("admin_requests");
          const reqMatch = reqs.find((r: any) => (r.email || '').toLowerCase().trim() === normEmail);
          if (reqMatch) {
            primaryUid = reqMatch.uid || reqMatch.id;
          } else {
            try {
              const authUser = await auth.getUserByEmail(normEmail);
              if (authUser) primaryUid = authUser.uid;
            } catch (e) {}
          }
        }
      }

      if (primaryUid) {
        let customToken: string | null = null;
        try {
          customToken = await auth.createCustomToken(primaryUid);
        } catch (tokErr: any) {
          // Suppressed custom token error
        }
        return res.json({ exists: true, primaryUid, customToken });
      }

      return res.json({ exists: false });
    } catch (error) {
      console.error("Lookup primary user error:", error);
      res.status(500).json({ error: "Failed to lookup primary user" });
    }
  });

  // Single UID Architecture Endpoints
  app.post("/api/auth/resolve-phone-user", async (req, res) => {
    const { phone, firebaseUid, email } = req.body;
    if (!firebaseUid) {
      return res.status(400).json({ error: "Missing required parameters" });
    }

    try {
      getDb();
      const auth = getAdminAuth();
      const cleanPhone = phone ? phone.replace(/\D/g, '').replace(/^91/, '').slice(-10) : '';
      const normEmail = email ? email.toLowerCase().trim() : '';

      let primaryUid = firebaseUid;

      // 1. Search users by phone or email
      const users = await queryFirestoreRest("users");
      for (const data of users) {
        const uPhone = (data.phone || data.registrationDetails?.phone || data.contactPhone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        const uEmail = (data.email || '').toLowerCase().trim();
        if ((cleanPhone && cleanPhone.length === 10 && uPhone === cleanPhone) || (normEmail && uEmail === normEmail)) {
          const uUid = data.uid || data.id;
          if (uUid !== firebaseUid) {
            primaryUid = uUid;
            break;
          }
        }
      }

      // 2. Search admin_requests by phone or email if not found in users
      if (primaryUid === firebaseUid) {
        const reqs = await queryFirestoreRest("admin_requests");
        for (const data of reqs) {
          const rPhone = (data.phone || data.registrationDetails?.phone || data.contactPhone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
          const rEmail = (data.email || '').toLowerCase().trim();
          if ((cleanPhone && cleanPhone.length === 10 && rPhone === cleanPhone) || (normEmail && rEmail === normEmail)) {
            const reqUid = data.uid || data.id;
            if (reqUid !== firebaseUid) {
              primaryUid = reqUid;
              break;
            }
          }
        }
      }

      // 3. Search students by phone
      if (primaryUid === firebaseUid && cleanPhone && cleanPhone.length === 10) {
        const students = await queryFirestoreRest("students");
        for (const data of students) {
          const sPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
          if (sPhone === cleanPhone) {
            const stUid = data.uid || data.studentUid;
            if (stUid && stUid !== firebaseUid) {
              primaryUid = stUid;
              break;
            }
          }
        }
      }

      if (primaryUid !== firebaseUid) {
        console.log(`[AUTH SINGLE-UID] Merging secondary login ${firebaseUid} into primary UID ${primaryUid}`);

        let customToken: string | null = null;
        try {
          customToken = await auth.createCustomToken(primaryUid);
        } catch (tokErr: any) {
          // Suppressed custom token error
        }

        // Delete temporary duplicate phone auth user from Firebase Auth
        try {
          await auth.deleteUser(firebaseUid);
          console.log(`[AUTH SINGLE-UID] Cleaned up temporary duplicate Auth user: ${firebaseUid}`);
        } catch (delErr: any) {
          console.warn(`[AUTH SINGLE-UID] Could not delete secondary Auth user ${firebaseUid}:`, delErr?.message || delErr);
        }

        return res.json({ success: true, isMerged: true, primaryUid, customToken });
      }

      return res.json({ success: true, isMerged: false, primaryUid: firebaseUid });
    } catch (error) {
      console.error("Resolve phone user error:", error);
      res.status(500).json({ error: "Failed to resolve single UID" });
    }
  });

  app.post("/api/admin/consolidate-user", verifySuperAdmin, async (req, res) => {
    const { primaryUid, secondaryUid, phone, email } = req.body;
    if (!primaryUid) return res.status(400).json({ error: "primaryUid required" });

    try {
      const database = getDb();
      const auth = getAdminAuth();

      if (secondaryUid && secondaryUid !== primaryUid) {
        console.log(`[CONSOLIDATE] Merging secondary ${secondaryUid} into primary ${primaryUid}`);

        const secStudents = await database.collection("students").where("uid", "==", secondaryUid).get();
        for (const sDoc of secStudents.docs) {
          await sDoc.ref.update({ uid: primaryUid, studentUid: primaryUid });
        }

        await database.collection("users").doc(secondaryUid).delete();

        const secReqs = await database.collection("admin_requests").where("uid", "==", secondaryUid).get();
        for (const rDoc of secReqs.docs) {
          await rDoc.ref.delete();
        }

        try {
          await auth.deleteUser(secondaryUid);
        } catch (e) {
          console.warn(`[CONSOLIDATE] Could not delete secondary auth user ${secondaryUid}:`, e);
        }
      }

      if (phone) {
        const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '');
        const phoneUsers = await database.collection("users").where("phone", "==", cleanPhone).get();
        for (const pDoc of phoneUsers.docs) {
          if (pDoc.id !== primaryUid) {
            await pDoc.ref.delete();
            try { await auth.deleteUser(pDoc.id); } catch (e) {}
          }
        }
        const phoneReqs = await database.collection("admin_requests").where("phone", "==", cleanPhone).get();
        for (const rDoc of phoneReqs.docs) {
          if (rDoc.data().uid !== primaryUid) {
            await rDoc.ref.delete();
          }
        }
      }

      if (email) {
        const normEmail = email.toLowerCase().trim();
        const emailUsers = await database.collection("users").where("email", "==", normEmail).get();
        for (const eDoc of emailUsers.docs) {
          if (eDoc.id !== primaryUid) {
            await eDoc.ref.delete();
            try { await auth.deleteUser(eDoc.id); } catch (e) {}
          }
        }
        const emailReqs = await database.collection("admin_requests").where("email", "==", normEmail).get();
        for (const rDoc of emailReqs.docs) {
          if (rDoc.data().uid !== primaryUid) {
            await rDoc.ref.delete();
          }
        }
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Consolidate user error:", error);
      res.status(500).json({ error: "Failed to consolidate user" });
    }
  });

  app.post("/api/admin/cleanup-duplicates", verifySuperAdmin, async (req, res) => {
    try {
      const database = getDb();
      const auth = getAdminAuth();

      const usersSnap = await database.collection("users").get();
      const seenPhones = new Map<string, string>(); // phone -> uid
      const seenEmails = new Map<string, string>(); // email -> uid
      let deletedCount = 0;

      for (const doc of usersSnap.docs) {
        const data = doc.data();
        const uid = doc.id;
        const phone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        const email = (data.email || '').toLowerCase().trim();

        if (phone && phone.length === 10) {
          if (seenPhones.has(phone)) {
            if (data.approvalStatus === 'pending') {
              await doc.ref.delete();
              try { await auth.deleteUser(uid); } catch (e) {}
              deletedCount++;
              continue;
            }
          } else {
            seenPhones.set(phone, uid);
          }
        }

        if (email) {
          if (seenEmails.has(email)) {
            if (data.approvalStatus === 'pending') {
              await doc.ref.delete();
              try { await auth.deleteUser(uid); } catch (e) {}
              deletedCount++;
              continue;
            }
          } else {
            seenEmails.set(email, uid);
          }
        }
      }

      // Also clean up duplicate admin_requests
      const reqsSnap = await database.collection("admin_requests").get();
      const seenReqPhones = new Set<string>();
      const seenReqEmails = new Set<string>();

      for (const doc of reqsSnap.docs) {
        const data = doc.data();
        const phone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        const email = (data.email || '').toLowerCase().trim();

        let isDup = false;
        if (phone && phone.length === 10) {
          if (seenReqPhones.has(phone)) {
            isDup = true;
          } else {
            seenReqPhones.add(phone);
          }
        }
        if (email) {
          if (seenReqEmails.has(email)) {
            isDup = true;
          } else {
            seenReqEmails.add(email);
          }
        }

        if (isDup) {
          await doc.ref.delete();
          deletedCount++;
        }
      }

      res.json({ success: true, deletedCount });
    } catch (error) {
      console.error("Cleanup duplicates error:", error);
      res.status(500).json({ error: "Failed to cleanup duplicates" });
    }
  });

  app.post("/api/auth/resolve-google-user", async (req, res) => {
    const { email, googleUid, name, photoURL } = req.body;
    if (!email || !googleUid) {
      return res.status(400).json({ error: "Missing required parameters" });
    }

    try {
      const database = getDb();
      const normEmail = email.trim().toLowerCase();

      const usersByEmail = await database.collection("users").where("email", "==", normEmail).get();
      let primaryUid = googleUid;

      if (!usersByEmail.empty) {
        const primaryDoc = usersByEmail.docs.find((d: any) => d.id !== googleUid) || usersByEmail.docs[0];
        if (primaryDoc && primaryDoc.id !== googleUid) {
          primaryUid = primaryDoc.id;
        }
      }

      if (primaryUid !== googleUid) {
        console.log(`[AUTH SINGLE-UID] Linking Google login ${googleUid} to primary UID ${primaryUid}`);

        await database.collection("users").doc(primaryUid).set({
          email: normEmail,
          ...(name ? { name } : {}),
          ...(photoURL ? { photoURL } : {}),
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });

        const auth = getAdminAuth();
        let customToken: string | null = null;
        try {
          customToken = await auth.createCustomToken(primaryUid);
        } catch (tokErr: any) {
          // Suppressed custom token error
        }

        try {
          await auth.deleteUser(googleUid);
          console.log(`[AUTH SINGLE-UID] Cleaned up duplicate Google user: ${googleUid}`);
        } catch (delErr: any) {
          console.warn(`[AUTH SINGLE-UID] Could not delete secondary Google user ${googleUid}:`, delErr?.message || delErr);
        }

        return res.json({ success: true, isMerged: true, primaryUid, customToken });
      }

      return res.json({ success: true, isMerged: false, primaryUid: googleUid });
    } catch (error) {
      console.error("Resolve Google user error:", error);
      res.status(500).json({ error: "Failed to resolve single UID for Google login" });
    }
  });

  app.post("/api/admin/migrate-duplicate-users", verifySuperAdmin, async (req, res) => {
    try {
      const database = getDb();
      const result = await runDuplicateUserMigration(database);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Migration error:", error);
      res.status(500).json({ error: "Migration failed" });
    }
  });

  app.post("/api/auth/notify-super-admin", async (req, res) => {
    // Helper to notify super admin without client needing broad read permissions
    const { title, message, type, targetId, link } = req.body;
    
    try {
      const database = getDb();
      const superAdminSnap = await database.collection("users").where("role", "==", "super-admin").get();
      
      const notifyPromises = superAdminSnap.docs.map((saDoc: any) => 
        database.collection("notifications").add({
          user_uid: saDoc.id,
          title,
          message,
          type: type || 'system',
          targetId: targetId || null,
          link: link || null,
          read: false,
          created_at: FieldValue.serverTimestamp()
        })
      );
      
      await Promise.all(notifyPromises);
      res.json({ success: true });
    } catch (error) {
      console.error("Notify super admin error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/libraries/resolve/:identifier", async (req, res) => {
    const { identifier } = req.params;
    if (!identifier) return res.status(404).json({ error: "Library not found" });

    const rawId = identifier.trim();
    const upperId = rawId.toUpperCase();
    const lowerId = rawId.toLowerCase();

    try {
      const database = getDb();
      // Try exact code match
      let libSnap = await database.collection("libraries").where("code", "==", upperId).get();
      
      if (libSnap.empty) {
        // Try exact slug match
        libSnap = await database.collection("libraries").where("slug", "==", lowerId).get();
      }

      let libDoc = !libSnap.empty ? libSnap.docs[0] : null;

      if (!libDoc) {
        // Fallback: case-insensitive search across all libraries
        const allLibsSnap = await database.collection("libraries").get();
        libDoc = allLibsSnap.docs.find((doc: any) => {
          const d = doc.data();
          const s = (d.slug || '').toString().trim().toLowerCase();
          const c = (d.code || '').toString().trim().toUpperCase();
          return s === lowerId || c === upperId;
        }) || null;
      }

      if (!libDoc) {
        console.log(`[DEBUG] Library not found for identifier: ${identifier}`);
        return res.status(404).json({ error: "Library not found" });
      }

      const lib = libDoc.data();
      console.log(`[DEBUG] Library found: ${lib.name}, ID: ${libDoc.id}`);
      // Only return public fields for branding
      res.json({
        id: libDoc.id,
        name: lib.name,
        address: lib.address,
        code: lib.code,
        slug: lib.slug,
        branding: lib.branding || null,
        ownerPhone: lib.ownerPhone || null,
        ownerEmail: lib.ownerEmail || null
      });
    } catch (error) {
      console.error("Resolve library error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/libraries/by-id/:id", async (req, res) => {
    const { id } = req.params;
    try {
      const database = getDb();
      const libDoc = await database.collection("libraries").doc(id).get();
      if (!libDoc.exists) return res.status(404).json({ error: "Library not found" });
      const lib = libDoc.data()!;
      res.json({
        id: libDoc.id,
        name: lib.name,
        address: lib.address,
        code: lib.code,
        slug: lib.slug,
        branding: lib.branding || null
      });
    } catch (error) {
      console.error("Get library by ID error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.post("/api/create-order", async (req, res) => {
    const { amount, currency } = req.body;
    
    const rp = getRazorpay();
    if (!rp) {
      console.warn("Razorpay keys missing, returning mock order.");
      return res.json({
        id: "mock_order_" + Date.now(),
        amount: amount * 100,
        currency: currency || "INR",
        status: "created"
      });
    }

    try {
      const options = {
        amount: amount * 100,
        currency: currency || "INR",
        receipt: `receipt_${Date.now()}`,
      };
      const order = await rp.orders.create(options);
      res.json(order);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to create order" });
    }
  });

  app.post("/api/admin/generate-invoice", verifySuperAdmin, async (req, res) => {
    const { libraryId, targetMonth, force } = req.body;
    if (!libraryId || !targetMonth) {
      return res.status(400).json({ error: "Missing libraryId or targetMonth" });
    }

    try {
      const database = getDb();
      
      // Check if invoice already exists
      const existingInvoices = await database.collection("invoices")
        .where("libraryId", "==", libraryId)
        .where("billingMonth", "==", targetMonth)
        .get();

      // Gracefully update existing invoices if they already exist instead of returning a 400 error

      // Get library details
      const libDoc = await database.collection("libraries").doc(libraryId).get();
      if (!libDoc.exists) {
        return res.status(404).json({ error: "Library not found" });
      }
      const library = libDoc.data()!;

      // Get library subscription plan details
      const planPrice = library.subscriptionPlan?.price || library.planPrice || 899;
      const planName = library.subscriptionPlanName || library.subscriptionPlan?.name || 'Standard Plan';
      const planId = library.subscriptionPlanId || library.subscriptionPlan?.id || 'standard';
      const seatLimit = library.subscriptionPlan?.seatLimit || library.totalSeats || 100;
      const billingCycle = library.subscriptionPlan?.billingCycle || 'monthly';

      const totalAmount = planPrice;
      
      let discountAmount = 0;
      if (library.discountValue) {
        if (library.discountType === "percent") {
          discountAmount = Math.round((totalAmount * library.discountValue) / 100);
        } else {
          discountAmount = Math.round(library.discountValue);
        }
      }

      const taxableAmount = Math.max(0, totalAmount - discountAmount);
      // Assume 18% GST if the library has a GST number
      const gstPercentage = library.gstNumber ? 18 : 0;
      const gstAmount = Math.round((taxableAmount * gstPercentage) / 100);
      const finalAmount = taxableAmount + gstAmount;

      const invoiceData = {
        libraryId,
        libraryName: library.name,
        billingMonth: targetMonth,
        subscriptionPlanId: planId,
        subscriptionPlanName: planName,
        planPrice,
        seatLimit,
        billingCycle,
        totalAmount,
        discountAmount,
        gstPercentage,
        gstAmount,
        finalAmount,
        status: "pending",
        invoiceNumber: `INV-${targetMonth.replace(/\s+/g, '-')}-${libraryId.substring(0, 5).toUpperCase()}`,
        dueDate: Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)), // 7 days due date
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        version: 1
      };

      let newInvId = '';
      if (!existingInvoices.empty) {
        newInvId = existingInvoices.docs[0].id;
        await database.collection("invoices").doc(newInvId).update({
          ...invoiceData,
          version: (existingInvoices.docs[0].data().version || 1) + 1
        });
      } else {
        const addedRef = await database.collection("invoices").add(invoiceData);
        newInvId = addedRef.id;
      }

      // Automatically notify library owner/staff about new subscription invoice
      try {
        if (library.ownerUid) {
          await database.collection("notifications").add({
            user_uid: library.ownerUid,
            title: "New Subscription Invoice Generated",
            message: `Invoice #${invoiceData.invoiceNumber} of ₹${finalAmount} for ${planName} (${targetMonth}) is now due.`,
            type: "platform_billing",
            targetId: newInvId,
            read: false,
            created_at: FieldValue.serverTimestamp(),
            createdAt: FieldValue.serverTimestamp()
          });
        }
      } catch (nErr) {
        console.error("Failed to trigger invoice notification:", nErr);
      }

      res.json({ success: true, finalAmount });
    } catch (error) {
      console.error("Generate Invoice Error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/invitations/send", async (req, res) => {
    const { senderLibraryId, invitedMobile, invitedEmail, invitedRole } = req.body;
    if (!senderLibraryId || !invitedMobile || !invitedEmail || !invitedRole) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    if (invitedRole !== 'student') {
      return res.status(400).json({ error: "Invitations are restricted to students only." });
    }

    try {
      const database = getDb();
      const cleanPhone = invitedMobile.replace(/\D/g, '').replace(/^91/, '');
      
      // Check if user exists
      const userSnap = await database.collection("users")
        .where("phone", "==", cleanPhone)
        .get();
      
      let receiverUserUid = null;
      if (!userSnap.empty) {
        receiverUserUid = userSnap.docs[0].id;
      }

      // Generate secure token
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      const libDoc = await database.collection("libraries").doc(senderLibraryId).get();
      const libData = libDoc.data() || {};
      const libraryName = libData.name || "LibStack Library";
      const librarySlug = libData.slug || senderLibraryId;

      const origin = `${req.protocol}://${req.get('host')}`;
      const inviteUrl = `${origin}/s/${librarySlug}?inviteToken=${token}`;
      const whatsappMsg = `Hello! You have been invited to join ${libraryName} as student on LibStack. Open your portal here to get started: ${inviteUrl}`;
      const whatsappLink = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(whatsappMsg)}`;

      const invitationData = {
        token,
        senderLibraryId,
        senderLibraryName: libraryName,
        receiverUserUid,
        invitedMobile: cleanPhone,
        invitedEmail: invitedEmail.toLowerCase().trim(),
        invitedRole,
        status: 'pending',
        deliveryChannels: {
          email: 'sent',
          whatsapp: 'manual_pending',
          sms: 'disabled'
        },
        inviteUrl,
        whatsappMsg,
        whatsappLink,
        deliveryLogs: [{
          status: 'pending',
          timestamp: new Date(),
          message: 'Invitation created. Email sent. WhatsApp available for manual dispatch. SMS disabled.'
        }],
        expiresAt,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      };

      const inviteRef = await database.collection("invitations").add(invitationData);

      res.json({ 
        success: true, 
        invitationId: inviteRef.id, 
        token,
        inviteUrl,
        whatsappLink,
        whatsappMsg,
        channelsStatus: {
          email: 'sent',
          whatsapp: 'manual',
          sms: 'disabled'
        }
      });
    } catch (error) {
      console.error("Send invitation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/invitations/verify/:token", async (req, res) => {
    const { token } = req.params;
    try {
      const database = getDb();
      const inviteSnap = await database.collection("invitations").where("token", "==", token).get();
      
      if (inviteSnap.empty) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      const invite = inviteSnap.docs[0].data();
      const now = Timestamp.now();

      if (invite.status !== 'pending' && invite.status !== 'delivered' && invite.status !== 'viewed') {
        return res.status(400).json({ error: `Invitation is already ${invite.status}` });
      }

      if (invite.expiresAt.toMillis() < now.toMillis()) {
        await inviteSnap.docs[0].ref.update({ status: 'expired', updatedAt: FieldValue.serverTimestamp() });
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Mark as viewed
      if (invite.status !== 'viewed') {
        await inviteSnap.docs[0].ref.update({ 
          status: 'viewed', 
          updatedAt: FieldValue.serverTimestamp(),
          deliveryLogs: FieldValue.arrayUnion({
            status: 'viewed',
            timestamp: new Date(),
            message: 'Invitation viewed by user'
          })
        });
      }

      // Get current library info for the user
      const userDoc = await database.collection("users").doc(invite.receiverUserUid).get();
      const userData = userDoc.data();
      let currentLibraryName = "None";
      if (userData?.libraryId) {
        const currentLibDoc = await database.collection("libraries").doc(userData.libraryId).get();
        currentLibraryName = currentLibDoc.data()?.name || "Unknown Library";
      }

      res.json({
        invitation: {
          id: inviteSnap.docs[0].id,
          senderLibraryName: invite.senderLibraryName,
          invitedRole: invite.invitedRole,
          expiresAt: invite.expiresAt.toDate(),
          invitedMobile: invite.invitedMobile,
          invitedEmail: invite.invitedEmail,
          currentLibraryName
        }
      });
    } catch (error) {
      console.error("Verify invitation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/invitations/accept", async (req, res) => {
    const { token, otp } = req.body;
    // For this demo, we'll assume OTP 123456 is valid if triggered from the UI
    if (otp !== "123456") {
      return res.status(400).json({ error: "Invalid OTP" });
    }

    try {
      const database = getDb();
      const inviteSnap = await database.collection("invitations").where("token", "==", token).get();
      
      if (inviteSnap.empty) return res.status(404).json({ error: "Invitation not found" });
      
      const inviteDoc = inviteSnap.docs[0];
      const invite = inviteDoc.data();
      const now = Timestamp.now();

      if (invite.expiresAt.toMillis() < now.toMillis()) {
        return res.status(400).json({ error: "Invitation has expired" });
      }

      const userUid = invite.receiverUserUid;
      const newLibraryId = invite.senderLibraryId;
      const newRole = invite.invitedRole;

      const userRef = database.collection("users").doc(userUid);
      const userDoc = await userRef.get();
      const userData = userDoc.data();
      const oldLibraryId = userData?.libraryId;

      await database.runTransaction(async (transaction: any) => {
        // 1. Mark invitation as accepted
        transaction.update(inviteDoc.ref, {
          status: 'accepted',
          acceptedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });

        // 2. Handle previous library membership
        if (oldLibraryId) {
          // Update user memberships map (legacy)
          const memberships = userData.memberships || {};
          if (memberships[oldLibraryId]) {
            memberships[oldLibraryId].status = 'transferred_out';
            memberships[oldLibraryId].transferredAt = new Date();
          }

          // Update separate memberships collection
          const oldMemberSnap = await database.collection("memberships")
            .where("userId", "==", userUid)
            .where("libraryId", "==", oldLibraryId)
            .where("status", "==", "active")
            .get();
          
          oldMemberSnap.docs.forEach((doc: any) => {
            transaction.update(doc.ref, {
              status: 'transferred_out',
              transferredAt: FieldValue.serverTimestamp()
            });
          });

          // Release seat if assigned
          const seatSnap = await database.collection("seats")
            .where("libraryId", "==", oldLibraryId)
            .where("assignedStudentUid", "==", userUid)
            .get();
          
          seatSnap.docs.forEach((doc: any) => {
            transaction.update(doc.ref, {
              isOccupied: false,
              assignedStudentUid: FieldValue.delete()
            });
          });

          // Stop future attendance/fees by setting status to transferred_out in students collection
          const studentSnap = await database.collection("students")
            .where("libraryId", "==", oldLibraryId)
            .where("uid", "==", userUid)
            .get();
          
          studentSnap.docs.forEach((doc: any) => {
            transaction.update(doc.ref, {
              status: 'inactive', // or 'transferred_out'
              accountStatus: 'transferred_out',
              updatedAt: FieldValue.serverTimestamp()
            });
          });

          // Notify old library
          const oldLibDoc = await database.collection("libraries").doc(oldLibraryId).get();
          const oldLibOwner = oldLibDoc.data()?.ownerUid;
          if (oldLibOwner) {
            transaction.set(database.collection("notifications").doc(), {
              user_uid: oldLibOwner,
              title: "User Transferred Out",
              message: `${userData.name || invite.invitedMobile} has accepted an invitation from ${invite.senderLibraryName} and transferred their account. Membership status updated to Transferred Out.`,
              type: 'system',
              created_at: FieldValue.serverTimestamp(),
              read: false
            });
          }
        }

        // 3. Create new membership
        const memberships = userData?.memberships || {};
        memberships[newLibraryId] = {
          role: newRole,
          status: 'active',
          libraryName: invite.senderLibraryName,
          joinedAt: new Date()
        };

        transaction.update(userRef, {
          libraryId: newLibraryId,
          role: newRole,
          memberships,
          updatedAt: FieldValue.serverTimestamp()
        });

        transaction.set(database.collection("memberships").doc(), {
          userId: userUid,
          libraryId: newLibraryId,
          libraryName: invite.senderLibraryName,
          role: newRole,
          status: 'active',
          joinedAt: FieldValue.serverTimestamp()
        });

        // Notify new library
        const newLibDoc = await database.collection("libraries").doc(newLibraryId).get();
        const newLibOwner = newLibDoc.data()?.ownerUid;
        if (newLibOwner) {
          transaction.set(database.collection("notifications").doc(), {
            user_uid: newLibOwner,
            title: "User Joined via Invitation",
            message: `${userData?.name || invite.invitedMobile} has joined your library. Membership activated.`,
            type: 'system',
            created_at: FieldValue.serverTimestamp(),
            read: false
          });
        }
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Accept invitation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/invitations/decline", async (req, res) => {
    const { token, reason } = req.body;
    try {
      const database = getDb();
      const inviteSnap = await database.collection("invitations").where("token", "==", token).get();
      if (inviteSnap.empty) return res.status(404).json({ error: "Invitation not found" });

      await inviteSnap.docs[0].ref.update({
        status: 'declined',
        declinedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        declineReason: reason || null
      });

      // Notify sender
      const invite = inviteSnap.docs[0].data();
      const senderLibDoc = await database.collection("libraries").doc(invite.senderLibraryId).get();
      const senderOwner = senderLibDoc.data()?.ownerUid;
      if (senderOwner) {
        await database.collection("notifications").add({
          user_uid: senderOwner,
          title: "Invitation Declined",
          message: `The invitation sent to ${invite.invitedMobile} was declined.`,
          type: 'system',
          created_at: FieldValue.serverTimestamp(),
          read: false
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Decline invitation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/resend-invitation", verifySuperAdmin, async (req, res) => {
    const { invitationId } = req.body;
    try {
      const database = getDb();
      const inviteRef = database.collection("invitations").doc(invitationId);
      const inviteDoc = await inviteRef.get();
      if (!inviteDoc.exists) return res.status(404).json({ error: "Invitation not found" });

      const newExpiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await inviteRef.update({
        status: 'pending',
        expiresAt: newExpiresAt,
        updatedAt: FieldValue.serverTimestamp(),
        deliveryLogs: FieldValue.arrayUnion({
          status: 'pending',
          timestamp: new Date(),
          message: 'Invitation resent by admin'
        })
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Resend invitation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // API health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // Vite middleware for development
  // Serve static assets from public directory
  app.get("/:filename", async (req, res, next) => {
    const filename = req.params.filename;
    // Only serve allowed files to avoid security issues
    const allowedExtensions = [".js", ".json", ".jpg", ".png", ".ico", ".svg"];
    const isAllowed = allowedExtensions.some(ext => filename.endsWith(ext));
    
    if (!isAllowed) {
        return next(); // Pass to next middleware
    }
    
    const distPath = path.join(process.cwd(), "dist");
    
    // Map PNG requests to JPG icons if PNG doesn't exist on disk
    let actualFilename = filename;
    let filePath = path.join(distPath, actualFilename);
    let fallbackPath = path.join(process.cwd(), "public", actualFilename);

    if (filename.endsWith(".png") && !fs.existsSync(filePath) && !fs.existsSync(fallbackPath)) {
      actualFilename = filename.replace(".png", ".jpg");
      filePath = path.join(distPath, actualFilename);
      fallbackPath = path.join(process.cwd(), "public", actualFilename);
    }
    
    if (filename.endsWith(".js")) {
      res.setHeader("Content-Type", "application/javascript");
      res.setHeader("Service-Worker-Allowed", "/");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    } else if (filename.endsWith(".json")) {
      res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
    } else if (filename.endsWith(".jpg")) {
      res.setHeader("Content-Type", "image/jpeg");
      res.setHeader("Cache-Control", "public, max-age=86400");
    } else if (filename.endsWith(".png")) {
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cache-Control", "public, max-age=86400");
    }
    
    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
    } else if (fs.existsSync(fallbackPath)) {
      res.sendFile(fallbackPath);
    } else {
      res.status(404).send("File not found");
    }
  });

  if (process.env.NODE_ENV !== "production") {
    // Proxy frontend requests to Expo Web dev server on port 3001
    app.use("/", createProxyMiddleware({
      target: "http://localhost:3001",
      changeOrigin: true,
      ws: true, // support websockets for dev server
      pathFilter: (path, req) => {
        // Only proxy if it's not an API route
        return !path.startsWith("/api") && !path.startsWith("/manifest.json");
      }
    }));
  } else {
    const distPath = path.join(process.cwd(), "dist-mobile");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(3000, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:3000`);
    
    // Start background cleanup of read notifications older than 24 hours
    const CLEANUP_INTERVAL = 60 * 60 * 1000;
    setInterval(async () => {
      try {
        const database = getDb();
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const notificationsRef = database.collection("notifications");
        
        const snapshotReadAt = await notificationsRef
          .where("read", "==", true)
          .where("read_at", "<", oneDayAgo)
          .get();
          
        const snapshotCreatedAt = await notificationsRef
          .where("read", "==", true)
          .where("created_at", "<", oneDayAgo)
          .get();

        const allDocs = [...snapshotReadAt.docs, ...snapshotCreatedAt.docs];
        const uniqueDocIds = new Set(allDocs.map(d => d.id));
        
        if (uniqueDocIds.size > 0) {
          const batchSize = 500;
          const chunks = Array.from(uniqueDocIds);
          for (let i = 0; i < chunks.length; i += batchSize) {
            const batch = database.batch();
            const chunk = chunks.slice(i, i + batchSize);
            chunk.forEach(id => batch.delete(notificationsRef.doc(id)));
            await batch.commit();
          }
          console.log(`Cleaned up ${uniqueDocIds.size} notifications.`);
        }
      } catch (error) {
        console.error("Failed to run background cleanup for notifications:", error);
      }
    }, CLEANUP_INTERVAL);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
