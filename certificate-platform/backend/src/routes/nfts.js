const express = require('express');
const router = express.Router();
const nftController = require('../controllers/nftController');
const { verifyToken } = require('../middleware/auth');
const { idParamValidator } = require('../middleware/validators');

// All routes require authentication
router.use(verifyToken);

// Get my NFTs
router.get('/my', nftController.getMyNFTs);

// Get NFT by ID
router.get('/:id', idParamValidator, nftController.getNFT);

// Get NFTs by owner
router.get('/owner/:ownerId', nftController.getNFTsByOwner);

// Get NFT by certificate ID
router.get('/certificate/:certificateId', nftController.getNFTByCertificate);

// Transfer NFT to new owner
router.post('/:tokenId/transfer', nftController.transferNFT);

// Get NFT transfer history
router.get('/:tokenId/history', nftController.getNFTTransferHistory);

// Get NFT ownership chain
router.get('/:tokenId/ownership', nftController.getNFTOwnershipChain);

module.exports = router;
