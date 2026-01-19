const express = require('express');
const router = express.Router();
const { verifyToken: authenticate, requireRole: authorize } = require('../middleware/auth');
const documentController = require('../controllers/documentController');

// All routes require authentication
router.use(authenticate);

// Create document NFT (ADMIN and ISSUER only)
router.post(
  '/create-nft',
  authorize(['ADMIN', 'ISSUER']),
  documentController.createDocumentNFT
);

// Get document types
router.get('/types', documentController.getDocumentTypes);

// Get documents by type
router.get(
  '/by-type/:documentType',
  authorize(['ADMIN', 'ISSUER']),
  documentController.getDocumentsByType
);

module.exports = router;
