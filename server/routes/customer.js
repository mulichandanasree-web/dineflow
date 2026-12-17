const express = require('express');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Reservation = require('../models/Reservation');
const Order = require('../models/Order');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// 1. Public/Customer QR Digital Menu చూడటం (లాగిన్ అవ్వకపోయినా చూడవచ్చు)
router.get('/menu/:restaurantId', async (req, res) => {
  const items = await MenuItem.find({ restaurantId: req.params.restaurantId, isAvailable: true });
  const tables = await Table.find({ restaurantId: req.params.restaurantId });
  res.json({ items, tables });
});

// ఈ కింద ఉన్నవన్నీ లాగిన్ అయిన Customer మాత్రమే
router.use(protect, authorize('customer'));

// 2. Table Reservation బుక్ చేయడం
router.post('/reservations', async (req, res) => {
  const { restaurantId, customerName, phone, date, time, partySize } = req.body;
  const uniqueCode = 'RES' + Math.floor(100000 + Math.random() * 900000);

  const reservation = await Reservation.create({
    restaurantId,
    customerId: req.user.id,
    customerName,
    phone,
    date,
    time,
    partySize,
    uniqueCode
  });

  res.status(201).json({ message: 'టేబుల్ రిజర్వ్ అయింది', uniqueCode, reservation });
});

// 3. తన రిజర్వేషన్లు చూడటం / క్యాన్సిల్ చేయడం
router.get('/reservations', async (req, res) => {
  const list = await Reservation.find({ customerId: req.user.id });
  res.json(list);
});

router.put('/reservations/:id/cancel', async (req, res) => {
  const r = await Reservation.findOneAndUpdate(
    { _id: req.params.id, customerId: req.user.id },
    { status: 'cancelled' },
    { new: true }
  );
  res.json({ message: 'రిజర్వేషన్ క్యాన్సిల్ అయింది', r });
});

// 4. Cart నుంచి ఆర్డర్ పెట్టడం (Place Order)
router.post('/orders', async (req, res) => {
  const { restaurantId, tableNumber, items, specialInstructions } = req.body;

  const subtotal = items.reduce((sum, i) => sum + (i.price * i.quantity), 0);
  const kotNumber = 'KOT' + Math.floor(1000 + Math.random() * 9000);

  const order = await Order.create({
    restaurantId,
    customerId: req.user.id,
    tableNumber,
    items,
    specialInstructions,
    kotNumber,
    status: 'Pending',
    billing: { subtotal, total: subtotal, paymentMethod: 'Not Paid' }
  });

  req.app.get('io')?.emit('new-order', order);
  res.status(201).json({ message: 'ఆర్డర్ కిచెన్‌కి వెళ్ళింది', kotNumber, order });
});

// 5. ఆన్‌లైన్ పేమెంట్
router.put('/orders/:id/pay', async (req, res) => {
  const { paymentMethod } = req.body; // Cash, Card, UPI
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user.id });
  if (!order) return res.status(404).json({ message: 'ఆర్డర్ కనిపించలేదు' });

  const tax = order.billing.subtotal * 0.05;
  const total = order.billing.subtotal + tax;
  order.billing.tax = tax;
  order.billing.total = total;
  order.billing.paymentMethod = paymentMethod;
  await order.save();

  res.json({ message: 'పేమెంట్ విజయవంతం! ఇన్వాయిస్ రెడీ', invoice: order });
});

// 6. తన ఆర్డర్లు & ఇన్వాయిస్‌లు మాత్రమే చూడటం
router.get('/orders', async (req, res) => {
  const myOrders = await Order.find({ customerId: req.user.id }).sort({ createdAt: -1 });
  res.json(myOrders);
});

module.exports = router;