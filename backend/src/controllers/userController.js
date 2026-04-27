const Notification = require("../models/Notification");
const User = require("../models/User");

async function me(req, res) {
  if (req.user.role === "admin") {
    return res.json({ id: "admin", role: "admin", name: req.user.name || "admin" });
  }
  const user = await User.findById(req.user._id).lean();
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.json({
    id: user._id,
    role: user.role,
    name: user.name,
    shopName: user.shopName,
    phone: user.phone,
    address: user.address,
    isBlocked: user.isBlocked,
    storeBlocked: user.storeBlocked
  });
}

async function listNotifications(req, res) {
  if (req.user.role === "admin") return res.json({ items: [] });
  const items = await Notification.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  return res.json({ items });
}

async function markNotificationRead(req, res) {
  if (req.user.role === "admin") return res.json({ ok: true });
  const { id } = req.params;
  await Notification.updateOne({ _id: id, user: req.user._id }, { $set: { isRead: true } });
  return res.json({ ok: true });
}

module.exports = { me, listNotifications, markNotificationRead };

