const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  createComplaint,
  listMyComplaints,
  listAssignedComplaints,
  addMessage,
  farmerMarkResolved,
  customerConfirmResolution
} = require("../controllers/complaintController");

const router = express.Router();

router.post("/", requireAuth, requireRole("customer", "farmer"), createComplaint);
router.get("/mine", requireAuth, requireRole("customer", "farmer"), listMyComplaints);
router.get("/assigned", requireAuth, requireRole("farmer"), listAssignedComplaints);
router.post("/:id/messages", requireAuth, requireRole("customer", "farmer"), addMessage);
router.post("/:id/farmer-resolve", requireAuth, requireRole("farmer"), farmerMarkResolved);
router.post("/:id/customer-confirm", requireAuth, requireRole("customer"), customerConfirmResolution);

module.exports = router;

