const logger = require('../utils/logger');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { generateHash } = require('../utils/helpers');
const gateway = require('../fabric/gateway');
const ipfsService = require('../services/ipfsService');
const { userCredentials, refreshUsersFromCA } = require('./authController');

// Document types
const DOCUMENT_TYPES = {
  SATBARA_712: '7/12 Satbara',
  PROPERTY_CARD: 'Property Card',
  LAND_RECORD: 'Land Record',
  MUTATION: 'Mutation Record',
  OTHER: 'Other Document',
};

// Helper function to find user by email
const findUserByEmail = async (email, orgName) => {
  await refreshUsersFromCA(orgName);

  for (const [userEmail, userData] of userCredentials.entries()) {
    if (userEmail.toLowerCase() === email.toLowerCase() && userData.orgName === orgName) {
      return userData;
    }
  }
  return null;
};

// Helper to download image from URL and upload to IPFS
const uploadImageToIPFS = async (imageUrl, documentId) => {
  try {
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.statusText}`);
    }

    const contentType = response.headers.get('content-type') || 'image/png';
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to IPFS
    const ipfsResult = await ipfsService.uploadBuffer(
      buffer,
      `${documentId}.${contentType.split('/')[1] || 'png'}`,
      contentType
    );

    return ipfsResult;
  } catch (error) {
    logger.error(`Failed to upload image to IPFS: ${error.message}`);
    throw error;
  }
};

// Create NFT for document with custom metadata
const createDocumentNFT = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    metadata,
    transferable = false,
    recipientName,
    recipientEmail,
  } = req.body;

  const user = req.user;

  // Validate required fields
  if (!title || !title.trim()) {
    throw new ApiError(400, 'Document title is required');
  }

  if (!metadata || typeof metadata !== 'object') {
    throw new ApiError(400, 'Metadata object is required');
  }

  if (!metadata.docImageURL) {
    throw new ApiError(400, 'docImageURL is required in metadata');
  }

  if (!recipientName || !recipientEmail) {
    throw new ApiError(400, 'Recipient name and email are required');
  }

  // Look up recipient user by email
  let recipientId;
  const recipientUser = await findUserByEmail(recipientEmail, user.orgName);
  if (recipientUser) {
    recipientId = recipientUser.userId;
    logger.info(`Found recipient user ${recipientEmail} with userId: ${recipientId}`);
  } else {
    const fabricUserId = recipientEmail.split('@')[0].replace(/[^a-zA-Z0-9]/g, '');
    recipientId = `USER-${fabricUserId.toUpperCase()}-${user.orgName.toUpperCase()}`;
    logger.info(`Recipient user ${recipientEmail} not found, using generated userId: ${recipientId}`);
  }

  // Get sequential IDs from chaincode - use PROPERTY type for land records
  let certificateId, tokenId;
  try {
    certificateId = await gateway.evaluateTransaction(
      user.orgName,
      'GetNextId',
      'CERT',
      'PROPERTY'
    );
    tokenId = await gateway.evaluateTransaction(
      user.orgName,
      'GetNextId',
      'NFT',
      'PROPERTY'
    );
  } catch (error) {
    logger.error(`Failed to get sequential IDs: ${error.message}`);
    throw new ApiError(500, 'Failed to generate document IDs');
  }

  logger.info(`Creating document NFT ${certificateId} for ${recipientName}, transferable: ${transferable}`);

  // Upload document image to IPFS
  let ipfsResult;
  try {
    ipfsResult = await uploadImageToIPFS(metadata.docImageURL, certificateId);
    logger.info(`Document image uploaded to IPFS: ${ipfsResult.uri}`);
  } catch (error) {
    logger.error(`Failed to upload document image: ${error.message}`);
    throw new ApiError(500, 'Failed to upload document image to IPFS. Please ensure the image URL is accessible.');
  }

  // Generate document hash from metadata
  const metadataString = JSON.stringify(metadata);
  const documentHash = generateHash(Buffer.from(metadataString));

  // Prepare certificate data - store all metadata
  const certificate = {
    certificateId,
    type: 'PROPERTY',
    customType: '7/12 Satbara Document',
    title,
    description: description || `NFT for ${title}`,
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
    metadata: {
      ...metadata,
      documentType: '7/12 Satbara',
      originalImageUrl: metadata.docImageURL,
      ipfsImageUrl: ipfsResult.uri,
    },
    documentHash,
    templateId: null,
  };

  // Prepare NFT data
  const nft = {
    tokenId,
    certificateId,
    ownerId: recipientId,
    ownerName: recipientName,
    image: ipfsResult.uri,
    transferable: transferable,
  };

  // Submit to blockchain
  try {
    await gateway.submitTransaction(
      user.orgName,
      'CreateCertificate',
      JSON.stringify(certificate),
      JSON.stringify(nft)
    );
  } catch (error) {
    logger.error(`Failed to create document NFT on blockchain: ${error.message}`);
    throw new ApiError(500, `Failed to create document NFT: ${error.message}`);
  }

  logger.info(`Document NFT ${certificateId} created successfully (transferable: ${transferable})`);

  res.status(201).json({
    success: true,
    message: 'Document NFT created successfully',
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
      verification: {
        certificateId,
        tokenId,
        verifyUrl: `/verify/${certificateId}`,
      },
    },
  });
});

// Get document types
const getDocumentTypes = asyncHandler(async (req, res) => {
  const types = Object.entries(DOCUMENT_TYPES).map(([key, value]) => ({
    value: key,
    label: value,
  }));

  res.json({
    success: true,
    data: types,
  });
});

// Get documents by type (metadata query)
const getDocumentsByType = asyncHandler(async (req, res) => {
  const { documentType } = req.params;
  const user = req.user;

  const queryString = JSON.stringify({
    selector: {
      docType: 'certificate',
      'metadata.documentType': documentType || '7/12 Satbara',
    },
  });

  const documents = await gateway.evaluateTransaction(
    user.orgName,
    'QueryCertificates',
    queryString
  );

  // Get NFTs for each document
  const documentsWithNFTs = await Promise.all(
    (documents || []).map(async (doc) => {
      let nft = null;
      try {
        nft = await gateway.evaluateTransaction(
          user.orgName,
          'GetNFTByCertificate',
          doc.certificateId
        );
      } catch (error) {
        // Ignore
      }
      return {
        certificate: doc,
        nft,
        imageUrl: nft ? ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')) : null,
      };
    })
  );

  res.json({
    success: true,
    data: documentsWithNFTs,
  });
});

module.exports = {
  createDocumentNFT,
  getDocumentTypes,
  getDocumentsByType,
};
