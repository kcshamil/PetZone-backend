const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema({
  productId:   { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
  productName: { type: String, required: true },
  brand:       { type: String, default: "" },
  price:       { type: Number, required: true },
  quantity:    { type: Number, required: true },
  image:       { type: String, default: null },
  itemTotal:   { type: Number, required: true },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderNumber:  { type: String, required: true, unique: true },
  stripeSessionId: { type: String, required: true, unique: true },

  // User identification — we store email from Stripe session (no auth required)
  customerEmail: { type: String, default: "" },
  userId:        { type: String, default: "" }, // sessionStorage token subject if available

  items:    { type: [orderItemSchema], required: true },

  subtotal: { type: Number, required: true },
  shipping: { type: Number, required: true },
  tax:      { type: Number, required: true },
  total:    { type: Number, required: true },

  status: {
    type: String,
    enum: ["confirmed", "processing", "shipped", "delivered", "cancelled"],
    default: "confirmed",
  },

  estimatedDelivery: { type: Date },
  orderedAt:         { type: Date, default: Date.now },
}, { timestamps: true });

// Index for fetching orders by email quickly
orderSchema.index({ customerEmail: 1, orderedAt: -1 });

const Order = mongoose.model("Order", orderSchema);
module.exports = Order;