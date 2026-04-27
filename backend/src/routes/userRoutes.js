const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { me, listNotifications, markNotificationRead } = require("../controllers/userController");

const router = express.Router();

router.get("/me", requireAuth, me);
router.get("/notifications", requireAuth, listNotifications);
router.post("/notifications/:id/read", requireAuth, markNotificationRead);

module.exports = router;

