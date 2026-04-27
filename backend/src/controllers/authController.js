const User = require("../models/User");
const { ROLES } = require("../config/constants");
const { signAccessToken } = require("../utils/token");

function publicUser(u) {
  return {
    id: u._id,
    role: u.role,
    name: u.name,
    shopName: u.shopName,
    phone: u.phone,
    address: u.address,
    isBlocked: u.isBlocked,
    storeBlocked: u.storeBlocked
  };
}

async function register(req, res) {
  const { role, name, shopName, phone, address, password } = req.body || {};

  if (![ROLES.FARMER, ROLES.CUSTOMER].includes(role)) {
    return res.status(400).json({ message: "Invalid role for registration" });
  }
  if (!name || !phone || !address || !password) {
    return res.status(400).json({ message: "Missing required fields" });
  }
  if (role === ROLES.FARMER && !shopName) {
    return res.status(400).json({ message: "Shop name is required for farmers" });
  }

  const existing = await User.findOne({ role, phone });
  if (existing) return res.status(409).json({ message: "Account already exists for this phone + role" });

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    role,
    name,
    shopName: role === ROLES.FARMER ? shopName : undefined,
    phone,
    address,
    passwordHash
  });

  const token = signAccessToken(user);
  return res.status(201).json({ token, user: publicUser(user) });
}

async function login(req, res) {
  const { role, phone, password, name } = req.body || {};
  if (!role) return res.status(400).json({ message: "Role is required" });

  if (role === ROLES.ADMIN) {
    const adminName = process.env.ADMIN_SEED_NAME || "admin";
    const adminPassword = process.env.ADMIN_SEED_PASSWORD || "admin123";
    if (!name || !password) return res.status(400).json({ message: "Missing admin credentials" });
    if (name !== adminName || password !== adminPassword) {
      return res.status(401).json({ message: "Invalid admin credentials" });
    }

    const pseudoAdmin = { _id: "admin", role: ROLES.ADMIN, name: adminName };
    const token = signAccessToken(pseudoAdmin);
    return res.json({ token, user: { id: "admin", role: ROLES.ADMIN, name: adminName } });
  }

  if (![ROLES.FARMER, ROLES.CUSTOMER].includes(role)) {
    return res.status(400).json({ message: "Invalid role for login" });
  }
  if (!phone || !password) return res.status(400).json({ message: "Phone and password are required" });

  const user = await User.findOne({ role, phone });
  if (!user) return res.status(401).json({ message: "Invalid credentials" });
  if (user.isBlocked) return res.status(403).json({ message: "Account is blocked" });

  const ok = await user.verifyPassword(password);
  if (!ok) return res.status(401).json({ message: "Invalid credentials" });

  const token = signAccessToken(user);
  return res.json({ token, user: publicUser(user) });
}

module.exports = { register, login };

