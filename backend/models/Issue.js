// models/Issue.js
const mongoose = require("mongoose");

const IssueSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  category: { type: String, default: "Other" }, // e.g., Road Damage, Water Leakage, etc.
  department: { type: String, default: "Others" }, // optional derived field
  address: { type: String },
  landmark: { type: String },
  pincode: { type: String },
  area: { type: String },
  severity: { type: String, enum: ["Low", "Medium", "High", "Urgent"], default: "Low" },
  image: { type: String }, // filename stored in uploads/
  imageMimeType: { type: String },
  imageUrl: { type: String }, // computed on read if you want absolute url
  anonymous: { type: Boolean, default: false },
  userId: { type: String }, // firebase uid
  name: { type: String },
  status: { type: String, enum: ["Unresolved","In Progress","Resolved","Pending"], default: "Unresolved" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model("Issue", IssueSchema);
