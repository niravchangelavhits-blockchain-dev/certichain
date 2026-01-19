const crypto = require('crypto');

// Type codes for ID generation
const TYPE_CODES = {
  DEGREE: 'DEG',
  COURSE: 'CRS',
  EVENT: 'EVT',
  PARTICIPATION: 'PRT',
  PROPERTY: 'PRP',
  CONTRACT: 'CNT',
  LEGAL: 'LGL',
  IDENTITY: 'IDT',
  OTHER: 'OTH',
};

// Get type code from certificate type
const getTypeCode = (certType) => {
  const upperType = (certType || 'OTHER').toUpperCase();
  return TYPE_CODES[upperType] || 'OTH';
};

// Generate sequential ID (format: PREFIX-TYPECODE-NUMBER)
// This requires the counter value from chaincode
const generateSequentialId = (prefix, certType, counter) => {
  const typeCode = getTypeCode(certType);
  const paddedCounter = String(counter).padStart(5, '0');
  return `${prefix}-${typeCode}-${paddedCounter}`;
};

// Legacy ID generation (for backwards compatibility during transition)
const generateId = {
  certificate: (certType, counter) => generateSequentialId('CERT', certType, counter),
  nft: (certType, counter) => generateSequentialId('NFT', certType, counter),
  user: () => `USER-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
  org: () => `ORG-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
  template: () => `TPL-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
};

// Generate SHA-256 hash of content
const generateHash = (content) => {
  return crypto.createHash('sha256').update(content).digest('hex');
};

// Parse Fabric identity from certificate
const parseIdentityFromCert = (certPEM) => {
  try {
    const cnMatch = certPEM.match(/CN=([^,/\n]+)/);
    if (cnMatch) {
      return cnMatch[1];
    }
    return null;
  } catch (error) {
    return null;
  }
};

// Extract username from Fabric identity
const extractUsername = (identity) => {
  try {
    const cnMatch = identity.match(/CN=([^,/]+)/);
    if (cnMatch) {
      return cnMatch[1];
    }
    return identity;
  } catch (error) {
    return identity;
  }
};

// Format date for display
const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toISOString();
};

// Validate email format
const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Sanitize user input
const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  return input.trim().replace(/[<>]/g, '');
};

// Certificate/Document types (expanded for legal documents)
const CERTIFICATE_TYPES = {
  // Educational
  DEGREE: 'DEGREE',
  COURSE: 'COURSE',
  // Events
  EVENT: 'EVENT',
  PARTICIPATION: 'PARTICIPATION',
  // Legal/Property Documents
  PROPERTY: 'PROPERTY',
  CONTRACT: 'CONTRACT',
  LEGAL: 'LEGAL',
  IDENTITY: 'IDENTITY',
  // Custom
  OTHER: 'OTHER',
};

// Certificate type labels for display
const CERTIFICATE_TYPE_LABELS = {
  DEGREE: 'Degree Certificate',
  COURSE: 'Course Completion',
  EVENT: 'Event Certificate',
  PARTICIPATION: 'Participation Certificate',
  PROPERTY: 'Property Document',
  CONTRACT: 'Contract Document',
  LEGAL: 'Legal Document',
  IDENTITY: 'Identity Document',
  OTHER: 'Other',
};

// User roles
const USER_ROLES = {
  ADMIN: 'ADMIN',
  ISSUER: 'ISSUER',
  OWNER: 'OWNER',
};

// Certificate statuses
const CERTIFICATE_STATUS = {
  ACTIVE: 'ACTIVE',
  REVOKED: 'REVOKED',
};

// NFT statuses
const NFT_STATUS = {
  ACTIVE: 'ACTIVE',
  INVALID: 'INVALID',
};

// NFT types
const NFT_TYPES = {
  TRANSFERABLE: 'TRANSFERABLE',
  NON_TRANSFERABLE: 'NON_TRANSFERABLE', // Soulbound
};

module.exports = {
  generateId,
  generateSequentialId,
  getTypeCode,
  generateHash,
  parseIdentityFromCert,
  extractUsername,
  formatDate,
  isValidEmail,
  sanitizeInput,
  CERTIFICATE_TYPES,
  CERTIFICATE_TYPE_LABELS,
  USER_ROLES,
  CERTIFICATE_STATUS,
  NFT_STATUS,
  NFT_TYPES,
  TYPE_CODES,
};
