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
const { verifyFirebase } = require("./middleware/verifyFirebase");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  helmet({
    // allow images and other static resources to be requested cross-origin
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// allow these dev origins (add production origins later)
const ALLOWED_ORIGINS = [
  "http://localhost:5173", // Vite dev server
  "http://localhost:3000", // CRA dev server (if you use)
  "http://127.0.0.1:5173",
  "http://127.0.0.1:3000"
];

app.use(cors({
  origin: function(origin, callback) {
    // allow requests with no origin like mobile apps or curl/postman
    if (!origin) return callback(null, true);
    if (ALLOWED_ORIGINS.indexOf(origin) !== -1) {
      return callback(null, true);
    }
    // block other origins
    return callback(new Error("CORS policy: Origin not allowed: " + origin));
  },
  methods: ["GET","POST","PUT","DELETE","OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  credentials: true,
  preflightContinue: false,
  optionsSuccessStatus: 204
}));

// ensure preflight responses are handled
app.options("*", cors());

app.use(rateLimit({ windowMs: 60*1000, max: 120 }));

// serve uploads folder
app.use("/uploads", express.static(path.resolve(process.env.UPLOAD_DIR || "./uploads")));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true, useUnifiedTopology: true
})
.then(() => console.log("MongoDB connected"))
.catch(err => {
  console.error("MongoDB connection error:", err);
  process.exit(1);
});

// public routes
app.use("/api/issues", issuesRouter);

// admin routes
app.use("/api/admin", adminRouter);

// catch-all
app.use((req, res) => res.status(404).json({ message: "Not Found" }));

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
