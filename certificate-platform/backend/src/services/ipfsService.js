const fs = require('fs');
const path = require('path');
const config = require('../config');
const logger = require('../utils/logger');

// Pinata SDK
let pinata = null;

// Initialize Pinata client
const initPinata = async () => {
  if (pinata) return pinata;

  try {
    const { PinataSDK } = await import('pinata-web3');
    pinata = new PinataSDK({
      pinataJwt: config.pinata.jwt,
      pinataGateway: 'gateway.pinata.cloud',
    });
    logger.info('Pinata client initialized');
    return pinata;
  } catch (error) {
    logger.error(`Failed to initialize Pinata: ${error.message}`);
    throw error;
  }
};

// Upload file to IPFS
const uploadFile = async (filePath, fileName) => {
  try {
    const client = await initPinata();
    const fileStream = fs.createReadStream(filePath);

    const result = await client.upload.file(fileStream, {
      pinataMetadata: {
        name: fileName,
      },
    });

    logger.info(`File uploaded to IPFS: ${result.IpfsHash}`);

    return {
      cid: result.IpfsHash,
      uri: `ipfs://${result.IpfsHash}`,
      gateway: `https://gateway.pinata.cloud/ipfs/${result.IpfsHash}`,
    };
  } catch (error) {
    logger.error(`Failed to upload file to IPFS: ${error.message}`);
    throw error;
  }
};

// Upload buffer to IPFS
const uploadBuffer = async (buffer, fileName, mimeType = 'image/png') => {
  try {
    const client = await initPinata();

    // Create a Blob from buffer
    const blob = new Blob([buffer], { type: mimeType });
    const file = new File([blob], fileName, { type: mimeType });

    const result = await client.upload.file(file, {
      pinataMetadata: {
        name: fileName,
      },
    });

    logger.info(`Buffer uploaded to IPFS: ${result.IpfsHash}`);

    return {
      cid: result.IpfsHash,
      uri: `ipfs://${result.IpfsHash}`,
      gateway: `https://gateway.pinata.cloud/ipfs/${result.IpfsHash}`,
    };
  } catch (error) {
    logger.error(`Failed to upload buffer to IPFS: ${error.message}`);
    throw error;
  }
};

// Upload JSON metadata to IPFS
const uploadJSON = async (jsonData, name) => {
  try {
    const client = await initPinata();

    const result = await client.upload.json(jsonData, {
      pinataMetadata: {
        name: name,
      },
    });

    logger.info(`JSON uploaded to IPFS: ${result.IpfsHash}`);

    return {
      cid: result.IpfsHash,
      uri: `ipfs://${result.IpfsHash}`,
      gateway: `https://gateway.pinata.cloud/ipfs/${result.IpfsHash}`,
    };
  } catch (error) {
    logger.error(`Failed to upload JSON to IPFS: ${error.message}`);
    throw error;
  }
};

// Get file from IPFS
const getFile = async (cid) => {
  try {
    const client = await initPinata();
    const result = await client.gateways.get(cid);
    return result.data;
  } catch (error) {
    logger.error(`Failed to get file from IPFS: ${error.message}`);
    throw error;
  }
};

// Unpin file from IPFS
const unpinFile = async (cid) => {
  try {
    const client = await initPinata();
    await client.unpin([cid]);
    logger.info(`File unpinned from IPFS: ${cid}`);
    return true;
  } catch (error) {
    logger.error(`Failed to unpin file: ${error.message}`);
    throw error;
  }
};

// List pinned files
const listPinnedFiles = async (options = {}) => {
  try {
    const client = await initPinata();
    const result = await client.listFiles().pageLimit(options.limit || 10);
    return result;
  } catch (error) {
    logger.error(`Failed to list pinned files: ${error.message}`);
    throw error;
  }
};

// Generate IPFS gateway URL with fallbacks
const getGatewayUrl = (cid) => {
  if (!cid) return null;
  
  // Remove ipfs:// prefix if present
  const cleanCid = cid.replace('ipfs://', '');
  
  // Try multiple gateways in order of preference
  const gateways = [
    `https://gateway.pinata.cloud/ipfs/${cleanCid}`,
    `https://ipfs.io/ipfs/${cleanCid}`,
    `https://cloudflare-ipfs.com/ipfs/${cleanCid}`,
    `https://dweb.link/ipfs/${cleanCid}`,
  ];
  
  return gateways[0]; // Return primary gateway
};

// Get all gateway URLs for fallback
const getAllGatewayUrls = (cid) => {
  if (!cid) return [];
  
  const cleanCid = cid.replace('ipfs://', '');
  
  return [
    `https://gateway.pinata.cloud/ipfs/${cleanCid}`,
    `https://ipfs.io/ipfs/${cleanCid}`,
    `https://cloudflare-ipfs.com/ipfs/${cleanCid}`,
    `https://dweb.link/ipfs/${cleanCid}`,
  ];
};

module.exports = {
  initPinata,
  uploadFile,
  uploadBuffer,
  uploadJSON,
  getFile,
  unpinFile,
  listPinnedFiles,
  getGatewayUrl,
  getAllGatewayUrls,
};
