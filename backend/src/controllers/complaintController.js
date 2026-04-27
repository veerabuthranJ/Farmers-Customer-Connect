const Complaint = require("../models/Complaint");
const Order = require("../models/Order");
const Notification = require("../models/Notification");
const { ROLES } = require("../config/constants");

async function createComplaint(req, res) {
  const { orderId, message } = req.body || {};
  if (!message) return res.status(400).json({ message: "Message is required" });

  let assignedToFarmer;
  let order;

  if (orderId) {
    order = await Order.findById(orderId).lean();
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (req.user.role === ROLES.CUSTOMER && String(order.customer) !== String(req.user._id)) {
      return res.status(403).json({ message: "You can only complain about your own orders" });
    }

    assignedToFarmer = order.items?.[0]?.farmer;
  }

  const complaint = await Complaint.create({
    createdBy: req.user._id,
    assignedToFarmer,
    order: orderId || undefined,
    status: "Pending",
    messages: [{ fromUser: req.user._id, message }]
  });

  if (req.user.role === ROLES.CUSTOMER && assignedToFarmer) {
    await Notification.create({
      user: assignedToFarmer,
      type: "complaint",
      title: "New complaint raised",
      body: `A customer raised a complaint${orderId ? ` on order ${String(orderId).slice(-6)}` : ""}.`,
      relatedComplaint: complaint._id,
      relatedOrder: orderId || undefined
    });
  }

  return res.status(201).json({ complaint });
}

async function listMyComplaints(req, res) {
  const filter = { createdBy: req.user._id };
  const items = await Complaint.find(filter).sort({ createdAt: -1 }).lean();
  return res.json({ items });
}

async function listAssignedComplaints(req, res) {
  const filter = { assignedToFarmer: req.user._id };
  const items = await Complaint.find(filter).sort({ createdAt: -1 }).lean();
  return res.json({ items });
}

async function addMessage(req, res) {
  const { id } = req.params;
  const { message } = req.body || {};
  if (!message) return res.status(400).json({ message: "Message is required" });

  const complaint = await Complaint.findById(id);
  if (!complaint) return res.status(404).json({ message: "Complaint not found" });

  const isCreator = String(complaint.createdBy) === String(req.user._id);
  const isAssignee = complaint.assignedToFarmer && String(complaint.assignedToFarmer) === String(req.user._id);
  if (!isCreator && !isAssignee) return res.status(403).json({ message: "Forbidden" });

  complaint.messages.push({ fromUser: req.user._id, message });
  await complaint.save();

  if (isAssignee) {
    await Notification.create({
      user: complaint.createdBy,
      type: "complaint",
      title: "Farmer replied to complaint",
      body: "You received a response to your complaint.",
      relatedComplaint: complaint._id,
      relatedOrder: complaint.order
    });
  } else if (complaint.assignedToFarmer) {
    await Notification.create({
      user: complaint.assignedToFarmer,
      type: "complaint",
      title: "Customer updated complaint",
      body: "A customer added a message to a complaint.",
      relatedComplaint: complaint._id,
      relatedOrder: complaint.order
    });
  }

  return res.json({ complaint });
}

async function farmerMarkResolved(req, res) {
  const { id } = req.params;
  const complaint = await Complaint.findById(id);
  if (!complaint) return res.status(404).json({ message: "Complaint not found" });
  if (!complaint.assignedToFarmer || String(complaint.assignedToFarmer) !== String(req.user._id)) {
    return res.status(403).json({ message: "Only assigned farmer can resolve" });
  }

  complaint.status = "ResolvedByFarmer";
  await complaint.save();

  await Notification.create({
    user: complaint.createdBy,
    type: "complaint",
    title: "Complaint marked resolved",
    body: "Farmer marked the complaint as resolved. Please confirm.",
    relatedComplaint: complaint._id,
    relatedOrder: complaint.order
  });

  return res.json({ complaint });
}

async function customerConfirmResolution(req, res) {
  const { id } = req.params;
  const { resolved } = req.body || {};

  const complaint = await Complaint.findById(id);
  if (!complaint) return res.status(404).json({ message: "Complaint not found" });
  if (String(complaint.createdBy) !== String(req.user._id)) {
    return res.status(403).json({ message: "Only complaint creator can confirm" });
  }

  complaint.status = resolved ? "Resolved" : "NotResolved";
  await complaint.save();

  if (complaint.assignedToFarmer) {
    await Notification.create({
      user: complaint.assignedToFarmer,
      type: "complaint",
      title: resolved ? "Complaint resolved" : "Complaint not resolved",
      body: resolved ? "Customer confirmed resolution." : "Customer reported not resolved.",
      relatedComplaint: complaint._id,
      relatedOrder: complaint.order
    });
  }

  return res.json({ complaint });
}

module.exports = {
  createComplaint,
  listMyComplaints,
  listAssignedComplaints,
  addMessage,
  farmerMarkResolved,
  customerConfirmResolution
};

