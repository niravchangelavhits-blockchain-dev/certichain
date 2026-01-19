const logger = require('../utils/logger');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const gateway = require('../fabric/gateway');
const ipfsService = require('../services/ipfsService');
const { generateHash } = require('../utils/helpers');

// Verify certificate (public - no auth required)
const verifyCertificate = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Use org1 for public verification
  const orgName = 'org1';

  try {
    const result = await gateway.evaluateTransaction(
      orgName,
      'VerifyCertificate',
      id
    );

    if (!result) {
      return res.json({
        success: true,
        data: {
          valid: false,
          message: 'Certificate not found',
          verifiedAt: new Date().toISOString(),
        },
      });
    }

    // Add image URL if NFT exists
    if (result.nft && result.nft.image) {
      result.imageUrl = ipfsService.getGatewayUrl(
        result.nft.image.replace('ipfs://', '')
      );
    }

    logger.info(`Certificate ${id} verified: ${result.valid ? 'VALID' : 'INVALID'}`);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error(`Verification failed for ${id}: ${error.message}`);

    res.json({
      success: true,
      data: {
        valid: false,
        message: error.message.includes('does not exist')
          ? 'Certificate not found'
          : 'Verification failed',
        verifiedAt: new Date().toISOString(),
      },
    });
  }
});

// Verify NFT (public - no auth required)
const verifyNFT = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Use org1 for public verification
  const orgName = 'org1';

  try {
    const result = await gateway.evaluateTransaction(
      orgName,
      'VerifyNFT',
      id
    );

    if (!result) {
      return res.json({
        success: true,
        data: {
          valid: false,
          message: 'NFT not found',
          verifiedAt: new Date().toISOString(),
        },
      });
    }

    // Add image URL if NFT exists
    if (result.nft && result.nft.image) {
      result.imageUrl = ipfsService.getGatewayUrl(
        result.nft.image.replace('ipfs://', '')
      );
    }

    // Add ownership info
    if (result.nft) {
      result.ownershipInfo = {
        currentOwner: result.nft.currentOwner,
        originalOwner: result.nft.originalOwner,
        transferable: result.nft.transferable,
        transferCount: result.nft.transferCount || 0,
      };
    }

    logger.info(`NFT ${id} verified: ${result.valid ? 'VALID' : 'INVALID'}`);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error(`NFT verification failed for ${id}: ${error.message}`);

    res.json({
      success: true,
      data: {
        valid: false,
        message: error.message.includes('does not exist')
          ? 'NFT not found'
          : 'Verification failed',
        verifiedAt: new Date().toISOString(),
      },
    });
  }
});

// Verify by transaction hash (public - no auth required)
const verifyByTransactionHash = asyncHandler(async (req, res) => {
  const { txHash } = req.params;

  // Use org1 for public verification
  const orgName = 'org1';

  try {
    const result = await gateway.evaluateTransaction(
      orgName,
      'VerifyByTransactionId',
      txHash
    );

    if (!result) {
      return res.json({
        success: true,
        data: {
          valid: false,
          message: 'No certificate found for this transaction',
          verifiedAt: new Date().toISOString(),
        },
      });
    }

    // Add image URL if NFT exists
    if (result.nft && result.nft.image) {
      result.imageUrl = ipfsService.getGatewayUrl(
        result.nft.image.replace('ipfs://', '')
      );
    }

    logger.info(`Transaction ${txHash} verified: ${result.valid ? 'VALID' : 'INVALID'}`);

    res.json({
      success: true,
      data: {
        ...result,
        transactionId: txHash,
      },
    });
  } catch (error) {
    logger.error(`Transaction verification failed for ${txHash}: ${error.message}`);

    res.json({
      success: true,
      data: {
        valid: false,
        message: 'Transaction not found or verification failed',
        verifiedAt: new Date().toISOString(),
      },
    });
  }
});

// Verify document hash
const verifyDocumentHash = asyncHandler(async (req, res) => {
  const { certificateId, documentHash } = req.body;

  if (!certificateId || !documentHash) {
    throw new ApiError(400, 'Certificate ID and document hash are required');
  }

  // Use org1 for public verification
  const orgName = 'org1';

  try {
    const certificate = await gateway.evaluateTransaction(
      orgName,
      'GetCertificate',
      certificateId
    );

    if (!certificate) {
      return res.json({
        success: true,
        data: {
          valid: false,
          message: 'Certificate not found',
          verifiedAt: new Date().toISOString(),
        },
      });
    }

    const hashMatch = certificate.documentHash === documentHash;

    res.json({
      success: true,
      data: {
        valid: hashMatch && certificate.status === 'ACTIVE',
        hashMatch,
        certificateStatus: certificate.status,
        message: hashMatch
          ? certificate.status === 'ACTIVE'
            ? 'Document hash verified and certificate is active'
            : 'Document hash matches but certificate is revoked'
          : 'Document hash does not match',
        verifiedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    logger.error(`Hash verification failed: ${error.message}`);
    throw new ApiError(500, 'Verification failed');
  }
});

// Get verification page data
const getVerificationData = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { type } = req.query; // 'certificate', 'nft', or 'transaction'

  // Use org1 for public verification
  const orgName = 'org1';

  try {
    let result;

    if (type === 'nft') {
      result = await gateway.evaluateTransaction(orgName, 'VerifyNFT', id);
    } else if (type === 'transaction') {
      result = await gateway.evaluateTransaction(orgName, 'VerifyByTransactionId', id);
    } else {
      result = await gateway.evaluateTransaction(orgName, 'VerifyCertificate', id);
    }

    if (!result) {
      return res.json({
        success: true,
        data: {
          valid: false,
          message: `${type === 'nft' ? 'NFT' : type === 'transaction' ? 'Transaction' : 'Certificate'} not found`,
        },
      });
    }

    // Prepare display data
    const displayData = {
      valid: result.valid,
      message: result.message,
      verifiedAt: result.verifiedAt,
      verificationType: type || 'certificate',
    };

    if (result.certificate) {
      displayData.certificate = {
        id: result.certificate.certificateId,
        type: result.certificate.type,
        customType: result.certificate.customType,
        title: result.certificate.title,
        description: result.certificate.description,
        recipientName: result.certificate.recipient?.name,
        issuerName: result.certificate.issuer?.name,
        issuerOrganization: result.certificate.issuer?.organizationName,
        issuedAt: result.certificate.issuedAt,
        status: result.certificate.status,
        documentHash: result.certificate.documentHash,
        txId: result.certificate.txId,
      };
    }

    if (result.nft) {
      displayData.nft = {
        id: result.nft.tokenId,
        ownerName: result.nft.ownerName,
        currentOwner: result.nft.currentOwner,
        originalOwner: result.nft.originalOwner,
        transferable: result.nft.transferable,
        transferCount: result.nft.transferCount || 0,
        status: result.nft.status,
        mintedAt: result.nft.mintedAt,
        txId: result.nft.txId,
      };
      displayData.imageUrl = ipfsService.getGatewayUrl(
        result.nft.image.replace('ipfs://', '')
      );
    }

    res.json({
      success: true,
      data: displayData,
    });
  } catch (error) {
    logger.error(`Verification data fetch failed for ${id}: ${error.message}`);

    res.json({
      success: true,
      data: {
        valid: false,
        message: 'Unable to verify. Please try again.',
      },
    });
  }
});

// Universal verify endpoint - accepts certificate ID, NFT ID, or transaction hash
const universalVerify = asyncHandler(async (req, res) => {
  const { identifier } = req.params;

  // Use org1 for public verification
  const orgName = 'org1';

  let result = null;
  let verificationType = null;

  // Try to identify the type based on prefix
  if (identifier.startsWith('CERT-')) {
    verificationType = 'certificate';
    try {
      result = await gateway.evaluateTransaction(orgName, 'VerifyCertificate', identifier);
    } catch (error) {
      logger.debug(`Not a certificate ID: ${identifier}`);
    }
  } else if (identifier.startsWith('NFT-')) {
    verificationType = 'nft';
    try {
      result = await gateway.evaluateTransaction(orgName, 'VerifyNFT', identifier);
    } catch (error) {
      logger.debug(`Not an NFT ID: ${identifier}`);
    }
  } else {
    // Assume it's a transaction hash
    verificationType = 'transaction';
    try {
      result = await gateway.evaluateTransaction(orgName, 'VerifyByTransactionId', identifier);
    } catch (error) {
      logger.debug(`Not a transaction hash: ${identifier}`);
    }
  }

  // If still no result, try other methods
  if (!result || !result.valid) {
    // Try certificate
    if (verificationType !== 'certificate') {
      try {
        const certResult = await gateway.evaluateTransaction(orgName, 'VerifyCertificate', identifier);
        if (certResult && certResult.valid) {
          result = certResult;
          verificationType = 'certificate';
        }
      } catch (error) {
        // Ignore
      }
    }

    // Try NFT
    if (!result && verificationType !== 'nft') {
      try {
        const nftResult = await gateway.evaluateTransaction(orgName, 'VerifyNFT', identifier);
        if (nftResult && nftResult.valid) {
          result = nftResult;
          verificationType = 'nft';
        }
      } catch (error) {
        // Ignore
      }
    }
  }

  if (!result) {
    return res.json({
      success: true,
      data: {
        valid: false,
        message: 'No certificate, NFT, or transaction found with this identifier',
        verifiedAt: new Date().toISOString(),
      },
    });
  }

  // Add image URL if NFT exists
  if (result.nft && result.nft.image) {
    result.imageUrl = ipfsService.getGatewayUrl(
      result.nft.image.replace('ipfs://', '')
    );
  }

  res.json({
    success: true,
    data: {
      ...result,
      verificationType,
      identifier,
    },
  });
});

module.exports = {
  verifyCertificate,
  verifyNFT,
  verifyByTransactionHash,
  verifyDocumentHash,
  getVerificationData,
  universalVerify,
};
