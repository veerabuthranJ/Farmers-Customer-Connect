const Product = require("../models/Product");
const User = require("../models/User");

function buildImageUrl(req, filename) {
  if (!filename) return null;
  const base = `${req.protocol}://${req.get("host")}`;
  return `${base}/uploads/${filename}`;
}

async function addProduct(req, res) {
  const farmerId = req.user._id;
  const farmer = await User.findById(farmerId).lean();
  if (!farmer) return res.status(404).json({ message: "Farmer not found" });
  if (farmer.storeBlocked) return res.status(403).json({ message: "Store is blocked by admin" });

  const { name, quantity, price } = req.body || {};
  if (!name || quantity == null || price == null) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  const imageUrl = req.file ? buildImageUrl(req, req.file.filename) : undefined;

  const product = await Product.create({
    farmer: farmerId,
    shopName: farmer.shopName,
    name,
    quantity: Number(quantity),
    price: Number(price),
    imageUrl
  });

  return res.status(201).json({ product });
}

async function listAll(req, res) {
  const { q, minPrice, maxPrice, page = 1, limit = 50 } = req.query;

  const filter = {};
  if (q) filter.name = { $regex: String(q), $options: "i" };
  if (minPrice != null || maxPrice != null) {
    filter.price = {};
    if (minPrice != null) filter.price.$gte = Number(minPrice);
    if (maxPrice != null) filter.price.$lte = Number(maxPrice);
  }

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(100, Math.max(1, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Product.find(filter).sort({ shopName: 1, createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Product.countDocuments(filter)
  ]);

  return res.json({ items, page: pageNum, limit: limitNum, total });
}

async function listGroupedByShop(req, res) {
  const { q } = req.query;
  const filter = {};
  if (q) filter.name = { $regex: String(q), $options: "i" };

  const products = await Product.find(filter).sort({ shopName: 1, createdAt: -1 }).lean();
  const grouped = {};
  for (const p of products) {
    if (!grouped[p.shopName]) grouped[p.shopName] = [];
    grouped[p.shopName].push(p);
  }
  return res.json({ grouped });
}

async function listMine(req, res) {
  const farmerId = req.user._id;
  const items = await Product.find({ farmer: farmerId }).sort({ createdAt: -1 }).lean();
  return res.json({ items });
}

async function deleteMine(req, res) {
  const farmerId = req.user._id;
  const { id } = req.params;

  const deleted = await Product.findOneAndDelete({ _id: id, farmer: farmerId });
  if (!deleted) return res.status(404).json({ message: "Product not found" });

  return res.json({ ok: true, message: "Product deleted" });
}

module.exports = { addProduct, listAll, listGroupedByShop, listMine, deleteMine };

