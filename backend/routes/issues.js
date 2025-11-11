// routes/issues.js
const express = require("express");
const router = express.Router();
const Issue = require("../models/Issue");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { verifyFirebase, requireAuth, requireAdmin } = require("../middleware/verifyFirebase");
const { body, validationResult } = require("express-validator");

// setup uploads
const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, UPLOAD_DIR); },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE || "10485760") }, // 10MB default
});

// map category -> department (simple heuristic)
function mapDepartment(category) {
  const c = (category || "").toLowerCase();
  if (c.includes("road") || c.includes("pothole")) return "BBMP";
  if (c.includes("water") || c.includes("leak")) return "BWSSB";
  if (c.includes("power") || c.includes("electric")) return "BESCOM";
  if (c.includes("safety") || c.includes("crime")) return "Safety";
  return "Others";
}

/**
 * POST /api/issues
 * Accepts form-data (multipart). Optional auth token in Authorization header.
 */
router.post(
  "/",
  verifyFirebase,
  upload.single("image"),
  [
    body("title").notEmpty().withMessage("Title required"),
    body("description").notEmpty().withMessage("Description required"),
    body("area").notEmpty().withMessage("Area required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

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
        userId: payload.userId || (req.user ? req.user.uid : undefined) || undefined,
        name: payload.name || (req.user ? req.user.name : "User"),
      });

      if (file) {
        issue.image = file.filename;
        issue.imageMimeType = file.mimetype;
        // optionally store full url:
        issue.imageUrl = `${req.protocol}://${req.get("host")}/uploads/${file.filename}`;
      }

      await issue.save();
      return res.status(201).json(issue);
    } catch (err) {
      console.error("Create issue error:", err);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

/**
 * GET /api/issues
 * Public listing (for public dashboard). Optionally query params: status, area, category, limit, page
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

    // compute imageUrl if not present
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
 * Return issues belonging to userId. Auth required OR public if anonymous
 */
router.get("/user/:userId", verifyFirebase, async (req, res) => {
  const { userId } = req.params;
  try {
    // If requester is not admin, ensure they request their own data
    if (!req.user) return res.status(401).json({ message: "Authentication required" });
    if (req.user.uid !== userId && req.user.role !== "admin")
      return res.status(403).json({ message: "Forbidden" });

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
 * Update status/department/notes etc. Admin only.
 */
router.put("/:id", verifyFirebase, requireAuth, async (req, res) => {
  try {
    // only admins and maybe the original reporter can change certain fields
    if (!req.user) return res.status(401).json({ message: "Authentication required" });
    if (req.user.role !== "admin") {
      // allow reporters to edit only if still unresolved (optional)
      return res.status(403).json({ message: "Admin required to update issue" });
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
 * GET /api/issues/stats
 * Returns aggregated counts for dashboards (area, status, department)
 */
router.get("/stats/summary", async (req, res) => {
  try {
    const pipeline = [
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ];
    const statusAgg = await Issue.aggregate(pipeline);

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
      department: deptAgg
    });
  } catch (err) {
    console.error("Stats:", err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
