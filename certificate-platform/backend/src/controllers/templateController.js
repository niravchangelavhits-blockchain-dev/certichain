const logger = require('../utils/logger');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { generateId } = require('../utils/helpers');
const gateway = require('../fabric/gateway');
const ipfsService = require('../services/ipfsService');
const imageService = require('../services/imageService');
const multer = require('multer');
const path = require('path');

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.svg', '.png', '.jpg', '.jpeg'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only SVG, PNG, and JPG files are allowed'));
    }
  },
});

// Create template
const createTemplate = asyncHandler(async (req, res) => {
  const { name, description, fields } = req.body;
  const user = req.user;
  const file = req.file;

  if (!file) {
    throw new ApiError(400, 'Template file is required');
  }

  const templateId = generateId.template();

  // Process file
  let svgContent;
  const ext = path.extname(file.originalname).toLowerCase();

  if (ext === '.svg') {
    svgContent = file.buffer.toString('utf8');
  } else {
    // Convert PNG/JPG to SVG wrapper
    svgContent = await imageService.imageToSvgWrapper(file.buffer);
  }

  // Upload SVG to IPFS
  const ipfsResult = await ipfsService.uploadBuffer(
    Buffer.from(svgContent),
    `${templateId}.svg`,
    'image/svg+xml'
  );

  // Parse fields from SVG if not provided
  let templateFields = fields;
  if (!templateFields || templateFields.length === 0) {
    // Extract placeholders from SVG
    const matches = svgContent.match(/{{([A-Z_]+)}}/g) || [];
    templateFields = [...new Set(matches.map(m => m.replace(/[{}]/g, '')))];
  }

  // Prepare template data
  const template = {
    templateId,
    name,
    description: description || '',
    orgId: user.orgId,
    svgUri: ipfsResult.uri,
    fields: templateFields,
  };

  // Submit to blockchain
  await gateway.submitTransaction(
    user.orgName,
    'CreateTemplate',
    JSON.stringify(template)
  );

  logger.info(`Template ${templateId} created by ${user.email}`);

  res.status(201).json({
    success: true,
    message: 'Template created successfully',
    data: {
      ...template,
      svgUrl: ipfsResult.gateway,
      createdAt: new Date().toISOString(),
    },
  });
});

// Get template by ID
const getTemplate = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const template = await gateway.evaluateTransaction(
    user.orgName,
    'GetTemplate',
    id
  );

  if (!template) {
    throw new ApiError(404, 'Template not found');
  }

  res.json({
    success: true,
    data: {
      ...template,
      svgUrl: template.svgUri
        ? ipfsService.getGatewayUrl(template.svgUri.replace('ipfs://', ''))
        : null,
    },
  });
});

// Get templates for organization
const getTemplatesByOrg = asyncHandler(async (req, res) => {
  const user = req.user;
  const { orgId } = req.params;

  const templates = await gateway.evaluateTransaction(
    user.orgName,
    'GetTemplatesByOrg',
    orgId || user.orgId
  );

  const enrichedTemplates = (templates || []).map(template => ({
    ...template,
    svgUrl: template.svgUri
      ? ipfsService.getGatewayUrl(template.svgUri.replace('ipfs://', ''))
      : null,
  }));

  res.json({
    success: true,
    data: enrichedTemplates,
  });
});

// Get my organization's templates
const getMyTemplates = asyncHandler(async (req, res) => {
  const user = req.user;

  const templates = await gateway.evaluateTransaction(
    user.orgName,
    'GetTemplatesByOrg',
    user.orgId
  );

  const enrichedTemplates = (templates || []).map(template => ({
    ...template,
    svgUrl: template.svgUri
      ? ipfsService.getGatewayUrl(template.svgUri.replace('ipfs://', ''))
      : null,
  }));

  res.json({
    success: true,
    data: enrichedTemplates,
  });
});

// Preview template with sample data
const previewTemplate = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { sampleData = {} } = req.body;
  const user = req.user;

  const template = await gateway.evaluateTransaction(
    user.orgName,
    'GetTemplate',
    id
  );

  if (!template) {
    throw new ApiError(404, 'Template not found');
  }

  // Load SVG from IPFS
  const svgContent = await imageService.loadTemplate(template.svgUri);

  // Generate preview with sample data
  const previewData = {
    TYPE: 'SAMPLE',
    NAME: 'John Doe',
    TITLE: 'Sample Certificate',
    DESCRIPTION: 'This is a preview of the certificate template',
    ISSUER: user.name,
    DATE: new Date().toLocaleDateString(),
    CERTIFICATE_ID: 'CERT-PREVIEW-12345',
    ...sampleData,
  };

  const { buffer } = await imageService.generateCertificateImage(
    svgContent,
    previewData
  );

  // Return as base64 image
  res.json({
    success: true,
    data: {
      preview: `data:image/png;base64,${buffer.toString('base64')}`,
      fields: template.fields,
    },
  });
});

// Export multer upload middleware
const uploadMiddleware = upload.single('template');

module.exports = {
  createTemplate,
  getTemplate,
  getTemplatesByOrg,
  getMyTemplates,
  previewTemplate,
  uploadMiddleware,
};
