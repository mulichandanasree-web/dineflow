const express = require('express');
const User = require('../models/User');
const Order = require('../models/Order');
const Category = require('../models/Category');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// ఈ కింద ఉన్న అన్ని రూట్స్ Admin కి మాత్రమే
router.use(protect, authorize('admin'));

// 1. అందరి యూజర్లు (Owners/Customers) చూడటం
router.get('/users', async (req, res) => {
  const users = await User.find({ role: { $in: ['owner', 'customer'] } }).select('-password');
  res.json(users);
});

// 2. Owner/Customer ని Approve లేదా Suspend చేయడం
router.put('/users/:id/status', async (req, res) => {
  const { status } = req.body; // 'approved' or 'suspended' or 'pending'
  if (!['approved', 'suspended', 'pending'].includes(status)) {
    return res.status(400).json({ message: 'Status తప్పు' });
  }
  const user = await User.findByIdAndUpdate(req.params.id, { status }, { new: true }).select('-password');
  if (!user) return res.status(404).json({ message: 'యూజర్ కనిపించలేదు' });
  res.json({ message: `యూజర్ స్టేటస్ ${status} కి మారింది`, user });
});

// 3. Master Categories (Add / View)
router.post('/categories', async (req, res) => {
  try {
    const category = await Category.create({ name: req.body.name, restaurantId: null });
    res.status(201).json(category);
  } catch (err) {
    res.status(400).json({ message: 'ఈ కేటగిరీ ఇప్పటికే ఉంది లేదా తప్పు' });
  }
});

router.get('/categories', async (req, res) => {
  const categories = await Category.find({ restaurantId: null });
  res.json(categories);
});

// 4. Global Sales Dashboard
router.get('/reports/sales', async (req, res) => {
  const paidOrders = await Order.find({ 'billing.paymentMethod': { $ne: 'Not Paid' } });
  const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.billing.total || 0), 0);
  res.json({
    totalOrdersPaid: paidOrders.length,
    totalRevenue,
    orders: paidOrders
  });
});

// 5. Platform Payment Logs
router.get('/reports/payments', async (req, res) => {
  const logs = await Order.find({ 'billing.paymentMethod': { $ne: 'Not Paid' } })
    .select('restaurantId customerId kotNumber billing createdAt');
  res.json(logs);
});

module.exports = router;