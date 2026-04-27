const mongoose = require("mongoose");

const complaintMessageSchema = new mongoose.Schema(
  {
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    message: { type: String, required: true, trim: true },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    assignedToFarmer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    status: {
      type: String,
      enum: ["Pending", "ResolvedByFarmer", "Resolved", "NotResolved"],
      default: "Pending",
      index: true
    },
    messages: { type: [complaintMessageSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Complaint", complaintSchema);

