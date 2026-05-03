const db = require('../config/db');

// ─── POST /api/bookings ───────────────────────────────────────────────────────
exports.createBooking = async (req, res) => {
  try {
    const { slot_id, vehicle_number, booking_date, booking_time, end_time } = req.body;
    const user_id = req.user.id;

    if (!slot_id || !vehicle_number || !booking_date || !booking_time) {
      return res.status(400).json({ success: false, message: 'slot_id, vehicle_number, booking_date and booking_time are required.' });
    }

    // Check slot exists and is available
    const [slotRows] = await db.query('SELECT * FROM slots WHERE id = ?', [slot_id]);
    if (slotRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Slot not found.' });
    }
    if (slotRows[0].status !== 'available') {
      return res.status(400).json({ success: false, message: 'Selected slot is not available.' });
    }

    // Check duplicate active booking for same slot + date
    const [overlap] = await db.query(
      `SELECT id FROM bookings
       WHERE slot_id = ? AND booking_date = ? AND status = 'active'`,
      [slot_id, booking_date]
    );
    if (overlap.length > 0) {
      return res.status(409).json({ success: false, message: 'This slot is already booked for the selected date.' });
    }

    const [result] = await db.query(
      `INSERT INTO bookings (user_id, slot_id, vehicle_number, booking_date, booking_time, end_time, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [user_id, slot_id, vehicle_number.trim().toUpperCase(), booking_date, booking_time, end_time || null]
    );

    // Mark slot as occupied
    await db.query("UPDATE slots SET status = 'occupied' WHERE id = ?", [slot_id]);

    const [booking] = await db.query(
      `SELECT b.*, s.slot_number, s.floor, s.slot_type, u.name AS user_name
       FROM bookings b
       JOIN slots s ON b.slot_id = s.id
       JOIN users u ON b.user_id = u.id
       WHERE b.id = ?`,
      [result.insertId]
    );

    res.status(201).json({ success: true, message: 'Booking confirmed!', booking: booking[0] });
  } catch (err) {
    console.error('createBooking error:', err);
    res.status(500).json({ success: false, message: 'Failed to create booking.' });
  }
};

// ─── GET /api/bookings ────────────────────────────────────────────────────────
exports.getAllBookings = async (req, res) => {
  try {
    let query, params = [];

    if (req.user.role === 'admin') {
      query = `
        SELECT b.*, s.slot_number, s.floor, s.slot_type,
               u.name AS user_name, u.email AS user_email
        FROM bookings b
        JOIN slots s ON b.slot_id = s.id
        JOIN users u ON b.user_id = u.id
        ORDER BY b.created_at DESC`;
    } else {
      query = `
        SELECT b.*, s.slot_number, s.floor, s.slot_type
        FROM bookings b
        JOIN slots s ON b.slot_id = s.id
        WHERE b.user_id = ?
        ORDER BY b.created_at DESC`;
      params = [req.user.id];
    }

    const [bookings] = await db.query(query, params);
    res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    console.error('getAllBookings error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch bookings.' });
  }
};

// ─── GET /api/bookings/:id ────────────────────────────────────────────────────
exports.getBookingById = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT b.*, s.slot_number, s.floor, s.slot_type, u.name AS user_name
       FROM bookings b
       JOIN slots s ON b.slot_id = s.id
       JOIN users u ON b.user_id = u.id
       WHERE b.id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    // Regular users can only view their own bookings
    if (req.user.role !== 'admin' && rows[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    res.json({ success: true, booking: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch booking.' });
  }
};

// ─── DELETE /api/bookings/:id  (cancel) ──────────────────────────────────────
exports.cancelBooking = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM bookings WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const booking = rows[0];

    if (req.user.role !== 'admin' && booking.user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Booking is already cancelled.' });
    }

    await db.query("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [booking.id]);
    await db.query("UPDATE slots SET status = 'available' WHERE id = ?",    [booking.slot_id]);

    res.json({ success: true, message: 'Booking cancelled successfully.' });
  } catch (err) {
    console.error('cancelBooking error:', err);
    res.status(500).json({ success: false, message: 'Failed to cancel booking.' });
  }
};

// ─── GET /api/bookings/dashboard  (admin) ────────────────────────────────────
exports.getDashboardStats = async (req, res) => {
  try {
    const [[{ totalBookings }]]   = await db.query("SELECT COUNT(*) AS totalBookings FROM bookings");
    const [[{ activeBookings }]]  = await db.query("SELECT COUNT(*) AS activeBookings FROM bookings WHERE status = 'active'");
    const [[{ cancelledBookings }]] = await db.query("SELECT COUNT(*) AS cancelledBookings FROM bookings WHERE status = 'cancelled'");
    const [[{ totalUsers }]]      = await db.query("SELECT COUNT(*) AS totalUsers FROM users WHERE role = 'user'");
    const [[{ totalSlots }]]      = await db.query("SELECT COUNT(*) AS totalSlots FROM slots");
    const [[{ availableSlots }]]  = await db.query("SELECT COUNT(*) AS availableSlots FROM slots WHERE status = 'available'");
    const [[{ occupiedSlots }]]   = await db.query("SELECT COUNT(*) AS occupiedSlots FROM slots WHERE status = 'occupied'");

    const [recentBookings] = await db.query(`
      SELECT b.id, b.vehicle_number, b.booking_date, b.booking_time, b.status,
             s.slot_number, u.name AS user_name, u.email AS user_email
      FROM bookings b
      JOIN slots s ON b.slot_id = s.id
      JOIN users u ON b.user_id = u.id
      ORDER BY b.created_at DESC
      LIMIT 5
    `);

    res.json({
      success: true,
      stats: { totalBookings, activeBookings, cancelledBookings, totalUsers, totalSlots, availableSlots, occupiedSlots },
      recentBookings,
    });
  } catch (err) {
    console.error('getDashboardStats error:', err);
    res.status(500).json({ success: false, message: 'Failed to load dashboard stats.' });
  }
};
