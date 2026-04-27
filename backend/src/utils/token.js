const jwt = require("jsonwebtoken");

function signAccessToken(user) {
  const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
  return jwt.sign(
    { role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { subject: String(user._id), expiresIn }
  );
}

module.exports = { signAccessToken };

