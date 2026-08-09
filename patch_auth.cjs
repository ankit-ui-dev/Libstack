const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const authMiddleware = `  // Middleware to verify any authenticated user
  const verifyAuth = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const idToken = authHeader.split("Bearer ")[1];
    try {
      const decodedToken = await getAdminAuth().verifyIdToken(idToken);
      (req as any).user = decodedToken;
      next();
    } catch (error) {
      console.error("Auth Error:", error);
      return res.status(401).json({ error: "Invalid token" });
    }
  };
`;

code = code.replace(
  '  app.post("/api/auth/pre-login-check"', 
  authMiddleware + '\n  app.post("/api/auth/pre-login-check"'
);

code = code.replace(
  'app.post("/api/auth/resolve-phone-user", async (req, res) => {',
  'app.post("/api/auth/resolve-phone-user", verifyAuth, async (req: any, res: any) => {'
);

code = code.replace(
  '    if (!firebaseUid) {\n      return res.status(400).json({ error: "Missing required parameters" });\n    }',
  '    if (!firebaseUid) {\n      return res.status(400).json({ error: "Missing required parameters" });\n    }\n    if (req.user.uid !== firebaseUid) {\n      return res.status(403).json({ error: "Forbidden: UID mismatch" });\n    }'
);

fs.writeFileSync('server.ts', code);
