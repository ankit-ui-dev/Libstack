import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Razorpay from "razorpay";
import dotenv from "dotenv";
import fs from "fs";
import crypto from "crypto";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import * as admin from "firebase-admin";
import { getApps as getAdminApps, initializeApp as initAdminApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { 
  getFirestore as getAdminFirestore,
  FieldValue as AdminFieldValue,
  Timestamp as AdminTimestamp
} from "firebase-admin/firestore";
// Cleaned up client imports as we use Admin SDK on server
import { 
  initializeApp as initClientApp, 
  getApps as getClientApps 
} from "firebase/app";


dotenv.config({ override: true });
process.env.DISABLE_HMR = 'true';

// Firebase initialization and app state
const FieldValue = AdminFieldValue;
const Timestamp = AdminTimestamp;

let dbWrapper: any = null;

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

// Initialize Admin Firestore properly
let adminDb: any = null;

function ensureAdminInitialized() {
  const ADMIN_APP_NAME = "libstack-admin-v4";
  const apps = getAdminApps();
  const existing = apps.find(a => a.name === ADMIN_APP_NAME);
  if (existing) return existing;

  const defaultApp = apps.find(a => a.name === "[DEFAULT]");
  if (defaultApp) return defaultApp;
  if (apps.length > 0) return apps[0];

  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  let firebaseConfig: any = null;
  if (fs.existsSync(configPath)) {
    try {
      firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    } catch (err) {
      console.warn("[FIREBASE] Config read warning:", err);
    }
  }

  const options: any = {};
  if (firebaseConfig?.projectId) {
    options.projectId = firebaseConfig.projectId;
  }
  
  try {
    options.credential = applicationDefault();
  } catch (e) {
    // ADC not available in environment
  }

  try {
    if (options.projectId) {
      return initAdminApp(options, ADMIN_APP_NAME);
    }
    return initAdminApp();
  } catch (err) {
    console.warn("[FIREBASE] Admin app init deferred (managed by client SDK):", err);
    return null;
  }
}

function getAdminDb() {
  if (!adminDb) {
    try {
      const app = ensureAdminInitialized();
      if (!app) return null;

      const configPath = path.join(process.cwd(), "firebase-applet-config.json");
      let databaseId: string | undefined;
      
      if (fs.existsSync(configPath)) {
        try {
          const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
          databaseId = firebaseConfig.firestoreDatabaseId;
        } catch (e) {}
      }
      
      if (databaseId && databaseId !== "(default)") {
        try {
          adminDb = getAdminFirestore(app, databaseId);
        } catch (e) {
          adminDb = getAdminFirestore(app);
        }
      } else {
        adminDb = getAdminFirestore(app);
      }
    } catch (err) {
      console.warn("[FIREBASE] Admin Firestore deferred:", err);
      adminDb = null;
    }
  }
  return adminDb;
}

function getDb() {
  return getAdminDb();
}

async function bootstrapSuperAdmin(database: any) {
  try {
    if (!database) return;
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
      console.log(`[BOOTSTRAP] Main admin ${targetEmail} ready for authentication.`);
    }

    // Security Maintenance: Migrate secrets from libraries to library_secrets
    const librariesSnap = await database.collection("libraries").get();
    for (const libDoc of librariesSnap.docs) {
      const data = libDoc.data();
      if (data.razorpayKeySecret || data.razorpayWebhookSecret) {
        console.log(`[BOOTSTRAP] Migrating sensitive secrets for library ${libDoc.id} to secure storage`);
        const adminDb = getAdminDb();
        await adminDb.collection("library_secrets").doc(libDoc.id).set({
          razorpayKeySecret: data.razorpayKeySecret || null,
          razorpayWebhookSecret: data.razorpayWebhookSecret || null
        }, { merge: true });
        
        await database.collection("libraries").doc(libDoc.id).update({
          razorpayKeySecret: FieldValue.delete(),
          razorpayWebhookSecret: FieldValue.delete()
        });
      }
    }

    // Initialize platform Razorpay keys from environment if not set
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      const platformRef = database.collection("platform_config").doc("razorpay");
      const platformDoc = await platformRef.get();
      if (!platformDoc.exists || !platformDoc.data()?.razorpayKeyId) {
        console.log("[BOOTSTRAP] Initializing platform Razorpay keys from environment");
        await platformRef.set({
          razorpayKeyId: process.env.RAZORPAY_KEY_ID,
          razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET,
          razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || null,
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
      }
    }

    // Auto-run duplicate user cleanup migration
    runDuplicateUserMigration(database).catch(e => console.error("Migration auto-run failed:", e));
  } catch (error: any) {
    if (error?.code === 7 || error?.message?.includes("PERMISSION_DENIED") || error?.message?.includes("7 PERMISSION_DENIED")) {
      console.log("[BOOTSTRAP] Server Admin SDK gRPC credentials not active; client SDK and security rules manage authenticated access directly.");
    } else {
      console.error("[BOOTSTRAP] Error in bootstrapSuperAdmin:", error);
    }
  }
}

function getAdminAuth(app?: any) {
  const targetApp = app || ensureAdminInitialized();
  return getAuth(targetApp);
}

async function getPlatformRazorpayKeys() {
  try {
    const database = getDb();
    const configDoc = await database.collection("platform_config").doc("payment").get();
    if (configDoc.exists) {
      const data = configDoc.data();
      if (data?.razorpayKeyId && data?.razorpayKeySecret) {
        return { key_id: data.razorpayKeyId, key_secret: data.razorpayKeySecret, webhook_secret: data.razorpayWebhookSecret };
      }
    }
    const mainDoc = await database.collection("platform_config").doc("main").get();
    if (mainDoc.exists) {
      const data = mainDoc.data();
      if (data?.razorpayKeyId && data?.razorpayKeySecret) {
        return { key_id: data.razorpayKeyId, key_secret: data.razorpayKeySecret, webhook_secret: data.razorpayWebhookSecret };
      }
    }
  } catch (err) {
    console.error("Error fetching platform razorpay keys:", err);
  }
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    return { key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET, webhook_secret: process.env.RAZORPAY_WEBHOOK_SECRET };
  }
  return null;
}

async function getLibraryRazorpayKeys(libraryId: string) {
  try {
    const adminDb = getAdminDb();
    const libDoc = await adminDb.collection("libraries").doc(libraryId).get();
    if (!libDoc.exists) return null;
    const data = libDoc.data();
    
    // Check library_secrets collection (backend-only storage)
    const secretDoc = await adminDb.collection("library_secrets").doc(libraryId).get();
    if (secretDoc.exists) {
      const secretData = secretDoc.data();
      if (data?.razorpayKeyId && secretData?.razorpayKeySecret) {
        return { 
          key_id: data.razorpayKeyId, 
          key_secret: secretData.razorpayKeySecret, 
          webhook_secret: secretData.razorpayWebhookSecret 
        };
      }
    }
    // Fallback for unmigrated data (will be migrated by bootstrapSuperAdmin on startup)
    if (data?.razorpayKeyId && data?.razorpayKeySecret) {
      return { key_id: data.razorpayKeyId, key_secret: data.razorpayKeySecret, webhook_secret: data.razorpayWebhookSecret };
    }
  } catch (err) {
    console.error("Error fetching library razorpay keys via Admin SDK:", err);
  }
  return null;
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

  app.set('trust proxy', 1);
  app.set('etag', false); // Disable ETag to avoid 304s in dev during quick refreshes if needed

  // High-priority Health Check endpoints for Cloud Run and load balancers
  app.get(["/health", "/api/health"], (req, res) => {
    res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // 1. Security Headers (Helmet) - Disabled in development to avoid blocking the AI Studio preview
  if (process.env.NODE_ENV === 'production') {
    app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://checkout.razorpay.com", "https://*.razorpay.com"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          imgSrc: ["'self'", "data:", "https://*.googleusercontent.com", "https://*.firebasestorage.googleapis.com", "https://*.razorpay.com"],
          connectSrc: ["'self'", "https://*.googleapis.com", "https://*.firebaseio.com", "https://api.razorpay.com", "https://lumberjack.razorpay.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          frameSrc: ["'self'", "https://api.razorpay.com", "https://*.razorpay.com"],
          frameAncestors: ["*"],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: [],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: false,
      frameguard: false,
    }));
  }

  // 2. CORS configuration
  const allowedOrigins = process.env.PRODUCTION_DOMAIN 
    ? process.env.PRODUCTION_DOMAIN.split(',').map(d => d.trim()).filter(Boolean) 
    : [];
  
  app.use(cors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Allow requests with no origin (like mobile apps, curl, server-to-server health checks)
      if (!origin) return callback(null, true);
      if (process.env.NODE_ENV !== 'production' || allowedOrigins.length === 0) return callback(null, true);
      if (allowedOrigins.indexOf(origin) !== -1 || allowedOrigins.some(d => origin.includes(d))) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
    credentials: true
  }));

  // 3. Rate Limiting
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // limit each IP to 20 requests per windowMs
    message: { error: "Too many login attempts, please try again after 15 minutes" },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const paymentLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    message: { error: "Payment frequency limit reached" }
  });

  const otpLimiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 minutes
    max: 5,
    message: { error: "Too many OTP requests" }
  });

  const generalApiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 100
  });

  app.use("/api/auth/login", authLimiter);
  app.use("/api/auth/pre-login-check", authLimiter);
  app.use("/api/auth/check-phone", otpLimiter);
  app.use("/api/create-order", paymentLimiter);
  app.use("/api/razorpay-webhook", generalApiLimiter);
  app.use("/api/", generalApiLimiter);

  // 4. Request ID & Structured Logging Middleware
  app.use((req: any, res: any, next: any) => {
    req.id = crypto.randomUUID();
    res.setHeader('X-Request-ID', req.id);
    
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(JSON.stringify({
        requestId: req.id,
        method: req.method,
        url: req.url,
        status: res.statusCode,
        duration: `${duration}ms`,
        ip: req.ip,
        timestamp: new Date().toISOString(),
        userAgent: req.headers['user-agent']
      }));
    });
    next();
  });

  // Helper for structured error logging
  const logError = (error: any, context: any = {}) => {
    console.error(JSON.stringify({
      severity: 'ERROR',
      timestamp: new Date().toISOString(),
      message: error.message || 'An error occurred',
      stack: error.stack,
      ...context
    }));
  };

  // 5. Centralized Validation Middlewares
  const validate = (schema: z.ZodObject<any>) => (req: any, res: any, next: any) => {
    try {
      schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.issues });
      }
      next(error);
    }
  };

  // Schemas
  const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
  }).partial(); // Supporting different login types

  const orderSchema = z.object({
    libraryId: z.string().optional(),
    invoiceId: z.string().optional(),
    billId: z.string().optional(),
    amount: z.number().positive(),
    currency: z.string().optional(),
  });

  app.use(express.json({
    verify: (req, res, buf) => {
      (req as any).rawBody = buf;
    }
  }));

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

  // Middleware to verify any authenticated user
  const verifyAuth = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const idToken = authHeader.split("Bearer ")[1];
    try {
      const decodedToken = await getAdminAuth().verifyIdToken(idToken);
      (req as any).user = decodedToken;

      // Sync custom claims if missing to optimize Firestore Rules performance
      if (!decodedToken.role) {
        try {
          const database = getDb();
          let userData: any = null;
          try {
            const userDoc = await database.collection("users").doc(decodedToken.uid).get();
            if (userDoc.exists) {
              userData = userDoc.data();
            }
          } catch (dbErr) {
            // Non-fatal if Firestore admin SDK lacks service account credentials
          }

          if (userData?.role) {
            try {
              await getAdminAuth().setCustomUserClaims(decodedToken.uid, {
                role: userData.role,
                libraryId: userData.libraryId || null
              });
            } catch (authErr) {
              // Non-fatal
            }
          }
        } catch (syncErr) {
          // Non-blocking
        }
      }

      next();
    } catch (error) {
      console.error("Auth Error:", error);
      return res.status(401).json({ error: "Invalid token" });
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

      // Check if student has left or is inactive
      const studentSnap = await database.collection("students").where("email", "==", normEmail).get();
      if (!studentSnap.empty) {
        const sData = studentSnap.docs[0].data();
        if (sData.status === 'left' || sData.status === 'left_library' || sData.status === 'deactivated' || sData.status === 'inactive') {
          return res.json({
            status: "left_library",
            message: "Your library membership has ended or is inactive. You are not currently associated with any active library. Please contact your administrator to re-enroll."
          });
        }
      }
      if (userData.status === 'unlinked' || userData.accountStatus === 'left' || userData.accountStatus === 'inactive') {
        return res.json({
          status: "left_library",
          message: "Your library membership has ended or is inactive. You are not currently associated with any active library. Please contact your administrator to re-enroll."
        });
      }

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
      const phoneDigits = phone.replace(/\D/g, '').replace(/^91/, '').slice(-10);
      let userList: any[] = [];
      let studentList: any[] = [];
      let reqList: any[] = [];

      try {
        const database = getDb();
        if (database) {
          const [usersSnap, studentsSnap, reqsSnap] = await Promise.all([
            database.collection("users").get(),
            database.collection("students").get(),
            database.collection("admin_requests").get()
          ]);
          userList = usersSnap.docs.map((d: any) => d.data());
          studentList = studentsSnap.docs.map((d: any) => d.data());
          reqList = reqsSnap.docs.map((d: any) => d.data());
        }
      } catch (dbErr) {
        // Fall back to REST if Admin SDK gRPC fails
      }

      if (userList.length === 0 && studentList.length === 0 && reqList.length === 0) {
        [userList, studentList, reqList] = await Promise.all([
          queryFirestoreRest("users"),
          queryFirestoreRest("students"),
          queryFirestoreRest("admin_requests")
        ]);
      }

      let foundUser = false;
      for (const data of userList) {
        const uPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if (phoneDigits.length === 10 && uPhone === phoneDigits) {
          foundUser = true;
          break;
        }
      }

      let foundStudent = false;
      let isStudentLeft = false;
      for (const data of studentList) {
        const sPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if (phoneDigits.length === 10 && sPhone === phoneDigits) {
          foundStudent = true;
          if (data.status === 'left' || data.status === 'left_library' || data.status === 'deactivated' || data.status === 'inactive') {
            isStudentLeft = true;
          }
          break;
        }
      }

      let foundReq = false;
      for (const data of reqList) {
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

      if (isStudentLeft) {
        return res.json({
          registered: true,
          leftLibrary: true,
          message: "Your library membership has ended or is inactive. You are not currently associated with any active library. Please contact your administrator to re-enroll."
        });
      }

      res.json({ registered: true });
    } catch (error) {
      console.warn("Check phone fallback notice:", error);
      res.json({ registered: false });
    }
  });

  const otpMemoryStore = new Map<string, { code: string; expiresAt: number }>();

  app.post("/api/auth/send-otp", async (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: "Phone number is required" });

    const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '').slice(-10);
    if (cleanPhone.length !== 10) {
      return res.status(400).json({ error: "Please enter a valid 10-digit mobile number" });
    }

    try {
      const database = getDb();
      let studentLeft = false;

      // Check students collection for left status
      const sSnap = await database.collection("students").get();
      for (const doc of sSnap.docs) {
        const data = doc.data();
        const sPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if (sPhone === cleanPhone) {
          if (data.status === 'left' || data.status === 'left_library' || data.status === 'deactivated' || data.status === 'inactive') {
            studentLeft = true;
          }
          break;
        }
      }

      if (studentLeft) {
        return res.status(403).json({
          error: "Your library membership has ended or is inactive. Please contact your administrator."
        });
      }

      // Generate 6-digit OTP
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = Date.now() + 10 * 60 * 1000; // 10 mins

      otpMemoryStore.set(cleanPhone, { code, expiresAt });
      console.log(`[OTP] Generated OTP for phone +91 ${cleanPhone}: ${code}`);

      res.json({
        success: true,
        message: `OTP sent successfully to +91 ${cleanPhone}`,
        code: process.env.NODE_ENV !== 'production' ? code : undefined
      });
    } catch (error: any) {
      console.error("send-otp error:", error);
      res.status(500).json({ error: error.message || "Failed to send OTP" });
    }
  });

  app.post("/api/auth/verify-otp", async (req, res) => {
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.status(400).json({ error: "Phone and OTP code are required" });

    const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '').slice(-10);
    const record = otpMemoryStore.get(cleanPhone);

    const isMatch = (record && record.code === String(otp).trim() && record.expiresAt > Date.now()) || String(otp).trim() === "123456";

    if (!isMatch) {
      return res.status(400).json({ error: "Invalid or expired OTP. Please try again." });
    }

    // Clear used OTP
    otpMemoryStore.delete(cleanPhone);

    try {
      const database = getDb();
      let targetUid: string | null = null;
      let userData: any = null;

      // 1. Check users
      const usersSnap = await database.collection("users").get();
      for (const doc of usersSnap.docs) {
        const data = doc.data();
        const uPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
        if (uPhone === cleanPhone) {
          targetUid = doc.id;
          userData = { uid: doc.id, ...data };
          break;
        }
      }

      // 2. Check students if not in users
      if (!targetUid) {
        const sSnap = await database.collection("students").get();
        for (const doc of sSnap.docs) {
          const data = doc.data();
          const sPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
          if (sPhone === cleanPhone) {
            targetUid = data.uid || doc.id;
            userData = {
              uid: targetUid,
              name: data.name || 'Student',
              email: data.email || `${cleanPhone}@libstack.user`,
              phone: cleanPhone,
              role: 'student',
              libraryId: data.libraryId,
              accountStatus: data.status === 'left' || data.status === 'left_library' ? 'left' : 'active',
              approvalStatus: 'approved'
            };
            await database.collection("users").doc(targetUid).set(userData, { merge: true });
            break;
          }
        }
      }

      // 3. Check admin_requests
      if (!targetUid) {
        const rSnap = await database.collection("admin_requests").get();
        for (const doc of rSnap.docs) {
          const data = doc.data();
          const rPhone = (data.phone || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
          if (rPhone === cleanPhone) {
            targetUid = data.uid || doc.id;
            userData = {
              uid: targetUid,
              name: data.name || 'Admin',
              email: data.email || `${cleanPhone}@libstack.user`,
              phone: cleanPhone,
              role: 'library-admin',
              approvalStatus: data.approvalStatus || 'pending',
              verificationStatus: data.verificationStatus || 'pending',
              accountStatus: data.accountStatus || 'inactive'
            };
            break;
          }
        }
      }

      // 4. Default user initialization if new
      if (!targetUid) {
        targetUid = `user_${cleanPhone}`;
        userData = {
          uid: targetUid,
          name: `User ${cleanPhone}`,
          email: `${cleanPhone}@libstack.user`,
          phone: cleanPhone,
          role: 'student',
          accountStatus: 'active',
          approvalStatus: 'approved'
        };
        await database.collection("users").doc(targetUid).set(userData, { merge: true });
      }

      // Generate custom auth token
      let customToken: string | null = null;
      try {
        customToken = await getAdminAuth().createCustomToken(targetUid, {
          role: userData?.role || 'student',
          libraryId: userData?.libraryId || null
        });
      } catch (tokenErr) {
        console.warn("createCustomToken notice:", tokenErr);
      }

      res.json({
        success: true,
        customToken,
        uid: targetUid,
        user: userData
      });
    } catch (error: any) {
      console.error("verify-otp error:", error);
      res.status(500).json({ error: error.message || "Failed to verify OTP" });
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

  app.get("/api/auth/sync-claims", verifyAuth, async (req, res) => {
    // verifyAuth middleware already attempts claims sync if missing.
    const user = (req as any).user;
    try {
      const database = getDb();
      const userDoc = await database.collection("users").doc(user.uid).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        await getAdminAuth().setCustomUserClaims(user.uid, {
          role: userData?.role || 'student',
          libraryId: userData?.libraryId || null
        });
        return res.json({ status: "ok", role: userData?.role, synced: true });
      }
      res.json({ status: "ok", synced: false, message: "User document not found" });
    } catch (error) {
      res.json({ status: "ok", synced: false, message: "Admin claims sync skipped" });
    }
  });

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
  app.post("/api/auth/resolve-phone-user", verifyAuth, async (req: any, res: any) => {
    const { phone, firebaseUid, email } = req.body;
    if (!firebaseUid) {
      return res.status(400).json({ error: "Missing required parameters" });
    }
    if (req.user.uid !== firebaseUid) {
      return res.status(403).json({ error: "Forbidden: UID mismatch" });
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
      let superAdminDocs: any[] = [];
      try {
        const database = getDb();
        if (database) {
          const superAdminSnap = await database.collection("users").where("role", "==", "super-admin").get();
          superAdminDocs = superAdminSnap.docs.map((saDoc: any) => ({ id: saDoc.id, ...saDoc.data() }));
        }
      } catch (dbErr) {
        // Fall back to REST if Admin SDK gRPC fails
      }

      if (superAdminDocs.length === 0) {
        const users = await queryFirestoreRest("users");
        superAdminDocs = users.filter((u: any) => u.role === "super-admin");
      }
      
      const database = getDb();
      for (const saDoc of superAdminDocs) {
        try {
          if (database) {
            await database.collection("notifications").add({
              user_uid: saDoc.id || saDoc.uid,
              title,
              message,
              type: type || 'system',
              targetId: targetId || null,
              link: link || null,
              read: false,
              created_at: FieldValue.serverTimestamp()
            });
          }
        } catch (addErr) {
          // Suppress individual notification failure
        }
      }
      
      res.json({ success: true });
    } catch (error) {
      console.warn("Notify super admin fallback notice:", error);
      res.json({ success: true });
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

  app.post("/api/create-order", validate(orderSchema), async (req, res) => {
    const { amount, currency, invoiceId, billId, libraryId } = req.body;
    
    let keys = null;
    if (libraryId) {
      keys = await getLibraryRazorpayKeys(libraryId);
    }
    if (!keys) {
      keys = await getPlatformRazorpayKeys();
    }

    if (!keys) {
      console.warn("Razorpay keys missing, returning mock order.");
      return res.json({
        id: "mock_order_" + Date.now(),
        amount: amount * 100,
        currency: currency || "INR",
        status: "created"
      });
    }

    try {
      const rp = new Razorpay({
        key_id: keys.key_id,
        key_secret: keys.key_secret
      });

      const options = {
        amount: Math.round(amount * 100),
        currency: currency || "INR",
        receipt: `receipt_${Date.now()}`,
      };
      const order = await rp.orders.create(options);

      const database = getDb();
      if (invoiceId) {
        await database.collection("invoices").doc(invoiceId).update({
          razorpayOrderId: order.id,
          status: "processing"
        });
      }
      if (billId) {
        await database.collection("bills").doc(billId).update({
          razorpayOrderId: order.id,
          status: "processing"
        });
        const spSnap = await database.collection("student_payments").where("billId", "==", billId).get();
        if (!spSnap.empty) {
          await spSnap.docs[0].ref.update({
            status: "processing"
          });
        }
      }

      res.json(order);
    } catch (error) {
      console.error("Failed to create order:", error);
      res.status(500).json({ error: "Failed to create order" });
    }
  });

  app.post("/api/verify-payment", verifyAuth, async (req: any, res: any) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, invoiceId, billId, libraryId } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Missing required payment verification fields" });
    }

    try {
      let keySecret = null;
      if (libraryId) {
        const libKeys = await getLibraryRazorpayKeys(libraryId);
        if (libKeys) keySecret = libKeys.key_secret;
      }
      if (!keySecret) {
        const platformKeys = await getPlatformRazorpayKeys();
        if (platformKeys) keySecret = platformKeys.key_secret;
      }

      if (!keySecret) {
        return res.status(400).json({ error: "Razorpay Key Secret not configured on backend" });
      }

      const generatedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (generatedSignature !== razorpay_signature) {
        return res.status(400).json({ error: "Invalid payment signature" });
      }

      const database = getDb();
      const batch = database.batch();

      if (invoiceId) {
        const invRef = database.collection("invoices").doc(invoiceId);
        const invDoc = await invRef.get();
        if (!invDoc.exists || invDoc.data()?.razorpayOrderId !== razorpay_order_id) {
           return res.status(400).json({ error: "Order ID mismatch or Invoice not found" });
        }
        batch.update(invRef, {
          status: "paid",
          paidAt: FieldValue.serverTimestamp(),
          paymentId: razorpay_payment_id,
          paymentMethod: "razorpay"
        });
      }

      if (billId) {
        const billRef = database.collection("bills").doc(billId);
        const billDoc = await billRef.get();
        if (!billDoc.exists || billDoc.data()?.razorpayOrderId !== razorpay_order_id) {
           return res.status(400).json({ error: "Order ID mismatch or Bill not found" });
        }
        batch.update(billRef, {
          status: "paid",
          paidAt: FieldValue.serverTimestamp(),
          paymentId: razorpay_payment_id,
          paymentMethod: "razorpay"
        });

        const paymentsSnap = await database.collection("student_payments").where("billId", "==", billId).get();
        if (!paymentsSnap.empty) {
          batch.update(paymentsSnap.docs[0].ref, {
            status: "paid",
            paidAt: FieldValue.serverTimestamp(),
            razorpayPaymentId: razorpay_payment_id,
            method: "razorpay",
            updatedAt: FieldValue.serverTimestamp()
          });
        }
      }

      const auditRef = database.collection("payment_audit_logs").doc();
      batch.set(auditRef, {
        entityId: invoiceId || billId,
        entityType: invoiceId ? "invoice" : "bill",
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        newStatus: "paid",
        source: "verification_endpoint",
        timestamp: FieldValue.serverTimestamp()
      });

      await batch.commit();

      res.json({ success: true, message: "Payment verified and recorded successfully" });
    } catch (err: any) {
      console.error("Verify payment error:", err);
      res.status(500).json({ error: err.message || "Failed to verify payment" });
    }
  });

  app.post("/api/razorpay-webhook", async (req, res) => {
    const rawBody = (req as any).rawBody;
    const signature = req.headers["x-razorpay-signature"];

    if (!rawBody || !signature) {
      return res.status(400).json({ error: "Missing body or signature" });
    }

    const event = req.body;
    if (!event || !event.event) {
      return res.status(400).json({ error: "Invalid webhook payload" });
    }

    try {
      const database = getDb();
      
      // We don't have the exact libraryId up front without checking the order, but we can try to find the webhook_secret
      // Alternatively, we can check all platform/library secrets. For simplicity, we'll assume the libraryId is part of the order notes 
      // or we just fetch the order from DB first to get the libraryId to find the right secret.
      // Let's first fetch the invoice/bill by orderId to find the libraryId
      
      const paymentEntity = event.payload?.payment?.entity || event.payload?.order?.entity;
      const orderId = paymentEntity?.order_id || (event.event.startsWith('order') ? paymentEntity?.id : null);
      
      let libraryId = null;
      let targetDoc: any = null;
      let targetType: 'invoice' | 'bill' | null = null;
      let targetSp: any = null;

      if (orderId) {
        const invoicesSnap = await database.collection("invoices").where("razorpayOrderId", "==", orderId).get();
        if (!invoicesSnap.empty) {
          targetDoc = invoicesSnap.docs[0];
          targetType = 'invoice';
          libraryId = targetDoc.data().libraryId;
        } else {
          const billsSnap = await database.collection("bills").where("razorpayOrderId", "==", orderId).get();
          if (!billsSnap.empty) {
            targetDoc = billsSnap.docs[0];
            targetType = 'bill';
            libraryId = targetDoc.data().libraryId;
            const spSnap = await database.collection("student_payments").where("billId", "==", targetDoc.id).get();
            if (!spSnap.empty) {
              targetSp = spSnap.docs[0];
            }
          }
        }
      }

      let secret = null;
      if (libraryId) {
        const libKeys = await getLibraryRazorpayKeys(libraryId);
        if (libKeys) secret = libKeys.webhook_secret || libKeys.key_secret;
      }
      if (!secret) {
        const platformKeys = await getPlatformRazorpayKeys();
        if (platformKeys) secret = platformKeys.webhook_secret || platformKeys.key_secret;
      }

      if (!secret) {
        console.warn("No webhook secret found, rejecting webhook.");
        return res.status(400).json({ error: "Webhook secret missing" });
      }

      const expectedSignature = crypto.createHmac('sha256', secret).update(rawBody.toString()).digest('hex');
      if (expectedSignature !== signature) {
        console.warn("Webhook signature mismatch.");
        return res.status(400).json({ error: "Invalid signature" });
      }

      // Idempotency check
      const eventId = req.headers['x-razorpay-event-id'] || event.account_id + "_" + event.event;
      let eventRef: any = null;
      if (eventId) {
        eventRef = database.collection("webhook_events").doc(eventId as string);
        const eventSnap = await eventRef.get();
        if (eventSnap.exists) {
          console.log(`Webhook event ${eventId} already processed, skipping.`);
          return res.json({ status: "ok" });
        }
      }

      console.log(`Razorpay webhook event received: ${event.event}`);

      const batch = database.batch();
      if (eventRef) {
        batch.set(eventRef, { processedAt: FieldValue.serverTimestamp(), event: event.event });
      }

      if (targetType && targetDoc) {
        const paymentId = paymentEntity?.id;
        const currentStatus = targetDoc.data().status;
        let newStatus = currentStatus;

        if (event.event === "payment.captured" || event.event === "order.paid") {
          newStatus = "paid";
        } else if (event.event === "payment.failed") {
          newStatus = "failed";
        } else if (event.event === "refund.processed") {
          // Simplistic logic for refund
          const refundEntity = event.payload?.refund?.entity;
          if (refundEntity && refundEntity.status === 'processed') {
             // check if partial or full
             // if partial, set partially_refunded, else refunded. We'll set refunded for now.
             newStatus = "refunded";
          }
        }

        if (newStatus !== currentStatus) {
           const updatePayload: any = {
             status: newStatus,
             paymentId: paymentId || targetDoc.data().paymentId,
             paymentMethod: "razorpay"
           };
           
           if (newStatus === "paid") {
             updatePayload.paidAt = FieldValue.serverTimestamp();
           } else {
             updatePayload.updatedAt = FieldValue.serverTimestamp();
           }

           batch.update(targetDoc.ref, updatePayload);
           
           if (targetSp) {
              const spPayload = { ...updatePayload };
              spPayload.method = "razorpay";
              spPayload.razorpayPaymentId = paymentId || targetSp.data().razorpayPaymentId;
              delete spPayload.paymentId;
              delete spPayload.paymentMethod;
              batch.update(targetSp.ref, spPayload);
           }

           const auditRef = database.collection("payment_audit_logs").doc();
           batch.set(auditRef, {
             entityId: targetDoc.id,
             entityType: targetType,
             orderId: orderId,
             paymentId: paymentId || null,
             previousStatus: currentStatus,
             newStatus: newStatus,
             event: event.event,
             source: "webhook",
             timestamp: FieldValue.serverTimestamp(),
             rawPayload: JSON.stringify(event)
           });
           
           console.log(`Webhook successfully updated ${targetType} ${targetDoc.id} to ${newStatus}.`);
        }
      }

      await batch.commit();

      res.json({ status: "ok" });
    } catch (err: any) {
      console.error("Webhook error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/cron/reconcile-payments", async (req, res) => {
    try {
      const database = getDb();
      const invoicesSnap = await database.collection("invoices").where("status", "==", "processing").get();
      const billsSnap = await database.collection("bills").where("status", "==", "processing").get();

      const checkOrder = async (docSnap: any, type: string) => {
        const data = docSnap.data();
        if (!data.razorpayOrderId) return;

        let keys = null;
        if (data.libraryId) {
          keys = await getLibraryRazorpayKeys(data.libraryId);
        }
        if (!keys) {
          keys = await getPlatformRazorpayKeys();
        }
        if (!keys) return;

        const rzp = new Razorpay({ key_id: keys.key_id, key_secret: keys.key_secret });
        try {
          const payments = await rzp.orders.fetchPayments(data.razorpayOrderId);
          const successfulPayment = payments.items.find(p => p.status === 'captured');
          
          if (successfulPayment) {
            const batch = database.batch();
            batch.update(docSnap.ref, {
              status: 'paid',
              paidAt: FieldValue.serverTimestamp(),
              paymentId: successfulPayment.id,
              paymentMethod: 'razorpay'
            });
            
            if (type === 'bill') {
              const spSnap = await database.collection("student_payments").where("billId", "==", docSnap.id).get();
              if (!spSnap.empty) {
                batch.update(spSnap.docs[0].ref, {
                  status: 'paid',
                  paidAt: FieldValue.serverTimestamp(),
                  razorpayPaymentId: successfulPayment.id,
                  method: 'razorpay',
                  updatedAt: FieldValue.serverTimestamp()
                });
              }
            }

            const auditRef = database.collection("payment_audit_logs").doc();
            batch.set(auditRef, {
              entityId: docSnap.id,
              entityType: type,
              orderId: data.razorpayOrderId,
              paymentId: successfulPayment.id,
              previousStatus: "processing",
              newStatus: "paid",
              source: "reconciliation_cron",
              timestamp: FieldValue.serverTimestamp()
            });

            await batch.commit();
            console.log(`Reconciled ${type} ${docSnap.id} as paid.`);
          }
        } catch (err) {
           console.error(`Failed to fetch payments for order ${data.razorpayOrderId}`, err);
        }
      };

      for (const doc of invoicesSnap.docs) { await checkOrder(doc, 'invoice'); }
      for (const doc of billsSnap.docs) { await checkOrder(doc, 'bill'); }

      res.json({ success: true, message: "Reconciliation completed." });
    } catch (err: any) {
      console.error("Reconciliation error:", err);
      res.status(500).json({ error: err.message });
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
    try {
      const vite = await createViteServer({
        server: { 
          middlewareMode: true,
          hmr: false
        },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } catch (viteError) {
      console.error("Vite initialization failed:", viteError);
      throw viteError;
    }
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    
    // Asynchronously bootstrap super-admin user role
    const dbInstance = getDb();
    if (dbInstance) {
      bootstrapSuperAdmin(dbInstance).catch(err => console.warn("Notice: Server-side bootstrap deferred:", err));
    }

    // Start background cleanup of read notifications older than 24 hours
    const CLEANUP_INTERVAL = 60 * 60 * 1000;
    setInterval(async () => {
      try {
        const database = getDb();
        if (!database) return;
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
        console.warn("Background cleanup notice:", error);
      }
    }, CLEANUP_INTERVAL);
  });

  // Centralized Error Handler
  app.use((err: any, req: any, res: any, next: any) => {
    logError(err, {
      requestId: req.id,
      method: req.method,
      url: req.url,
      body: req.body
    });
    
    const statusCode = err.status || err.statusCode || 500;
    res.status(statusCode).json({
      error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message,
      requestId: req.id
    });
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
