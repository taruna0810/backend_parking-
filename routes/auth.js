const express = require('express');
const { body } = require('express-validator');
const router  = express.Router();

const { register, login, getMe } = require('../controllers/authController');
const { authenticate }           = require('../middleware/auth');

router.post('/register', [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required.')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters.'),
  body('email')
    .isEmail().withMessage('Valid email is required.')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
], register);

router.post('/login', [
  body('email').isEmail().withMessage('Valid email is required.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.'),
], login);

router.get('/me', authenticate, getMe);

module.exports = router;
