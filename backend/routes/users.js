const express = require("express");
const router = express.Router();
const Worker = require("../models/Worker");

// Return ALL workers
router.get("/", async (req, res) => {
  try {
    const role = req.query.role;
    if (role === "worker") {
      const workers = await Worker.find({}, { name: 1, email: 1 }).lean();
      return res.json(workers);
    }

    return res.status(404).json({ message: "Not Found" });
  } catch (err) {
    console.error("GET /api/users error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
