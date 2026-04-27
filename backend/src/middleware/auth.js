const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { ROLES } = require("../config/constants");

function extractToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice("Bearer ".length);
  return null;
}

async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return res.status(401).json({ message: "Missing token" });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.sub === "admin") {
      req.user = { id: "admin", _id: "admin", role: ROLES.ADMIN, name: payload.name || "admin" };
      return next();
    }
    const user = await User.findById(payload.sub).lean();
    if (!user) return res.status(401).json({ message: "Invalid token" });
    if (user.isBlocked) return res.status(403).json({ message: "Account is blocked" });

    req.user = user;
    return next();
  } catch (e) {
    return res.status(401).json({ message: "Unauthorized" });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!roles.includes(req.user.role)) return res.status(403).json({ message: "Forbidden" });
    return next();
  };
}

module.exports = { requireAuth, requireRole };

