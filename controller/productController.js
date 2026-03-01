const Product = require("../models/productModel");
const Order = require("../models/orderModel");
// ✅ FIX 1: stripe is initialized lazily inside each function (not here at module load)
// This ensures process.env.STRIPESECRET is always read after dotenv has loaded.

// Register a new product
exports.registerProduct = async (req, res) => {
  try {
    const { productName, category, description, price, stock, brand, image } = req.body;
    if (!productName || !category || price === undefined || stock === undefined) {
      return res.status(400).json({ success: false, message: "Please provide all required fields" });
    }
    const priceNum = Number(price);
    if (isNaN(priceNum) || priceNum <= 0) return res.status(400).json({ success: false, message: "Price must be greater than 0" });
    const stockNum = Number(stock);
    if (isNaN(stockNum) || stockNum < 0) return res.status(400).json({ success: false, message: "Stock must be 0 or greater" });
    const newProduct = new Product({
      productName: productName.trim(), category,
      description: description ? description.trim() : "",
      price: priceNum, stock: stockNum,
      brand: brand ? brand.trim() : "",
      image: image || null
    });
    const savedProduct = await newProduct.save();
    res.status(201).json({ success: true, message: "Product registered successfully", product: savedProduct });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: "Validation error", errors: messages });
    }
    if (error.code === 11000) return res.status(400).json({ success: false, message: "A product with this name already exists" });
    res.status(500).json({ success: false, message: "Failed to register product", error: error.message });
  }
};

// Get all products
exports.getAllProducts = async (req, res) => {
  try {
    const { category, inStock, featured, search } = req.query;
    let filter = { isActive: true };
    if (category) filter.category = category;
    if (inStock === 'true') filter.inStock = true;
    if (featured === 'true') filter.featured = true;
    if (search) {
      filter.$or = [
        { productName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } }
      ];
    }
    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: products.length, products });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch products", error: error.message });
  }
};

// Get single product by ID
exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    res.status(200).json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch product", error: error.message });
  }
};

// Update product
exports.updateProduct = async (req, res) => {
  try {
    const updateData = req.body;
    if (updateData.price !== undefined) {
      const p = Number(updateData.price);
      if (isNaN(p) || p <= 0) return res.status(400).json({ success: false, message: "Price must be greater than 0" });
      updateData.price = p;
    }
    if (updateData.stock !== undefined) {
      const s = Number(updateData.stock);
      if (isNaN(s) || s < 0) return res.status(400).json({ success: false, message: "Stock must be 0 or greater" });
      updateData.stock = s;
      updateData.inStock = s > 0;
    }
    if (updateData.productName) updateData.productName = updateData.productName.trim();
    if (updateData.description) updateData.description = updateData.description.trim();
    if (updateData.brand) updateData.brand = updateData.brand.trim();
    const updatedProduct = await Product.findByIdAndUpdate(req.params.id, { ...updateData, updatedAt: Date.now() }, { new: true, runValidators: true });
    if (!updatedProduct) return res.status(404).json({ success: false, message: "Product not found" });
    res.status(200).json({ success: true, message: "Product updated successfully", product: updatedProduct });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to update product", error: error.message });
  }
};

// Delete product (soft delete)
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false, updatedAt: Date.now() }, { new: true });
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    res.status(200).json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to delete product", error: error.message });
  }
};

// Permanently delete product
exports.permanentDeleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    res.status(200).json({ success: true, message: "Product permanently deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to delete product", error: error.message });
  }
};

// Update product stock
exports.updateStock = async (req, res) => {
  try {
    const { stock } = req.body;
    const s = Number(stock);
    if (stock === undefined || isNaN(s) || s < 0) return res.status(400).json({ success: false, message: "Valid stock required (0 or greater)" });
    const product = await Product.findByIdAndUpdate(req.params.id, { stock: s, inStock: s > 0, updatedAt: Date.now() }, { new: true });
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    res.status(200).json({ success: true, message: "Stock updated successfully", product });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to update stock", error: error.message });
  }
};

// Get products by category
exports.getProductsByCategory = async (req, res) => {
  try {
    const products = await Product.find({ category: req.params.category, isActive: true }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: products.length, products });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch products", error: error.message });
  }
};

// Get featured products
exports.getFeaturedProducts = async (req, res) => {
  try {
    const products = await Product.find({ featured: true, isActive: true, inStock: true }).sort({ createdAt: -1 }).limit(10);
    res.status(200).json({ success: true, count: products.length, products });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch featured products", error: error.message });
  }
};

// ============================================================
// STRIPE: Create Checkout Session
// POST /api/products/create-checkout-session
// ============================================================
exports.createCheckoutSession = async (req, res) => {
  try {
    if (!process.env.STRIPESECRET) {
      return res.status(500).json({ success: false, message: "Payment service not configured. Contact support." });
    }
    const stripe = require('stripe')(process.env.STRIPESECRET); // ✅ lazy init

    const { cart } = req.body;
    if (!cart || cart.length === 0) return res.status(400).json({ success: false, message: "Cart is empty" });

    // Validate stock
    for (const item of cart) {
      const product = await Product.findById(item._id);
      if (!product) return res.status(404).json({ success: false, message: `Product "${item.productName}" not found` });
      if (product.stock < item.quantity) {
        return res.status(400).json({ success: false, message: `Not enough stock for "${product.productName}". Only ${product.stock} left.` });
      }
    }

    const lineItems = cart.map(item => ({
      price_data: {
        currency: 'usd',
        product_data: {
          name: item.productName,
          description: item.brand ? `Brand: ${item.brand}` : 'Pet Store Product',
          ...(item.image && item.image.startsWith('http') ? { images: [item.image] } : {})
        },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity,
    }));

    const subtotal = cart.reduce((t, i) => t + i.price * i.quantity, 0);

    if (subtotal <= 50) {
      lineItems.push({
        price_data: { currency: 'usd', product_data: { name: 'Shipping Fee' }, unit_amount: 999 },
        quantity: 1,
      });
    }

    lineItems.push({
      price_data: { currency: 'usd', product_data: { name: 'Tax (10%)' }, unit_amount: Math.round(subtotal * 0.1 * 100) },
      quantity: 1,
    });

    const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

    // Store minimal cart in metadata (Stripe: 500 chars max per value)
    const cartMeta = cart.map(i => ({
      id: i._id,
      name: i.productName.slice(0, 40),
      brand: (i.brand || '').slice(0, 20),
      price: i.price,
      qty: i.quantity,
      img: (i.image && i.image.startsWith('http')) ? i.image.slice(0, 100) : ''
    }));

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      // Collect email from customer on Stripe checkout page
      billing_address_collection: 'auto',
      success_url: `${CLIENT_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${CLIENT_URL}/payment-error?session_id={CHECKOUT_SESSION_ID}`,
      metadata: {
        cartItems: JSON.stringify(cart.map(i => ({ id: i._id, qty: i.quantity }))),
        cartFull: JSON.stringify(cartMeta).slice(0, 490),
      },
    });

    res.status(200).json({ success: true, url: session.url, sessionId: session.id });
  } catch (error) {
    console.error("Stripe checkout error:", error);
    res.status(500).json({ success: false, message: "Failed to create payment session", error: error.message });
  }
};

// ============================================================
// STRIPE: Confirm Payment + Reduce Stock + Save Order
// POST /api/products/confirm-payment
// Body: { sessionId, customerEmail }
// ============================================================
exports.confirmPayment = async (req, res) => {
  try {
    const { sessionId, customerEmail } = req.body;
    if (!sessionId) return res.status(400).json({ success: false, message: "Session ID is required" });

    //  FIX 1: lazy stripe init
    if (!process.env.STRIPESECRET) {
      console.error("STRIPESECRET env variable is not set!");
      return res.status(500).json({ success: false, message: "Payment service not configured. Contact support." });
    }
    const stripe = require('stripe')(process.env.STRIPESECRET);

    // Verify with Stripe — wrapped separately for a clear error message
    let session;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['customer_details'] });
    } catch (stripeErr) {
      console.error("Stripe retrieve error:", stripeErr.message);
      return res.status(500).json({ success: false, message: "Stripe error: " + stripeErr.message });
    }

    if (session.payment_status !== 'paid') {
      return res.status(400).json({ success: false, message: "Payment not completed" });
    }

    // Prevent double processing on page refresh
    const existingOrder = await Order.findOne({ stripeSessionId: sessionId });
    if (existingOrder) {
      return res.status(200).json({
        success: true,
        message: "Order already confirmed",
        orderNumber: existingOrder.orderNumber,
        alreadySaved: true,
      });
    }

    // Parse cart metadata safely
    let cartItems = [];
    try {
      cartItems = JSON.parse(session.metadata && session.metadata.cartItems ? session.metadata.cartItems : '[]');
    } catch (parseErr) {
      console.error("Failed to parse cartItems metadata:", parseErr.message);
      return res.status(500).json({ success: false, message: "Failed to read cart data from session" });
    }

    if (cartItems.length === 0) {
      return res.status(400).json({ success: false, message: "No cart data found in session" });
    }

    // Reduce stock (non-fatal per item)
    for (const item of cartItems) {
      try {
        const product = await Product.findById(item.id);
        if (!product) { console.warn("Product " + item.id + " not found, skipping stock update"); continue; }
        const newStock = Math.max(0, product.stock - item.qty);
        await Product.findByIdAndUpdate(item.id, { stock: newStock, inStock: newStock > 0, updatedAt: Date.now() });
      } catch (stockErr) {
        console.error("Stock update error for " + item.id + ":", stockErr.message);
      }
    }

    // Build order items — fetch fresh product data from DB so image is never lost
    const orderItems = await Promise.all(cartItems.map(async ci => {
      const product = await Product.findById(ci.id);
      return {
        productId:   ci.id,
        productName: product?.productName || 'Unknown Product',
        brand:       product?.brand       || '',
        price:       Number(product?.price) || 0,
        quantity:    ci.qty,
        image:       product?.image       || null,
        itemTotal:   (Number(product?.price) || 0) * ci.qty,
      };
    }));

    const subtotal = orderItems.reduce((t, i) => t + i.itemTotal, 0);
    const shipping  = subtotal > 50 ? 0 : 9.99;
    const tax       = subtotal * 0.1;
    const total     = subtotal + shipping + tax;
    const estimatedDelivery = new Date();
    estimatedDelivery.setDate(estimatedDelivery.getDate() + 5);
    const orderNumber = 'ORD-' + sessionId.slice(-8).toUpperCase();

    // Email: from request body → Stripe customer_details → empty
    const email = customerEmail || (session.customer_details && session.customer_details.email) || '';

    const newOrder = new Order({
      orderNumber,
      stripeSessionId: sessionId,
      customerEmail: email,
      items: orderItems,
      subtotal: parseFloat(subtotal.toFixed(2)),
      shipping: parseFloat(shipping.toFixed(2)),
      tax:      parseFloat(tax.toFixed(2)),
      total:    parseFloat(total.toFixed(2)),
      estimatedDelivery,
    });

    await newOrder.save();
    console.log("Order saved: " + orderNumber + " for " + email);

    res.status(200).json({
      success: true,
      message: "Payment confirmed, stock updated, order saved",
      orderNumber,
    });
  } catch (error) {
    //  FIX 2: React StrictMode calls useEffect twice in dev, causing a race condition
    // where two requests hit confirmPayment before either saves the order.
    // If both pass the existingOrder check simultaneously, one will throw E11000.
    // We catch it here and return success — the order WAS saved by the other request.
    if (error.code === 11000) {
      console.warn("Duplicate order insert caught (race condition) — order already saved.");
      const orderNumber = 'ORD-' + req.body.sessionId.slice(-8).toUpperCase();
      return res.status(200).json({
        success: true,
        message: "Order already confirmed",
        orderNumber,
        alreadySaved: true,
      });
    }
    console.error("confirmPayment unexpected error:", error);
    res.status(500).json({ success: false, message: "Failed to confirm payment", error: error.message });
  }
};


// ============================================================
// GET MY ORDERS
// GET /api/products/my-orders?email=xxx
// Returns all orders placed by a customer email
// ============================================================
exports.getMyOrders = async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) return res.status(400).json({ success: false, message: "Email query param is required" });

    const orders = await Order.find({ customerEmail: email }).sort({ orderedAt: -1 });

    res.status(200).json({ success: true, count: orders.length, orders });
  } catch (error) {
    console.error("Get orders error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch orders", error: error.message });
  }
};