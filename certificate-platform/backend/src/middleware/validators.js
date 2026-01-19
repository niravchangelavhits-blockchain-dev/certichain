const { body, param, query, validationResult } = require('express-validator');
const { CERTIFICATE_TYPES, USER_ROLES } = require('../utils/helpers');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.path,
        message: err.msg,
      })),
    });
  }
  next();
};

// Auth validators
const loginValidator = [
  body('email')
    .isEmail()
    .withMessage('Valid email is required')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('orgName')
    .isIn(['org1', 'org2'])
    .withMessage('Organization must be org1 or org2'),
  handleValidationErrors,
];

// User validators
const createUserValidator = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('email')
    .isEmail()
    .withMessage('Valid email is required')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('role')
    .isIn(Object.values(USER_ROLES))
    .withMessage(`Role must be one of: ${Object.values(USER_ROLES).join(', ')}`),
  body('orgId')
    .trim()
    .notEmpty()
    .withMessage('Organization ID is required'),
  handleValidationErrors,
];

// Organization validators
const createOrgValidator = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('type')
    .isIn(['UNIVERSITY', 'COMPANY', 'TRAINING_CENTER', 'OTHER'])
    .withMessage('Invalid organization type'),
  body('country')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Country is required'),
  body('website')
    .optional()
    .isURL()
    .withMessage('Invalid website URL'),
  handleValidationErrors,
];

// Template validators
const createTemplateValidator = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),
  body('fields')
    .isArray()
    .withMessage('Fields must be an array'),
  handleValidationErrors,
];

// Certificate validators
const createCertificateValidator = [
  body('type')
    .isIn(Object.values(CERTIFICATE_TYPES))
    .withMessage(`Type must be one of: ${Object.values(CERTIFICATE_TYPES).join(', ')}`),
  body('title')
    .trim()
    .isLength({ min: 2, max: 200 })
    .withMessage('Title must be between 2 and 200 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Description must be between 10 and 1000 characters'),
  body('recipientId')
    .trim()
    .notEmpty()
    .withMessage('Recipient ID is required'),
  body('recipientName')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Recipient name is required'),
  body('recipientEmail')
    .isEmail()
    .withMessage('Valid recipient email is required'),
  body('templateId')
    .optional()
    .trim(),
  body('metadata')
    .optional()
    .isObject()
    .withMessage('Metadata must be an object'),
  handleValidationErrors,
];

// Revoke certificate validator
const revokeCertificateValidator = [
  param('certificateId')
    .trim()
    .notEmpty()
    .withMessage('Certificate ID is required'),
  handleValidationErrors,
];

// Verify validator
const verifyValidator = [
  param('id')
    .trim()
    .notEmpty()
    .withMessage('Certificate or NFT ID is required'),
  handleValidationErrors,
];

// ID parameter validator
const idParamValidator = [
  param('id')
    .trim()
    .notEmpty()
    .withMessage('ID is required'),
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  loginValidator,
  createUserValidator,
  createOrgValidator,
  createTemplateValidator,
  createCertificateValidator,
  revokeCertificateValidator,
  verifyValidator,
  idParamValidator,
};
