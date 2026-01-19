const logger = require('../utils/logger');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { generateHash, CERTIFICATE_TYPES } = require('../utils/helpers');
const gateway = require('../fabric/gateway');
const ipfsService = require('../services/ipfsService');
const imageService = require('../services/imageService');
const { userCredentials, refreshUsersFromCA } = require('./authController');

// Helper function to find user by email
const findUserByEmail = async (email, orgName) => {
  // Refresh users from CA to ensure we have the latest
  await refreshUsersFromCA(orgName);

  // Search in userCredentials
  for (const [userEmail, userData] of userCredentials.entries()) {
    if (userEmail.toLowerCase() === email.toLowerCase() && userData.orgName === orgName) {
      return userData;
    }
  }
  return null;
};

// Issue a new certificate
const issueCertificate = asyncHandler(async (req, res) => {
  const {
    type,
    customType, // For "OTHER" type
    title,
    description,
    recipientId: providedRecipientId,
    recipientName,
    recipientEmail,
    templateId,
    transferable = false, // Default to non-transferable (soulbound)
    metadata = {},
  } = req.body;

  const user = req.user;

  // Validate type
  const certType = type || 'OTHER';
  const displayType = certType === 'OTHER' && customType ? customType : certType;

  // Look up recipient user by email to get their actual userId
  // This ensures certificates are properly linked to users after restarts
  let recipientId = providedRecipientId;
  if (recipientEmail) {
    const recipientUser = await findUserByEmail(recipientEmail, user.orgName);
    if (recipientUser) {
      recipientId = recipientUser.userId;
      logger.info(`Found recipient user ${recipientEmail} with userId: ${recipientId}`);
    } else {
      // If user not found in the system, generate a consistent userId based on email
      // This allows pre-issuing certificates for users who haven't registered yet
      const fabricUserId = recipientEmail.split('@')[0].replace(/[^a-zA-Z0-9]/g, '');
      recipientId = `USER-${fabricUserId.toUpperCase()}-${user.orgName.toUpperCase()}`;
      logger.info(`Recipient user ${recipientEmail} not found, using generated userId: ${recipientId}`);
    }
  } else if (!recipientId) {
    throw new ApiError(400, 'Either recipientEmail or recipientId is required');
  }

  // Get sequential IDs from chaincode
  let certificateId, tokenId;
  try {
    certificateId = await gateway.evaluateTransaction(
      user.orgName,
      'GetNextId',
      'CERT',
      certType
    );
    tokenId = await gateway.evaluateTransaction(
      user.orgName,
      'GetNextId',
      'NFT',
      certType
    );
  } catch (error) {
    logger.error(`Failed to get sequential IDs: ${error.message}`);
    throw new ApiError(500, 'Failed to generate certificate IDs');
  }

  logger.info(`Issuing certificate ${certificateId} for ${recipientName}, transferable: ${transferable}`);

  // Load template if provided
  let templateSvg = null;
  if (templateId && templateId !== 'default') {
    try {
      const template = await gateway.evaluateTransaction(
        user.orgName,
        'GetTemplate',
        templateId
      );
      if (template && template.svgUri) {
        templateSvg = await imageService.loadTemplate(template.svgUri);
      }
    } catch (error) {
      logger.warn(`Failed to load template: ${error.message}, using default`);
    }
  }

  // Generate certificate image
  const issueDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Prepare image values - for transferable NFTs, don't include recipient details in image
  const imageValues = {
    // Short placeholders (default template)
    TYPE: displayType,
    TITLE: title,
    DESCRIPTION: description,
    ISSUER: user.name,
    DATE: issueDate,
    CERTIFICATE_ID: certificateId,
    // Extended placeholders (user templates)
    CERTIFICATE_TYPE: displayType,
    CERTIFICATE_TITLE: title,
    CERTIFICATE_DESCRIPTION: description,
    ISSUER_NAME: user.name,
    ISSUER_ORGANIZATION: user.orgName || user.organization || '',
    ISSUE_DATE: issueDate,
    CERTIFICATE_STATUS: 'ACTIVE',
    // Spread any additional metadata
    ...metadata,
  };

  // Only include recipient info in image if NOT transferable
  if (!transferable) {
    imageValues.NAME = recipientName;
    imageValues.RECIPIENT_NAME = recipientName;
    imageValues.RECIPIENT_EMAIL = recipientEmail;
  } else {
    // For transferable NFTs, show generic text or leave blank
    imageValues.NAME = ''; // Will be managed on blockchain
    imageValues.RECIPIENT_NAME = '';
    imageValues.RECIPIENT_EMAIL = '';
  }

  const { buffer: imageBuffer, svg } = await imageService.generateCertificateImage(
    templateSvg,
    imageValues
  );

  // Upload image to IPFS
  const ipfsResult = await ipfsService.uploadBuffer(
    imageBuffer,
    `${certificateId}.png`,
    'image/png'
  );

  // Generate document hash
  const documentHash = generateHash(imageBuffer);

  // Prepare certificate data
  const certificate = {
    certificateId,
    type: certType,
    customType: certType === 'OTHER' ? customType : '',
    title,
    description,
    issuer: {
      issuerId: user.orgId,
      name: user.name,
      organizationName: user.orgName || '',
    },
    recipient: {
      recipientId,
      name: recipientName,
      email: recipientEmail,
    },
    metadata,
    documentHash,
    templateId: templateId || null,
  };

  // Prepare NFT data with transferable flag
  const nft = {
    tokenId,
    certificateId,
    ownerId: recipientId,
    ownerName: recipientName,
    image: ipfsResult.uri,
    transferable: transferable,
  };

  // Submit to blockchain
  await gateway.submitTransaction(
    user.orgName,
    'CreateCertificate',
    JSON.stringify(certificate),
    JSON.stringify(nft)
  );

  logger.info(`Certificate ${certificateId} issued successfully (transferable: ${transferable})`);

  res.status(201).json({
    success: true,
    message: 'Certificate issued successfully',
    data: {
      certificate: {
        ...certificate,
        status: 'ACTIVE',
        issuedAt: new Date().toISOString(),
      },
      nft: {
        ...nft,
        status: 'ACTIVE',
        mintedAt: new Date().toISOString(),
        imageUrl: ipfsResult.gateway,
        transferable: transferable,
      },
    },
  });
});

// Get certificate by ID
const getCertificate = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const certificate = await gateway.evaluateTransaction(
    user.orgName,
    'GetCertificate',
    id
  );

  if (!certificate) {
    throw new ApiError(404, 'Certificate not found');
  }

  // Get associated NFT
  let nft = null;
  try {
    nft = await gateway.evaluateTransaction(
      user.orgName,
      'GetNFTByCertificate',
      id
    );
  } catch (error) {
    logger.warn(`No NFT found for certificate ${id}`);
  }

  res.json({
    success: true,
    data: {
      certificate,
      nft,
      imageUrl: nft ? ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')) : null,
    },
  });
});

// Get certificates by owner
const getCertificatesByOwner = asyncHandler(async (req, res) => {
  const { ownerId } = req.params;
  const user = req.user;

  const certificates = await gateway.evaluateTransaction(
    user.orgName,
    'GetCertificatesByOwner',
    ownerId
  );

  // Get NFTs for each certificate
  const certificatesWithNFTs = await Promise.all(
    (certificates || []).map(async (cert) => {
      let nft = null;
      try {
        nft = await gateway.evaluateTransaction(
          user.orgName,
          'GetNFTByCertificate',
          cert.certificateId
        );
      } catch (error) {
        // Ignore
      }
      return {
        certificate: cert,
        nft,
        imageUrl: nft ? ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')) : null,
      };
    })
  );

  res.json({
    success: true,
    data: certificatesWithNFTs,
  });
});

// Get certificates by issuer
const getCertificatesByIssuer = asyncHandler(async (req, res) => {
  const { issuerId } = req.params;
  const user = req.user;

  const queryIssuerId = issuerId || user.orgId;
  logger.info(`GetCertificatesByIssuer called with issuerId: ${queryIssuerId}`);

  const certificates = await gateway.evaluateTransaction(
    user.orgName,
    'GetCertificatesByIssuer',
    queryIssuerId
  );

  logger.info(`GetCertificatesByIssuer returned ${certificates ? certificates.length : 0} certificates`);

  res.json({
    success: true,
    data: certificates || [],
  });
});

// Revoke certificate
const revokeCertificate = asyncHandler(async (req, res) => {
  const { certificateId } = req.params;
  const user = req.user;

  // Only ADMIN or ISSUER can revoke
  if (!['ADMIN', 'ISSUER'].includes(user.role)) {
    throw new ApiError(403, 'Only administrators or issuers can revoke certificates');
  }

  await gateway.submitTransaction(
    user.orgName,
    'RevokeCertificate',
    certificateId
  );

  logger.info(`Certificate ${certificateId} revoked by ${user.email}`);

  res.json({
    success: true,
    message: 'Certificate revoked successfully',
  });
});

// Get certificate history
const getCertificateHistory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const history = await gateway.evaluateTransaction(
    user.orgName,
    'GetCertificateHistory',
    id
  );

  res.json({
    success: true,
    data: history || [],
  });
});

// Get my certificates (for OWNER role)
const getMyCertificates = asyncHandler(async (req, res) => {
  const user = req.user;

  // Try to get certificates by userId first
  let certificates = await gateway.evaluateTransaction(
    user.orgName,
    'GetCertificatesByOwner',
    user.userId
  );

  // If no certificates found, try searching by email (for backwards compatibility)
  // This handles cases where certificates were issued with old userId format
  if ((!certificates || certificates.length === 0) && user.email) {
    logger.info(`No certificates found by userId, trying email lookup for ${user.email}`);

    // Query by recipient email using rich query
    const queryString = JSON.stringify({
      selector: {
        docType: 'certificate',
        'recipient.email': user.email
      }
    });

    try {
      certificates = await gateway.evaluateTransaction(
        user.orgName,
        'QueryCertificates',
        queryString
      );
      logger.info(`Found ${certificates?.length || 0} certificates by email lookup`);
    } catch (error) {
      logger.warn(`Email lookup failed: ${error.message}`);
    }
  }

  // Get NFTs for each certificate
  const certificatesWithNFTs = await Promise.all(
    (certificates || []).map(async (cert) => {
      let nft = null;
      try {
        nft = await gateway.evaluateTransaction(
          user.orgName,
          'GetNFTByCertificate',
          cert.certificateId
        );
      } catch (error) {
        // Ignore
      }
      return {
        certificate: cert,
        nft,
        imageUrl: nft ? ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')) : null,
      };
    })
  );

  res.json({
    success: true,
    data: certificatesWithNFTs,
  });
});

// Search certificates with pagination
const searchCertificates = asyncHandler(async (req, res) => {
  const { searchType, searchValue, status, page = 1, pageSize = 10 } = req.query;
  const user = req.user;
  const bookmark = req.query.bookmark || '';

  const result = await gateway.evaluateTransaction(
    user.orgName,
    'SearchCertificates',
    searchType || '',
    searchValue || '',
    status || '',
    parseInt(pageSize),
    bookmark
  );

  res.json({
    success: true,
    data: result,
  });
});

// Get certificate types
const getCertificateTypes = asyncHandler(async (req, res) => {
  const types = Object.entries(CERTIFICATE_TYPES).map(([key, value]) => ({
    value: key,
    label: value,
    isCustom: key === 'OTHER',
  }));

  res.json({
    success: true,
    data: types,
  });
});

module.exports = {
  issueCertificate,
  getCertificate,
  getCertificatesByOwner,
  getCertificatesByIssuer,
  revokeCertificate,
  getCertificateHistory,
  getMyCertificates,
  searchCertificates,
  getCertificateTypes,
};
