const express = require("express");
const router = express.Router();
const productController = require("../controller/productController");

// ── Public / Read routes ──────────────────────────────────────────────────────
router.get("/", productController.getAllProducts);
router.get("/featured/list", productController.getFeaturedProducts);
router.get("/category/:category", productController.getProductsByCategory);

// ── Stripe Payment routes ─────────────────────────────────────────────────────
// Step 1: Creates Stripe Checkout Session → returns redirect URL
router.post("/create-checkout-session", productController.createCheckoutSession);
// Step 2: PaymentSuccess page calls this to verify payment & reduce stock & save order
router.post("/confirm-payment", productController.confirmPayment);

// ── Orders route ──────────────────────────────────────────────────────────────
// GET /api/products/my-orders?email=user@example.com
router.get("/my-orders", productController.getMyOrders);

// ── Single product ────────────────────────────────────────────────────────────
router.get("/:id", productController.getProductById);

// ── Product management ────────────────────────────────────────────────────────
router.post("/", productController.registerProduct);
router.put("/:id", productController.updateProduct);
router.delete("/:id/permanent", productController.permanentDeleteProduct);
router.delete("/:id", productController.deleteProduct);
router.patch("/:id/stock", productController.updateStock);

module.exports = router;