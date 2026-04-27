const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { placeOrder, listMyOrders, listOrdersForFarmer, markDelivered } = require("../controllers/orderController");

const router = express.Router();

router.post("/", requireAuth, requireRole("customer"), placeOrder);
router.get("/mine", requireAuth, requireRole("customer"), listMyOrders);
router.get("/for-farmer", requireAuth, requireRole("farmer"), listOrdersForFarmer);
router.post("/:id/delivered", requireAuth, requireRole("farmer"), markDelivered);

module.exports = router;

