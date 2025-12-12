// models/Issue.js
const mongoose = require("mongoose");

const IssueSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  category: { type: String, default: "Other" },
  department: { type: String, default: "Others" },
  address: { type: String },
  landmark: { type: String },
  pincode: { type: String },
  area: { type: String },
  severity: { type: String, enum: ["Low", "Medium", "High", "Urgent"], default: "Low" },
  image: { type: String },
  imageMimeType: { type: String },
  imageUrl: { type: String },

  anonymous: { type: Boolean, default: false },
  userId: { type: String },
  name: { type: String },

  status: {
    type: String,
    enum: ["Unresolved", "In Progress", "Resolved", "Pending", "Assigned"],
    default: "Unresolved"
  },

  // ⭐ NEW FIELDS WE NEED FOR WORKER INFO ⭐
  assignedWorkerId: { type: mongoose.Schema.Types.ObjectId, ref: "Worker", default: null },
  assignedWorkerName: { type: String, default: null },
  assignedWorkerEmail: { type: String, default: null },
  assignedAt: { type: Date, default: null },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model("Issue", IssueSchema);
