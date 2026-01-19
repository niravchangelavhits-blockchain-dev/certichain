const logger = require('../utils/logger');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const gateway = require('../fabric/gateway');
const ipfsService = require('../services/ipfsService');

// Get NFT by token ID
const getNFT = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const nft = await gateway.evaluateTransaction(
    user.orgName,
    'GetNFT',
    id
  );

  if (!nft) {
    throw new ApiError(404, 'NFT not found');
  }

  // Get associated certificate
  let certificate = null;
  try {
    certificate = await gateway.evaluateTransaction(
      user.orgName,
      'GetCertificate',
      nft.certificateId
    );
  } catch (error) {
    logger.warn(`Certificate not found for NFT ${id}`);
  }

  res.json({
    success: true,
    data: {
      nft,
      certificate,
      imageUrl: ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')),
    },
  });
});

// Get NFTs by owner
const getNFTsByOwner = asyncHandler(async (req, res) => {
  const { ownerId } = req.params;
  const user = req.user;

  const nfts = await gateway.evaluateTransaction(
    user.orgName,
    'GetNFTsByOwner',
    ownerId
  );

  // Enrich with certificate data and image URLs
  const enrichedNFTs = await Promise.all(
    (nfts || []).map(async (nft) => {
      let certificate = null;
      try {
        certificate = await gateway.evaluateTransaction(
          user.orgName,
          'GetCertificate',
          nft.certificateId
        );
      } catch (error) {
        // Ignore
      }
      return {
        nft,
        certificate,
        imageUrl: ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')),
      };
    })
  );

  res.json({
    success: true,
    data: enrichedNFTs,
  });
});

// Get my NFTs (for OWNER role)
const getMyNFTs = asyncHandler(async (req, res) => {
  const user = req.user;

  const nfts = await gateway.evaluateTransaction(
    user.orgName,
    'GetNFTsByOwner',
    user.userId
  );

  // Enrich with certificate data and image URLs
  const enrichedNFTs = await Promise.all(
    (nfts || []).map(async (nft) => {
      let certificate = null;
      try {
        certificate = await gateway.evaluateTransaction(
          user.orgName,
          'GetCertificate',
          nft.certificateId
        );
      } catch (error) {
        // Ignore
      }
      return {
        nft,
        certificate,
        imageUrl: ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')),
      };
    })
  );

  res.json({
    success: true,
    data: enrichedNFTs,
  });
});

// Get NFT by certificate ID
const getNFTByCertificate = asyncHandler(async (req, res) => {
  const { certificateId } = req.params;
  const user = req.user;

  const nft = await gateway.evaluateTransaction(
    user.orgName,
    'GetNFTByCertificate',
    certificateId
  );

  if (!nft) {
    throw new ApiError(404, 'NFT not found for this certificate');
  }

  res.json({
    success: true,
    data: {
      nft,
      imageUrl: ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')),
    },
  });
});

// Transfer NFT to new owner
const transferNFT = asyncHandler(async (req, res) => {
  const { tokenId } = req.params;
  const { newOwnerId, newOwnerName } = req.body;
  const user = req.user;

  if (!newOwnerId || !newOwnerName) {
    throw new ApiError(400, 'New owner ID and name are required');
  }

  // Get the NFT first to check ownership and transferability
  const nft = await gateway.evaluateTransaction(
    user.orgName,
    'GetNFT',
    tokenId
  );

  if (!nft) {
    throw new ApiError(404, 'NFT not found');
  }

  // Check if NFT is transferable
  if (!nft.transferable) {
    throw new ApiError(400, 'This NFT is not transferable (soulbound)');
  }

  // Check if user is the current owner
  if (nft.ownerId !== user.userId && user.role !== 'ADMIN') {
    throw new ApiError(403, 'You are not the owner of this NFT');
  }

  // Perform transfer
  await gateway.submitTransaction(
    user.orgName,
    'TransferNFT',
    tokenId,
    newOwnerId,
    newOwnerName
  );

  logger.info(`NFT ${tokenId} transferred from ${user.userId} to ${newOwnerId}`);

  res.json({
    success: true,
    message: 'NFT transferred successfully',
    data: {
      tokenId,
      previousOwner: {
        ownerId: nft.ownerId,
        ownerName: nft.ownerName,
      },
      newOwner: {
        ownerId: newOwnerId,
        ownerName: newOwnerName,
      },
    },
  });
});

// Get NFT transfer history
const getNFTTransferHistory = asyncHandler(async (req, res) => {
  const { tokenId } = req.params;
  const user = req.user;

  const history = await gateway.evaluateTransaction(
    user.orgName,
    'GetNFTTransferHistory',
    tokenId
  );

  if (!history) {
    throw new ApiError(404, 'NFT not found');
  }

  // Add image URL
  if (history.nft && history.nft.image) {
    history.imageUrl = ipfsService.getGatewayUrl(history.nft.image.replace('ipfs://', ''));
  }

  res.json({
    success: true,
    data: history,
  });
});

// Get NFT ownership chain (simplified view)
const getNFTOwnershipChain = asyncHandler(async (req, res) => {
  const { tokenId } = req.params;
  const user = req.user;

  const nft = await gateway.evaluateTransaction(
    user.orgName,
    'GetNFT',
    tokenId
  );

  if (!nft) {
    throw new ApiError(404, 'NFT not found');
  }

  // Build ownership chain
  const ownershipChain = [];

  // Add original owner (issuer to recipient)
  ownershipChain.push({
    type: 'MINT',
    from: {
      id: nft.mintedBy,
      name: 'Issuer',
    },
    to: {
      id: nft.originalOwner.ownerId,
      name: nft.originalOwner.ownerName,
    },
    timestamp: nft.mintedAt,
    txId: nft.txId,
  });

  // Add all transfers
  if (nft.previousOwners && nft.previousOwners.length > 0) {
    for (let i = 0; i < nft.previousOwners.length; i++) {
      const prevOwner = nft.previousOwners[i];
      const nextOwner = i < nft.previousOwners.length - 1
        ? nft.previousOwners[i + 1]
        : nft.currentOwner;

      ownershipChain.push({
        type: 'TRANSFER',
        from: {
          id: prevOwner.ownerId,
          name: prevOwner.ownerName,
        },
        to: {
          id: nextOwner.ownerId,
          name: nextOwner.ownerName,
        },
        timestamp: nextOwner.ownedAt,
        txId: nextOwner.transferTxId,
      });
    }
  }

  res.json({
    success: true,
    data: {
      tokenId: nft.tokenId,
      certificateId: nft.certificateId,
      transferable: nft.transferable,
      transferCount: nft.transferCount || 0,
      currentOwner: nft.currentOwner,
      originalOwner: nft.originalOwner,
      ownershipChain,
      imageUrl: ipfsService.getGatewayUrl(nft.image.replace('ipfs://', '')),
    },
  });
});

module.exports = {
  getNFT,
  getNFTsByOwner,
  getMyNFTs,
  getNFTByCertificate,
  transferNFT,
  getNFTTransferHistory,
  getNFTOwnershipChain,
};
