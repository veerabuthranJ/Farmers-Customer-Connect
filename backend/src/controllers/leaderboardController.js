const Order = require("../models/Order");

async function leaderboard(req, res) {
  const { metric = "revenue" } = req.query;

  const groupStage = {
    _id: "$items.farmer",
    farmerId: { $first: "$items.farmer" },
    farmerName: { $first: "$items.shopName" },
    shopName: { $first: "$items.shopName" }
  };

  if (metric === "sold") {
    groupStage.totalSold = { $sum: "$items.quantity" };
  } else {
    groupStage.totalRevenue = { $sum: "$items.totalPrice" };
  }

  const sortStage = metric === "sold" ? { totalSold: -1 } : { totalRevenue: -1 };

  const rows = await Order.aggregate([
    { $match: { status: "Delivered" } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.farmer",
        farmerId: { $first: "$items.farmer" },
        shopName: { $first: "$items.shopName" },
        totalSold: { $sum: "$items.quantity" },
        totalRevenue: { $sum: "$items.totalPrice" }
      }
    },
    { $sort: sortStage },
    { $limit: 50 }
  ]);

  const ranked = rows.map((r, idx) => ({
    rank: idx + 1,
    farmerId: r.farmerId,
    shopName: r.shopName,
    totalSold: r.totalSold,
    totalRevenue: r.totalRevenue
  }));

  return res.json({ metric, items: ranked });
}

module.exports = { leaderboard };

