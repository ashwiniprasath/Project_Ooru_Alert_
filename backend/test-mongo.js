// test-mongo.js
require('dotenv').config();
const mongoose = require('mongoose');

async function test() {
  console.log("Trying to connect to:", process.env.MONGODB_URI ? process.env.MONGODB_URI.slice(0,80)+'...' : 'NO_URI');
  try {
    await mongoose.connect(process.env.MONGODB_URI, { useNewUrlParser:true, useUnifiedTopology:true });
    console.log("✅ MongoDB connected successfully");
    await mongoose.connection.close();
  } catch (err) {
    console.error("❌ MongoDB connect failed:", err.message || err);
    process.exit(1);
  }
}
test();
