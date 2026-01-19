const express = require('express');
const router = express.Router();
const certificateController = require('../controllers/certificateController');
const { verifyToken, requireRole } = require('../middleware/auth');
const {
  createCertificateValidator,
  revokeCertificateValidator,
  idParamValidator,
} = require('../middleware/validators');

// All routes require authentication
router.use(verifyToken);

// Get certificate types (for dropdown)
router.get('/types', certificateController.getCertificateTypes);

// Search certificates with pagination
router.get('/search', certificateController.searchCertificates);

// Issue certificate (ADMIN, ISSUER only)
router.post(
  '/',
  requireRole('ADMIN', 'ISSUER'),
  createCertificateValidator,
  certificateController.issueCertificate
);

// Get my certificates (OWNER)
router.get('/my', certificateController.getMyCertificates);

// Get certificates by issuer
router.get('/issuer/:issuerId?', certificateController.getCertificatesByIssuer);

// Get certificates by owner
router.get('/owner/:ownerId', certificateController.getCertificatesByOwner);

// Get certificate by ID
router.get('/:id', idParamValidator, certificateController.getCertificate);

// Revoke certificate (ADMIN, ISSUER only)
router.post(
  '/:certificateId/revoke',
  requireRole('ADMIN', 'ISSUER'),
  revokeCertificateValidator,
  certificateController.revokeCertificate
);

// Get certificate history
router.get('/:id/history', idParamValidator, certificateController.getCertificateHistory);

module.exports = router;
