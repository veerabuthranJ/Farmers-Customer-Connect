const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const Notification = require("../models/Notification");
const User = require("../models/User");

async function placeOrder(req, res) {
  const customerId = req.user._id;
  const { productId, quantity } = req.body || {};
  if (!productId || !quantity) return res.status(400).json({ message: "productId and quantity are required" });

  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) return res.status(400).json({ message: "Invalid quantity" });

  const customer = await User.findById(customerId).lean();
  if (!customer) return res.status(404).json({ message: "Customer not found" });

  const product = await Product.findById(productId).lean();
  if (!product) return res.status(404).json({ message: "Product not found" });

  const farmer = await User.findById(product.farmer).lean();
  if (!farmer) return res.status(404).json({ message: "Farmer not found" });
  if (farmer.storeBlocked) return res.status(403).json({ message: "This store is blocked" });

  if (product.quantity < qty) return res.status(400).json({ message: "Insufficient stock" });

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const updated = await Product.findOneAndUpdate(
      { _id: productId, quantity: { $gte: qty } },
      { $inc: { quantity: -qty } },
      { new: true, session }
    );
    if (!updated) throw Object.assign(new Error("Insufficient stock"), { statusCode: 400 });

    const totalPrice = qty * product.price;
    const order = await Order.create(
      [
        {
          customer: customerId,
          customerSnapshot: { name: customer.name, phone: customer.phone, address: customer.address },
          items: [
            {
              product: product._id,
              farmer: product.farmer,
              shopName: product.shopName,
              productName: product.name,
              unitPrice: product.price,
              quantity: qty,
              totalPrice
            }
          ],
          status: "Placed"
        }
      ],
      { session }
    );

    await Notification.create(
      [
        {
          user: product.farmer,
          type: "order",
          title: "New order placed",
          body: `${customer.name} placed an order for ${qty} × ${product.name}`,
          relatedOrder: order[0]._id
        }
      ],
      { session }
    );

    await session.commitTransaction();
    return res.status(201).json({ order: order[0] });
  } catch (e) {
    await session.abortTransaction();
    const status = e.statusCode || 500;
    return res.status(status).json({ message: e.message || "Failed to place order" });
  } finally {
    session.endSession();
  }
}

async function listMyOrders(req, res) {
  const customerId = req.user._id;
  const items = await Order.find({ customer: customerId }).sort({ createdAt: -1 }).lean();
  return res.json({ items });
}

async function listOrdersForFarmer(req, res) {
  const farmerId = req.user._id;
  const items = await Order.find({ "items.farmer": farmerId }).sort({ createdAt: -1 }).lean();
  return res.json({ items });
}

async function markDelivered(req, res) {
  const farmerId = req.user._id;
  const { id } = req.params;

  const order = await Order.findOne({ _id: id, "items.farmer": farmerId });
  if (!order) return res.status(404).json({ message: "Order not found" });

  order.status = "Delivered";
  await order.save();

  await Notification.create({
    user: order.customer,
    type: "order",
    title: "Order delivered",
    body: `Your order ${String(order._id).slice(-6)} was marked Delivered`,
    relatedOrder: order._id
  });

  return res.json({ order });
}

module.exports = { placeOrder, listMyOrders, listOrdersForFarmer, markDelivered };

