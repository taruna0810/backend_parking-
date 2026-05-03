const express  = require('express');
const router   = express.Router();
const {
  createBooking, getAllBookings, getBookingById,
  cancelBooking, getDashboardStats,
} = require('../controllers/bookingController');
const { authenticate, authorizeAdmin } = require('../middleware/auth');

// ⚠ /dashboard must come BEFORE /:id so Express doesn't treat "dashboard" as an id
router.get('/dashboard', authenticate, authorizeAdmin, getDashboardStats);

router.post('/',      authenticate, createBooking);
router.get('/',       authenticate, getAllBookings);
router.get('/:id',    authenticate, getBookingById);
router.delete('/:id', authenticate, cancelBooking);

module.exports = router;
