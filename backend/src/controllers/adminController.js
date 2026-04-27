const User = require("../models/User");
const Complaint = require("../models/Complaint");

async function listUsers(req, res) {
  const items = await User.find({})
    .select("role name shopName phone address isBlocked storeBlocked createdAt")
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ items });
}

async function listComplaints(req, res) {
  const items = await Complaint.find({})
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  return res.json({ items });
}

async function blockCustomer(req, res) {
  const { id } = req.params;
  await User.updateOne({ _id: id, role: "customer" }, { $set: { isBlocked: true } });
  return res.json({ ok: true });
}

async function unblockCustomer(req, res) {
  const { id } = req.params;
  await User.updateOne({ _id: id, role: "customer" }, { $set: { isBlocked: false } });
  return res.json({ ok: true });
}

async function blockFarmerStore(req, res) {
  const { id } = req.params;
  await User.updateOne({ _id: id, role: "farmer" }, { $set: { storeBlocked: true } });
  return res.json({ ok: true });
}

async function unblockFarmerStore(req, res) {
  const { id } = req.params;
  await User.updateOne({ _id: id, role: "farmer" }, { $set: { storeBlocked: false } });
  return res.json({ ok: true });
}

module.exports = {
  listUsers,
  listComplaints,
  blockCustomer,
  unblockCustomer,
  blockFarmerStore,
  unblockFarmerStore
};

