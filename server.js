require('dotenv').config();

const express  = require('express');
const cors     = require('cors');
const morgan   = require('morgan');

const authRoutes    = require('./routes/auth');
const userRoutes    = require('./routes/users');
const slotRoutes    = require('./routes/slots');
const bookingRoutes = require('./routes/bookings');

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({
  origin:      process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',     authRoutes);
app.use('/api/users',    userRoutes);
app.use('/api/slots',    slotRoutes);
app.use('/api/bookings', bookingRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) =>
  res.json({ status: 'OK', message: 'ParkEase API is running 🚀' })
);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) =>
  res.status(404).json({ success: false, message: 'Route not found.' })
);

// ── Global error handler ──────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// ── Start server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀  ParkEase API  →  http://localhost:${PORT}`);
  console.log(`📝  Mode          →  ${process.env.NODE_ENV || 'development'}\n`);
});

module.exports = app;
