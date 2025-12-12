// server.js
require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const cors = require("cors");
const path = require("path");

const issuesRouter = require("./routes/issues");
const adminRouter = require("./routes/admin");

const app = express();
const PORT = process.env.PORT || 5000;

/**
 * Security headers
 */
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

/**
 * CORS configuration
 * - Allow your dev frontends
 * - Allow the x-admin-key custom header so browser preflight succeeds
 */
const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:3000",
];

const FRONTEND_ORIGIN = (process.env.FRONTEND_ORIGIN && ALLOWED_ORIGINS.includes(process.env.FRONTEND_ORIGIN))
  ? process.env.FRONTEND_ORIGIN
  : null;

const corsOptions = {
  origin: function (origin, callback) {
    // allow requests with no origin (like Postman, mobile apps, server-to-server)
    if (!origin) return callback(null, true);

    // optionally allow a single origin from env
    if (FRONTEND_ORIGIN && origin === FRONTEND_ORIGIN) return callback(null, true);

    if (ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("CORS policy: Origin not allowed: " + origin));
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept", "x-admin-key"],
  exposedHeaders: ["Content-Type", "Authorization", "x-admin-key"],
  credentials: true,
};

// Use CORS
app.use(cors(corsOptions));
// Ensure preflight responses use same options
app.options("*", cors(corsOptions));

/**
 * Body parsers
 * Place after CORS but before route handlers
 */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * Rate limiting
 */
app.use(rateLimit({ windowMs: 60 * 1000, max: 120 }));
app.use("/api/users", require("./routes/users"));

/**
 * Serve uploads folder
 */
app.use("/uploads", express.static(path.resolve(process.env.UPLOAD_DIR || "./uploads")));

/**
 * Connect to MongoDB
 */
mongoose
  .connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("MongoDB connected"))
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

/**
 * Routes
 */
app.use("/api/issues", issuesRouter);
app.use("/api/admin", adminRouter);

/**
 * 404 fallback
 */
app.use((req, res) => res.status(404).json({ message: "Not Found" }));

/**
 * Error handler (include CORS origin errors here so browser sees a clean response)
 */
app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith("CORS policy: Origin not allowed")) {
    return res.status(403).json({ message: err.message });
  }
  console.error("Unhandled server error:", err);
  res.status(500).json({ message: "Server error" });
});

/**
 * Start server
 */
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
