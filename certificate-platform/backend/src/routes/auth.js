const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken, requireRole } = require('../middleware/auth');
const { loginValidator, createUserValidator } = require('../middleware/validators');

// Public routes
router.post('/login', loginValidator, authController.login);

// Protected routes
router.post('/register', verifyToken, requireRole('ADMIN'), createUserValidator, authController.register);
router.get('/profile', verifyToken, authController.getProfile);
router.put('/change-password', verifyToken, authController.changePassword);

// List users in organization (for certificate recipient selection)
router.get('/users', verifyToken, authController.listUsers);

module.exports = router;
