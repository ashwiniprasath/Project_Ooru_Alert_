// backend/scripts/seedWorkers.js
// Seed 20 worker docs into Firestore: workerId 111111..111120
const admin = require("firebase-admin");
const path = require("path");

try {
  // load service account JSON (relative path from scripts/)
  const serviceAccount = require(path.resolve(__dirname, "../serviceAccountKey.json"));

  console.log("Using service account:", serviceAccount.client_email ? serviceAccount.client_email : "(no client_email)");
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
} catch (err) {
  console.error("Failed to initialize firebase-admin with service account:", err.message || err);
  process.exit(1);
}

const db = admin.firestore();

async function seedWorkers() {
  try {
    const base = 111111;
    const departments = ["Road", "Water", "Power", "Waste"];
    let created = 0;

    for (let k = 0; k < 20; k++) {
      const workerId = String(base + k);
      const dept = departments[k % departments.length];
      const name = `${dept}-Worker-${k + 1}`;

      // create a new doc (auto-id) under users collection
      const docRef = db.collection("users").doc(); // auto id
      const data = {
        name,
        role: "worker",
        workerId,
        department: dept,
        seededAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      await docRef.set(data);
      console.log("Created worker:", workerId, name, "docId:", docRef.id);
      created++;
    }

    console.log(`Seed complete. Created ${created} workers.`);
    process.exit(0);
  } catch (err) {
    console.error("Seeding failed:", err && err.stack ? err.stack : err);
    process.exit(1);
  }
}

seedWorkers();
