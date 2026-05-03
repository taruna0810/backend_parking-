const express  = require('express');
const router   = express.Router();
const {
  getAllSlots, getSlotById, getSlotStats,
  createSlot, updateSlot, deleteSlot,
} = require('../controllers/slotController');
const { authenticate, authorizeAdmin } = require('../middleware/auth');

router.get('/stats',  authenticate, authorizeAdmin, getSlotStats);
router.get('/',       authenticate, getAllSlots);
router.get('/:id',    authenticate, getSlotById);
router.post('/',      authenticate, authorizeAdmin, createSlot);
router.put('/:id',    authenticate, authorizeAdmin, updateSlot);
router.delete('/:id', authenticate, authorizeAdmin, deleteSlot);

module.exports = router;
