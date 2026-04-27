const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  listUsers,
  listComplaints,
  blockCustomer,
  unblockCustomer,
  blockFarmerStore,
  unblockFarmerStore
} = require("../controllers/adminController");

const router = express.Router();

router.get("/users", requireAuth, requireRole("admin"), listUsers);
router.get("/complaints", requireAuth, requireRole("admin"), listComplaints);
router.post("/customers/:id/block", requireAuth, requireRole("admin"), blockCustomer);
router.post("/customers/:id/unblock", requireAuth, requireRole("admin"), unblockCustomer);
router.post("/farmers/:id/block-store", requireAuth, requireRole("admin"), blockFarmerStore);
router.post("/farmers/:id/unblock-store", requireAuth, requireRole("admin"), unblockFarmerStore);

module.exports = router;

