const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  itemName: { type: String, required: true },
  quantity: { type: Number, required: true },
  unit: { type: String, default: 'kg' }
}, { timestamps: true });

module.exports = mongoose.model('Inventory', inventorySchema);