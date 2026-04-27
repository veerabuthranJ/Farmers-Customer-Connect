const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { upload } = require("../middleware/upload");
const { addProduct, listAll, listGroupedByShop, listMine, deleteMine } = require("../controllers/productController");

const router = express.Router();

router.get("/", listAll);
router.get("/grouped", listGroupedByShop);

router.get("/mine", requireAuth, requireRole("farmer"), listMine);
router.post("/", requireAuth, requireRole("farmer"), upload.single("image"), addProduct);
router.delete("/:id", requireAuth, requireRole("farmer"), deleteMine);

module.exports = router;

