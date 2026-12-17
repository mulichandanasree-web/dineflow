const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const { protect } = require('../middleware/auth');

const router = express.Router();

// 1. REGISTER (Owner / Customer / Admin)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, restaurantName } = req.body;

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'ఈ ఈమెయిల్ ఇప్పటికే ఉంది' });

    const hashedPassword = await bcrypt.hash(password, 10);

    // Owner కొత్తగా వస్తే restaurant create చేసి Admin approval కోసం 'pending' పెడతాం
    let restaurantId = null;
    let status = 'approved';

    if (role === 'owner') {
      status = 'pending'; // Admin approve చేసేవరకు లాగిన్ కావడం జరగదు
      const newRestaurant = await Restaurant.create({
        name: restaurantName || `${name}'s Restaurant`,
        ownerId: null
      });
      restaurantId = newRestaurant._id;
    }

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: role || 'customer',
      restaurantId,
      status
    });

    if (role === 'owner' && restaurantId) {
      await Restaurant.findByIdAndUpdate(restaurantId, { ownerId: user._id });
    }

    res.status(201).json({
      message: role === 'owner'
        ? 'రెస్టారెంట్ ఓనర్ రిజిస్టర్ అయ్యారు. Admin approve చేసేవరకు వేచి ఉండండి.'
        : 'రిజిస్టర్ విజయవంతం అయింది!',
      userId: user._id
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. LOGIN (అందరూ)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'యూజర్ కనిపించలేదు' });

    // Suspend అయిన వాళ్ళని లోపలికి పంపకూడదు
    if (user.status === 'suspended') {
      return res.status(403).json({ message: '❌ మీ ఖాతా Admin చేత సస్పెండ్ చేయబడింది' });
    }
    if (user.status === 'pending') {
      return res.status(403).json({ message: '⏳ Admin approval కోసం వేచి ఉంది' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'పాస్‌వర్డ్ తప్పు' });

    // Token లోపల role మరియు restaurantId దాచి పెడతాం
    const token = jwt.sign(
      { id: user._id, role: user.role, restaurantId: user.restaurantId },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'లాగిన్ విజయవంతం!',
      token,
      user: {
        id: user._id,
        name: user.name,
        role: user.role,
        restaurantId: user.restaurantId
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. MY PROFILE (లాగిన్ అయ్యారా అని చెక్ చేయడానికి)
router.get('/me', protect, async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');
  res.json(user);
});

module.exports = router;