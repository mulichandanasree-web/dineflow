const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null } // null అంటే Admin మాస్టర్ కేటగిరీ
}, { timestamps: true });

module.exports = mongoose.model('Category', categorySchema);