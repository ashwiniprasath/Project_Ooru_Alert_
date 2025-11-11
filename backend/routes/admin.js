// routes/admin.js
const express = require("express");
const router = express.Router();
const Issue = require("../models/Issue");
const { verifyFirebase, requireAdmin } = require("../middleware/verifyFirebase");

// attach verifyFirebase first in server and use requireAdmin here
router.use(verifyFirebase);

router.get("/issues", requireAdmin, async (req, res) => {
  try {
    const issues = await Issue.find().sort({ createdAt: -1 });
    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
