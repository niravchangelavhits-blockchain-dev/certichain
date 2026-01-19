const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyToken, requireRole } = require('../middleware/auth');
const { idParamValidator } = require('../middleware/validators');

// All routes require authentication
router.use(verifyToken);

// Get organization users (ADMIN only)
router.get('/org', requireRole('ADMIN', 'ISSUER'), userController.getOrgUsers);

// Get all users for NFT transfer selection (ISSUER, ADMIN)
router.get('/all', requireRole('ISSUER'), userController.getAllUsers);

// Get all users for NFT transfer selection (any authenticated user)
router.get('/available', verifyToken, userController.getAllUsers);

// Get owner users for recipient selection (ADMIN, ISSUER)
router.get('/owners', requireRole('ADMIN', 'ISSUER'), userController.getOwnerUsers);

// Get users by organization ID
router.get('/org/:orgId', requireRole('ADMIN'), userController.getUsersByOrg);

// Update user status (ADMIN only)
router.patch('/:id/status', requireRole('ADMIN'), userController.updateUserStatus);

// Get user by ID
router.get('/:id', idParamValidator, userController.getUser);

module.exports = router;
