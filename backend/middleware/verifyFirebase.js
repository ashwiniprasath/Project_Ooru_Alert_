// middleware/verifyFirebase.js
const admin = require("../config/firebaseAdmin");
const Issue = require("../models/Issue");
const { getFirestore } = require("firebase-admin/firestore");

const db = getFirestore();

/**
 * verifyFirebase middleware
 * - If Authorization header present, verifies token and attaches req.user = { uid, email, name, role }
 * - If requireAdmin is true (factory), it will check role === 'admin' and reject otherwise.
 */
async function verifyFirebase(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    // no token: treat as unauthenticated, continue but req.user undefined
    return next();
  }

  const idToken = authHeader.split(" ")[1];
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    const uid = decoded.uid;

    // fetch user doc from Firestore users collection
    const userDoc = await db.collection("users").doc(uid).get();
    const userData = userDoc.exists ? userDoc.data() : {};

    req.user = {
      uid,
      email: decoded.email || userData.email,
      name: userData.name || decoded.name || null,
      role: userData.role || null, // expects "admin" for admins
    };

    next();
  } catch (err) {
    console.error("Firebase verify error:", err);
    return res.status(401).json({ message: "Invalid Firebase ID token" });
  }
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ message: "Authentication required" });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(403).json({ message: "Admin role required" });
  if (req.user.role !== "admin") return res.status(403).json({ message: "Admin role required" });
  next();
}

module.exports = { verifyFirebase, requireAuth, requireAdmin };
