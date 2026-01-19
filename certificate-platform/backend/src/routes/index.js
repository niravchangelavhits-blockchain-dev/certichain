const express = require('express');
const router = express.Router();

// Import all route modules
const authRoutes = require('./auth');
const certificateRoutes = require('./certificates');
const nftRoutes = require('./nfts');
const verificationRoutes = require('./verification');
const templateRoutes = require('./templates');
const organizationRoutes = require('./organizations');
const userRoutes = require('./users');
const certificateSvgRoutes = require('./certificateSvg');
const documentRoutes = require('./documents');

// Mount routes
router.use('/auth', authRoutes);
router.use('/certificates', certificateRoutes);
router.use('/certificates', certificateSvgRoutes);
router.use('/nfts', nftRoutes);
router.use('/verify', verificationRoutes);
router.use('/templates', templateRoutes);
router.use('/organizations', organizationRoutes);
router.use('/users', userRoutes);
router.use('/documents', documentRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Certificate Platform API is running',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
