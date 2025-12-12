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
    res.json(issue);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * PUT /api/issues/:id
 * Update status/department/notes etc.
 * Protected by ADMIN_KEY header (set ADMIN_KEY in .env).
 */
router.put("/:id", async (req, res) => {
  try {
    const adminKey = process.env.ADMIN_KEY;
    if (adminKey) {
      const provided = (req.headers["x-admin-key"] || "").toString();
      if (!provided || provided !== adminKey) {
        return res.status(403).json({ message: "Admin key required" });
      }
    } else {
      // if no ADMIN_KEY is configured, block updates to be safe
      return res.status(403).json({ message: "Admin updates disabled (no ADMIN_KEY configured)" });
    }

    const update = req.body;
    update.updatedAt = Date.now();
    const issue = await Issue.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!issue) return res.status(404).json({ message: "Not found" });
    res.json(issue);
  } catch (err) {
    console.error("Update issue:", err);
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
