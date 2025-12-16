// routes/issues.js
const express = require("express");
const router = express.Router();
const Issue = require("../models/Issue");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { body, validationResult } = require("express-validator");

// IMPORT EMAIL FUNCTION
const { sendAcknowledgementEmail } = require("../utils/email");

// Firebase Admin (for verifying worker ID tokens)
let admin;
try {
  admin = require("firebase-admin");
  // only initialize if not already initialized elsewhere
  if (!admin.apps || admin.apps.length === 0) {
    // attempt to load service account from backend root
    try {
      const serviceAccount = require("../serviceAccountKey.json");
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      console.log("Firebase Admin initialized in routes/issues.js");
    } catch (initErr) {
      // If file missing or other error, we'll still proceed but token verification will fail.
      console.warn("Firebase Admin initialization failed (serviceAccount missing or invalid). Worker token verification will not work.", initErr.message || initErr);
    }
  }
} catch (e) {
  // firebase-admin not installed — worker token verify will be disabled
  console.warn("firebase-admin not available; worker token verification disabled.");
  admin = null;
}

// Setup uploads
const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).substring(7)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE || "10485760") }, // 10MB default
});

// Map category -> department
function mapDepartment(category) {
  const c = (category || "").toLowerCase();
  if (c.includes("road") || c.includes("pothole")) return "BBMP";
  if (c.includes("water") || c.includes("leak")) return "BWSSB";
  if (c.includes("power") || c.includes("electri")) return "BESCOM";
  if (c.includes("safety") || c.includes("crime")) return "Safety";
  return "Others";
}

/**
 * POST /api/issues
 * Accepts form-data (multipart). No Firebase auth required.
 */
router.post(
  "/",
  upload.single("image"),
  [
    body("title").notEmpty().withMessage("Title required"),
    body("description").notEmpty().withMessage("Description required"),
    body("area").notEmpty().withMessage("Area required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ errors: errors.array() });

    try {
      const payload = req.body;
      const file = req.file;

      const issue = new Issue({
        title: payload.title,
        description: payload.description,
        category: payload.category || "Other",
        department: mapDepartment(payload.category),
        address: payload.address,
        landmark: payload.landmark,
        pincode: payload.pincode,
        area: payload.area,
        severity: payload.severity || "Low",
        anonymous: payload.anonymous === "true" || payload.anonymous === true,
        userId: payload.userId || undefined,
        name: payload.name || "User",
        status: "Assigned" in payload ? payload.status : "Unresolved",
      });

      if (file) {
        issue.image = file.filename;
        issue.imageMimeType = file.mimetype;
        issue.imageUrl = `${req.protocol}://${req.get("host")}/uploads/${file.filename}`;
      }

      // Save issue to DB
      await issue.save();

      /* SEND ACKNOWLEDGEMENT EMAIL (if provided) */
      try {
        const userEmail = payload.email || payload.userEmail;
        if (userEmail) {
          await sendAcknowledgementEmail(userEmail, issue);
          console.log("Acknowledgement email sent →", userEmail);
        } else {
          console.log("No user email provided → skipping acknowledgement email");
        }
      } catch (emailErr) {
        console.error("Failed to send acknowledgement email:", emailErr && (emailErr.message || emailErr));
      }

      return res.status(201).json(issue);
    } catch (err) {
      console.error("Create issue error:", err);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

/**
 * GET /api/issues
 * Public listing (for public dashboard).
 */
router.get("/", async (req, res) => {
  try {
    const { status, area, category, page = 1, limit = 100 } = req.query;
    const q = {};
    if (status) q.status = status;
    if (area) q.area = area;
    if (category) q.category = category;

    const issues = await Issue.find(q)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    const host = `${req.protocol}://${req.get("host")}`;
    const normalized = issues.map((i) => {
      if (i.image && !i.imageUrl) i.imageUrl = `${host}/uploads/${i.image}`;
      if (i.completionImage && !i.completionImageUrl) i.completionImageUrl = `${host}/uploads/${i.completionImage}`;
      return i;
    });

    res.json(normalized);
  } catch (err) {
    console.error("Fetch issues:", err);
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * GET /api/issues/user/:userId
 * Return issues belonging to userId. (No auth — public.)
 */
router.get("/user/:userId", async (req, res) => {
  const { userId } = req.params;
  try {
    const issues = await Issue.find({ userId }).sort({ createdAt: -1 }).lean();
    issues.forEach(i => {
      if (i.image && !i.imageUrl) i.imageUrl = `${req.protocol}://${req.get("host")}/uploads/${i.image}`;
      if (i.completionImage && !i.completionImageUrl) i.completionImageUrl = `${req.protocol}://${req.get("host")}/uploads/${i.completionImage}`;
    });
    res.json(issues);
  } catch (err) {
    console.error("Fetch user tickets:", err);
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * GET /api/issues/:id
 */
router.get("/:id", async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id).lean();
    if (!issue) return res.status(404).json({ message: "Not found" });
    if (issue.image && !issue.imageUrl) issue.imageUrl = `${req.protocol}://${req.get("host")}/uploads/${issue.image}`;
    if (issue.completionImage && !issue.completionImageUrl) issue.completionImageUrl = `${req.protocol}://${req.get("host")}/uploads/${issue.completionImage}`;
    res.json(issue);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * PUT /api/issues/:id
 * Update status/department/notes etc.
 * Allows:
 *  - Admin updates when x-admin-key matches ADMIN_KEY
 *  - Assigned worker updates when Authorization: Bearer <firebase idToken> is provided and token uid === issue.assignedWorkerId
 * Accepts multipart/form-data with "completionImage" field (for worker uploads).
 */
router.put("/:id", upload.single("completionImage"), async (req, res) => {
  try {
    const adminKey = process.env.ADMIN_KEY;
    const providedKey = (req.headers["x-admin-key"] || "").toString();
    const isAdminRequest = adminKey && providedKey && providedKey === adminKey;

    // Load the current issue so we can check assignedWorkerId and validate fields
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Not found" });

    // verify firebase token if present
    let decodedToken = null;
    const authHeader = (req.headers.authorization || "").toString();
    if (authHeader.startsWith("Bearer ") && admin) {
      const idToken = authHeader.split(" ")[1];
      try {
        decodedToken = await admin.auth().verifyIdToken(idToken);
      } catch (err) {
        // token invalid or verification failed
        decodedToken = null;
      }
    }

    const isAssignedWorker = !!(decodedToken && ((issue.assignedWorkerId && decodedToken.uid === issue.assignedWorkerId) || (issue.assignedWorkerId && decodedToken.uid === String(issue.assignedWorkerId))));

    if (!isAdminRequest && !isAssignedWorker) {
      return res.status(403).json({ message: "Not authorized to update this issue" });
    }

    // Build update object
    // - If admin: allow arbitrary fields from JSON body
    // - If worker: allow only permitted fields and file upload
    const update = {};
    const file = req.file;

    if (isAdminRequest) {
      // allow admin to update any field passed in req.body
      Object.assign(update, req.body);
      update.updatedAt = Date.now();

      // If admin sent a multipart file under completionImage, handle it (rare)
      if (file) {
        update.completionImage = file.filename;
        update.completionImageMimeType = file.mimetype;
        update.completionImageUrl = `${req.protocol}://${req.get("host")}/uploads/${file.filename}`;
      }

      // convert some common string boolean fields
      if (typeof update.anonymous === "string") update.anonymous = update.anonymous === "true";
    } else {
      // worker update — only allow specific fields (status changes, completedBy, rejectedBy)
      const allowed = ["status", "completedBy", "completedByName", "rejectedBy", "rejectedByName", "notes"];
      for (const k of allowed) {
        if (Object.prototype.hasOwnProperty.call(req.body, k)) {
          update[k] = req.body[k];
        }
      }
      update.updatedAt = Date.now();

      // handle completion image if present (required for Completed)
      if (file) {
        update.completionImage = file.filename;
        update.completionImageMimeType = file.mimetype;
        update.completionImageUrl = `${req.protocol}://${req.get("host")}/uploads/${file.filename}`;
      }
    }

    // If status present and equals 'Completed', set completedAt
    if (update.status && update.status.toString().toLowerCase() === "completed") {
      update.completedAt = Date.now();
    }

    // Perform update
    const updated = await Issue.findByIdAndUpdate(req.params.id, update, { new: true });

    // respond with normalized URLs
    const host = `${req.protocol}://${req.get("host")}`;
    if (updated.image && !updated.imageUrl) updated.imageUrl = `${host}/uploads/${updated.image}`;
    if (updated.completionImage && !updated.completionImageUrl) updated.completionImageUrl = `${host}/uploads/${updated.completionImage}`;

    res.json(updated);
  } catch (err) {
    console.error("Update issue:", err && (err.stack || err));
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * GET /api/issues/stats/summary
 */
router.get("/stats/summary", async (req, res) => {
  try {
    const statusAgg = await Issue.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]);

    const areaAgg = await Issue.aggregate([
      { $group: { _id: "$area", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 50 },
    ]);

    const deptAgg = await Issue.aggregate([
      { $group: { _id: "$department", count: { $sum: 1 } } }
    ]);

    res.json({
      status: statusAgg,
      area: areaAgg,
      department: deptAgg,
    });
  } catch (err) {
    console.error("Stats:", err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
