require("dotenv").config();

const name = process.env.ADMIN_SEED_NAME || "admin";
const password = process.env.ADMIN_SEED_PASSWORD || "admin123";

console.log("Admin login is environment-based (no DB record).");
console.log(`ADMIN_SEED_NAME=${name}`);
console.log(`ADMIN_SEED_PASSWORD=${password}`);

