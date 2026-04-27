const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    shopName: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    quantity: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);

