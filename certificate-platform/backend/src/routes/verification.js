const express = require('express');
const router = express.Router();
const verificationController = require('../controllers/verificationController');
const { verifyValidator } = require('../middleware/validators');

// All verification routes are PUBLIC (no authentication required)

// Universal verify endpoint - accepts certificate ID, NFT ID, or transaction hash
router.get('/universal/:identifier', verificationController.universalVerify);

// Verify certificate
router.get('/certificate/:id', verifyValidator, verificationController.verifyCertificate);

// Verify NFT
router.get('/nft/:id', verifyValidator, verificationController.verifyNFT);

// Verify by transaction hash
router.get('/transaction/:txHash', verificationController.verifyByTransactionHash);

// Verify document hash
router.post('/hash', verificationController.verifyDocumentHash);

// Get verification page data
router.get('/:id', verifyValidator, verificationController.getVerificationData);

module.exports = router;
