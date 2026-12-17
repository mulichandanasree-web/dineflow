const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['admin', 'owner', 'customer'], 
    default: 'customer' 
  },
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
  status: { type: String, enum: ['pending', 'approved', 'suspended'], default: 'approved' }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);