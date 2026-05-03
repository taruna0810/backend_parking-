const express  = require('express');
const router   = express.Router();
const { getAllUsers, getUserById, deleteUser } = require('../controllers/userController');
const { authenticate, authorizeAdmin }        = require('../middleware/auth');

router.get('/',    authenticate, authorizeAdmin, getAllUsers);
router.get('/:id', authenticate, authorizeAdmin, getUserById);
router.delete('/:id', authenticate, authorizeAdmin, deleteUser);

module.exports = router;
