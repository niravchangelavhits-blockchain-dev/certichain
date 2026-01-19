const express = require('express');
const router = express.Router();
const organizationController = require('../controllers/organizationController');
const { verifyToken, requireRole } = require('../middleware/auth');
const { createOrgValidator, idParamValidator } = require('../middleware/validators');

// All routes require authentication
router.use(verifyToken);

// Create organization (ADMIN only)
router.post(
  '/',
  requireRole('ADMIN'),
  createOrgValidator,
  organizationController.createOrganization
);

// Get my organization
router.get('/my', organizationController.getMyOrganization);

// Get organization statistics
router.get('/stats/:id?', organizationController.getOrganizationStats);

// Get organization by ID
router.get('/:id', idParamValidator, organizationController.getOrganization);

// Get all organizations
router.get('/', organizationController.getAllOrganizations);

module.exports = router;
