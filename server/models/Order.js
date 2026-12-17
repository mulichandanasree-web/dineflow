const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tableNumber: { type: Number },
  items: [{
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
    name: String,
    quantity: Number,
    price: Number
  }],
  specialInstructions: { type: String },
  kotNumber: { type: String },
  status: { type: String, enum: ['Pending', 'Preparing', 'Ready', 'Served'], default: 'Pending' },
  billing: {
    subtotal: Number,
    tax: Number,
    serviceCharge: Number,
    discount: Number,
    total: Number,
    paymentMethod: { type: String, enum: ['Cash', 'Card', 'UPI', 'Not Paid'], default: 'Not Paid' }
  }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);