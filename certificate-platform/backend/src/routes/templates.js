const express = require('express');
const router = express.Router();
const templateController = require('../controllers/templateController');
const { verifyToken, requireRole } = require('../middleware/auth');
const { createTemplateValidator, idParamValidator } = require('../middleware/validators');

// All routes require authentication
router.use(verifyToken);

// Create template (ADMIN only)
router.post(
  '/',
  requireRole('ADMIN'),
  templateController.uploadMiddleware,
  templateController.createTemplate
);

// Get my organization's templates
router.get('/my', templateController.getMyTemplates);

// Get template by ID
router.get('/:id', idParamValidator, templateController.getTemplate);

// Get templates by organization
router.get('/org/:orgId?', templateController.getTemplatesByOrg);

// Preview template with sample data
router.post('/:id/preview', idParamValidator, templateController.previewTemplate);

module.exports = router;
