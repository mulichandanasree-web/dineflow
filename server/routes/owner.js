const express = require('express');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Reservation = require('../models/Reservation');
const Order = require('../models/Order');
const Inventory = require('../models/Inventory');
const Category = require('../models/Category');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Owner మాత్రమే లోపలికి రావాలి
router.use(protect, authorize('owner'));

// 1. Menu Items (తన రెస్టారెంట్ కి మాత్రమే)
router.post('/menu', async (req, res) => {
  const item = await MenuItem.create({ ...req.body, restaurantId: req.user.restaurantId });
  res.status(201).json(item);
});

router.get('/menu', async (req, res) => {
  const items = await MenuItem.find({ restaurantId: req.user.restaurantId });
  res.json(items);
});

router.delete('/menu/:id', async (req, res) => {
  await MenuItem.findOneAndDelete({ _id: req.params.id, restaurantId: req.user.restaurantId });
  res.json({ message: 'మెనూ ఐటమ్ తొలగించబడింది' });
});

// 2. Tables
router.post('/tables', async (req, res) => {
  const table = await Table.create({ ...req.body, restaurantId: req.user.restaurantId });
  res.status(201).json(table);
});

router.get('/tables', async (req, res) => {
  const tables = await Table.find({ restaurantId: req.user.restaurantId });
  res.json(tables);
});

router.put('/tables/:id', async (req, res) => {
  const table = await Table.findOneAndUpdate(
    { _id: req.params.id, restaurantId: req.user.restaurantId },
    req.body,
    { new: true }
  );
  res.json(table);
});

// 3. Categories (Restaurant specific)
router.post('/categories', async (req, res) => {
  const cat = await Category.create({ name: req.body.name, restaurantId: req.user.restaurantId });
  res.status(201).json(cat);
});

// 4. Reservations
router.get('/reservations', async (req, res) => {
  const list = await Reservation.find({ restaurantId: req.user.restaurantId });
  res.json(list);
});

router.put('/reservations/:id', async (req, res) => {
  const r = await Reservation.findOneAndUpdate(
    { _id: req.params.id, restaurantId: req.user.restaurantId },
    { status: req.body.status },
    { new: true }
  );
  res.json(r);
});

// 5. Kitchen Orders & Status
router.get('/orders', async (req, res) => {
  const orders = await Order.find({ restaurantId: req.user.restaurantId }).sort({ createdAt: -1 });
  res.json(orders);
});

router.put('/orders/:id/status', async (req, res) => {
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, restaurantId: req.user.restaurantId },
    { status: req.body.status }, // Pending, Preparing, Ready, Served
    { new: true }
  );
  if (!order) return res.status(404).json({ message: 'ఆర్డర్ కనిపించలేదు' });

  // Live update కిచెన్/కస్టమర్ కి పంపడం
  req.app.get('io')?.emit('order-status-updated', order);
  res.json(order);
});

// 6. Billing & Payment
router.put('/orders/:id/bill', async (req, res) => {
  const { subtotal, tax, serviceCharge, discount, paymentMethod } = req.body;
  const total = subtotal + tax + serviceCharge - discount;

  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, restaurantId: req.user.restaurantId },
    {
      billing: { subtotal, tax, serviceCharge, discount, total, paymentMethod },
      status: 'Served'
    },
    { new: true }
  );
  res.json({ message: 'బిల్లింగ్ పూర్తయింది', order });
});

// 7. Inventory
router.post('/inventory', async (req, res) => {
  const inv = await Inventory.create({ ...req.body, restaurantId: req.user.restaurantId });
  res.status(201).json(inv);
});

router.get('/inventory', async (req, res) => {
  const inv = await Inventory.find({ restaurantId: req.user.restaurantId });
  res.json(inv);
});

// 8. Own Sales Dashboard
router.get('/sales', async (req, res) => {
  const paidOrders = await Order.find({
    restaurantId: req.user.restaurantId,
    'billing.paymentMethod': { $ne: 'Not Paid' }
  });
  const totalSales = paidOrders.reduce((sum, o) => sum + (o.billing.total || 0), 0);
  res.json({ totalSales, paidOrdersCount: paidOrders.length, paidOrders });
});

module.exports = router;