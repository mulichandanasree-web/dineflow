const express = require('express');
const cors = require('cors');
const http = require('http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
require('dotenv').config();

const app = express();
app.use(cors({
  origin: ["https://dineflow-five-orcin.vercel.app", "http://localhost:5173"],
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
}));
app.use(express.json());

// MongoDB కనెక్ట్ చేయడం
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected Successfully!'))
  .catch((err) => console.log('❌ MongoDB Error:', err.message));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
  origin: "https://dineflow-five-orcin.vercel.app",
  methods: ["GET", "POST", "PUT", "DELETE"],
credentials: true
}
});

// Socket.IO ని routes లోపల వాడటానికి app లో పెడుతున్నాం
app.set('io', io);

// Step 5: అన్ని Routes ని ఇక్కడ కనెక్ట్ చేస్తున్నాం
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const ownerRoutes = require('./routes/owner');
const customerRoutes = require('./routes/customer');

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/customer', customerRoutes);

app.get('/', (req, res) => {
  res.send('DineFlow Server + MongoDB Connected! 🚀');
});

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);
  socket.on('disconnect', () => console.log('User disconnected'));
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});