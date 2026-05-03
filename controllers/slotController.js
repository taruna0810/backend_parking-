const db = require('../config/db');

// ─── GET /api/slots ───────────────────────────────────────────────────────────
exports.getAllSlots = async (req, res) => {
  try {
    const [slots] = await db.query('SELECT * FROM slots ORDER BY slot_number ASC');
    res.json({ success: true, count: slots.length, slots });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch slots.' });
  }
};

// ─── GET /api/slots/stats ─────────────────────────────────────────────────────
exports.getSlotStats = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        COUNT(*)                                          AS total,
        SUM(status = 'available')                         AS available,
        SUM(status = 'occupied')                          AS occupied,
        SUM(status = 'maintenance')                       AS maintenance
      FROM slots
    `);
    res.json({ success: true, stats: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch stats.' });
  }
};

// ─── GET /api/slots/:id ───────────────────────────────────────────────────────
exports.getSlotById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM slots WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Slot not found.' });
    }
    res.json({ success: true, slot: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch slot.' });
  }
};

// ─── POST /api/slots  (admin) ─────────────────────────────────────────────────
exports.createSlot = async (req, res) => {
  try {
    const { slot_number, status = 'available', floor = 'Ground', slot_type = 'standard' } = req.body;

    if (!slot_number || !slot_number.trim()) {
      return res.status(400).json({ success: false, message: 'Slot number is required.' });
    }

    const [dup] = await db.query('SELECT id FROM slots WHERE slot_number = ?', [slot_number.trim()]);
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'Slot number already exists.' });
    }

    const [result] = await db.query(
      'INSERT INTO slots (slot_number, status, floor, slot_type) VALUES (?, ?, ?, ?)',
      [slot_number.trim().toUpperCase(), status, floor, slot_type]
    );

    const [newSlot] = await db.query('SELECT * FROM slots WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Slot created.', slot: newSlot[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create slot.' });
  }
};

// ─── PUT /api/slots/:id  (admin) ─────────────────────────────────────────────
exports.updateSlot = async (req, res) => {
  try {
    const { slot_number, status, floor, slot_type } = req.body;
    const { id } = req.params;

    const [existing] = await db.query('SELECT * FROM slots WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Slot not found.' });
    }

    const current = existing[0];
    await db.query(
      'UPDATE slots SET slot_number = ?, status = ?, floor = ?, slot_type = ? WHERE id = ?',
      [
        slot_number  ? slot_number.trim().toUpperCase() : current.slot_number,
        status       || current.status,
        floor        || current.floor,
        slot_type    || current.slot_type,
        id,
      ]
    );

    const [updated] = await db.query('SELECT * FROM slots WHERE id = ?', [id]);
    res.json({ success: true, message: 'Slot updated.', slot: updated[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update slot.' });
  }
};

// ─── DELETE /api/slots/:id  (admin) ──────────────────────────────────────────
exports.deleteSlot = async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM slots WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Slot not found.' });
    }
    res.json({ success: true, message: 'Slot deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete slot.' });
  }
};
