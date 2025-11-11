// config/firebaseAdmin.js
const admin = require("firebase-admin");
const path = require("path");
const fs = require("fs");

function initFirebaseAdmin() {
  if (admin.apps.length) return admin;

  let credential;
  // 1) prefer base64 env var
  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    const jsonStr = Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, "base64").toString("utf8");
    const serviceAccount = JSON.parse(jsonStr);
    credential = admin.credential.cert(serviceAccount);
  } else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    // 2) optionally raw JSON string
    const serviceAccount = typeof process.env.FIREBASE_SERVICE_ACCOUNT_JSON === "string"
      ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
      : process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    credential = admin.credential.cert(serviceAccount);
  } else {
    // 3) fallback to file (only useful for local dev if you keep file locally)
    const svcPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./serviceAccountKey.json";
    const serviceAccount = require(path.resolve(svcPath));
    credential = admin.credential.cert(serviceAccount);
  }

  admin.initializeApp({
    credential
  });

  return admin;
}

module.exports = initFirebaseAdmin();
