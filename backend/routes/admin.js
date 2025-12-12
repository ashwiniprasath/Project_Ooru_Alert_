const express = require("express");
const router = express.Router();
const Issue = require("../models/Issue");

/**
 * ADMIN KEY CHECK
 */
function requireAdminKey(req, res, next) {
  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) {
    return res.status(403).json({ message: "Admin endpoints disabled (no ADMIN_KEY configured)" });
  }
  const provided = (req.headers["x-admin-key"] || "").toString();
  if (!provided || provided !== adminKey) {
    return res.status(403).json({ message: "Invalid admin key" });
  }
  next();
}

/**
 * GET ALL ISSUES
 */
router.get("/issues", requireAdminKey, async (req, res) => {
  try {
    const issues = await Issue.find({}).sort({ createdAt: -1 }).lean();

    const host = `${req.protocol}://${req.get("host")}`;
    issues.forEach(i => {
      if (i.image && !i.imageUrl) {
        i.imageUrl = `${host}/uploads/${i.image}`;
      }
    });

    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * UPDATE ISSUE (STATUS, DEPARTMENT, NOTES)
 */
router.put("/issues/:id", requireAdminKey, async (req, res) => {
  try {
    const update = req.body || {};
    update.updatedAt = new Date();

    const issue = await Issue.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!issue) return res.status(404).json({ message: "Not found" });

    res.json(issue);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * ⭐ FIXED ASSIGN WORKER ROUTE ⭐
 * Accepts ANY valid workerId (your static IDs)
 * DOES NOT require Worker collection
 */
router.post("/issues/:id/assign", requireAdminKey, async (req, res) => {
  try {
    const issueId = req.params.id;
    const { workerId } = req.body;

    if (!workerId) {
      return res.status(400).json({ message: "workerId missing" });
    }

    // Directly update issue without checking Worker DB
    const updatedIssue = await Issue.findByIdAndUpdate(
      issueId,
      {
        assignedWorkerId: workerId,
        assignedAt: new Date(),
        status: "Assigned"
      },
      { new: true }
    );

    if (!updatedIssue) {
      return res.status(404).json({ message: "Issue not found" });
    }

    return res.json({
      message: "Worker assigned successfully",
      issue: updatedIssue
    });
  } catch (err) {
    console.error("Assign worker error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

/**
 * DELETE ISSUE
 */
router.delete("/issues/:id", requireAdminKey, async (req, res) => {
  try {
    const issue = await Issue.findByIdAndDelete(req.params.id);
    if (!issue) return res.status(404).json({ message: "Not found" });

    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * ADMIN STATS
 */
router.get("/stats", requireAdminKey, async (req, res) => {
  try {
    const statusAgg = await Issue.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]);

    const areaAgg = await Issue.aggregate([
      { $group: { _id: "$area", count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const deptAgg = await Issue.aggregate([
      { $match: { department: { $ne: "Others" } } },
      { $group: { _id: "$department", count: { $sum: 1 } } }
    ]);

    res.json({ status: statusAgg, area: areaAgg, department: deptAgg });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
