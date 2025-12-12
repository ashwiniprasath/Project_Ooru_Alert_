// models/Worker.js
const mongoose = require("mongoose");

const WorkerSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true 
  },

  email: { 
    type: String, 
    required: true,
    lowercase: true,
    trim: true
  },

  // Optional fields (add later if you want)
  phone: { type: String },
  area: { type: String }, // e.g., Indiranagar, Whitefield
  role: { type: String, default: "worker" }, // useful for permissions
}, 
{ timestamps: true }
);

module.exports = mongoose.model("Worker", WorkerSchema);
