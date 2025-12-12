// backend/scripts/debugSA.js
try {
  const serviceAccount = require("../serviceAccountKey.json");
  console.log("Loaded serviceAccount file. client_email:", serviceAccount.client_email ? serviceAccount.client_email : "<missing client_email>");
  console.log("Has private_key:", !!serviceAccount.private_key);
} catch (err) {
  console.error("Failed to load service account JSON file:", err.message);
  process.exit(1);
}
