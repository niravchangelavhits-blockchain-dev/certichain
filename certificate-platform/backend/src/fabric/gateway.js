const grpc = require('@grpc/grpc-js');
const { connect, signers } = require('@hyperledger/fabric-gateway');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const logger = require('../utils/logger');

// Store active connections
const connections = new Map();

// Get the first file in directory (for keystore)
const getFirstFileInDir = (dirPath) => {
  const files = fs.readdirSync(dirPath);
  if (files.length === 0) {
    throw new Error(`No files found in directory: ${dirPath}`);
  }
  return path.join(dirPath, files[0]);
};

// Create gRPC client for peer
const createGrpcClient = async (orgConfig) => {
  const tlsCertPath = orgConfig.getTlsCertPath();
  const tlsRootCert = fs.readFileSync(tlsCertPath);
  const tlsCredentials = grpc.credentials.createSsl(tlsRootCert);

  // Extract address from URL (remove protocol)
  const peerAddress = orgConfig.peerEndpoint.replace(/^grpcs?:\/\//, '');

  return new grpc.Client(
    peerAddress,
    tlsCredentials,
    {
      'grpc.ssl_target_name_override': orgConfig.peerHostAlias,
    }
  );
};

// Create identity from certificate
const createIdentity = (certPath, mspId) => {
  const certPEM = fs.readFileSync(certPath).toString();
  return { mspId, credentials: Buffer.from(certPEM) };
};

// Create signer from private key
const createSigner = (keyPath) => {
  let keyPEM;

  // Check if keyPath is a directory
  if (fs.statSync(keyPath).isDirectory()) {
    const keyFile = getFirstFileInDir(keyPath);
    keyPEM = fs.readFileSync(keyFile).toString();
  } else {
    keyPEM = fs.readFileSync(keyPath).toString();
  }

  const privateKey = crypto.createPrivateKey(keyPEM);
  return signers.newPrivateKeySigner(privateKey);
};

// Connect to Fabric network for a specific organization
const connectToNetwork = async (orgName, userCertPath = null, userKeyPath = null) => {
  const connectionKey = `${orgName}-${userCertPath || 'admin'}`;

  // Return existing connection if available
  if (connections.has(connectionKey)) {
    return connections.get(connectionKey);
  }

  const orgConfig = config.fabric[orgName];
  if (!orgConfig) {
    throw new Error(`Unknown organization: ${orgName}`);
  }

  try {
    // Use provided paths or default to admin
    const certPath = userCertPath || orgConfig.getCertPath();
    const keyPath = userKeyPath || orgConfig.getKeyPath();

    // Create gRPC client
    const client = await createGrpcClient(orgConfig);

    // Create identity and signer
    const identity = createIdentity(certPath, orgConfig.mspId);
    const signer = createSigner(keyPath);

    // Connect to gateway
    const gateway = connect({
      client,
      identity,
      signer,
      evaluateOptions: () => ({ deadline: Date.now() + 60000 }),
      endorseOptions: () => ({ deadline: Date.now() + 60000 }),
      submitOptions: () => ({ deadline: Date.now() + 60000 }),
      commitStatusOptions: () => ({ deadline: Date.now() + 120000 }),
    });

    // Get network and contract
    const network = gateway.getNetwork(config.fabric.channelName);
    const contract = network.getContract(config.fabric.chaincodeName);

    const connection = {
      gateway,
      network,
      contract,
      client,
      mspId: orgConfig.mspId,
    };

    connections.set(connectionKey, connection);
    logger.info(`Connected to Fabric network for ${orgName}`);

    return connection;
  } catch (error) {
    logger.error(`Failed to connect to network for ${orgName}: ${error.message}`);
    throw error;
  }
};

// Get contract for transaction submission
const getContract = async (orgName, userCertPath = null, userKeyPath = null) => {
  const connection = await connectToNetwork(orgName, userCertPath, userKeyPath);
  return connection.contract;
};

// Submit transaction
const submitTransaction = async (orgName, functionName, ...args) => {
  const contract = await getContract(orgName);

  try {
    logger.debug(`Submitting transaction: ${functionName}`);
    const result = await contract.submitTransaction(functionName, ...args);
    return result.toString() ? JSON.parse(result.toString()) : null;
  } catch (error) {
    logger.error(`Transaction failed: ${error.message}`);
    throw error;
  }
};

// Evaluate transaction (query)
const evaluateTransaction = async (orgName, functionName, ...args) => {
  const contract = await getContract(orgName);

  try {
    logger.debug(`Evaluating transaction: ${functionName}`);
    const result = await contract.evaluateTransaction(functionName, ...args);
    const resultString = result.toString();
    logger.debug(`Chaincode response: ${resultString}`);
    
    if (!resultString) {
      return null;
    }
    
    // Check if it's a byte array (comma-separated numbers)
    if (resultString.includes(',') && /^\d+(,\d+)*$/.test(resultString.trim())) {
      logger.debug('Detected byte array response, converting to string');
      const bytes = resultString.split(',').map(Number);
      const decodedString = Buffer.from(bytes).toString('utf8');
      logger.debug(`Decoded response: ${decodedString}`);
      
      try {
        return JSON.parse(decodedString);
      } catch (parseError) {
        logger.warn(`Non-JSON decoded response: ${decodedString}`);
        return decodedString;
      }
    }
    
    try {
      return JSON.parse(resultString);
    } catch (parseError) {
      logger.warn(`Non-JSON response from chaincode: ${resultString}`);
      // Return as string if not JSON
      return resultString;
    }
  } catch (error) {
    logger.error(`Query failed: ${error.message}`);
    throw error;
  }
};

// Close all connections
const closeConnections = () => {
  for (const [key, connection] of connections) {
    try {
      connection.gateway.close();
      connection.client.close();
      logger.info(`Closed connection: ${key}`);
    } catch (error) {
      logger.error(`Error closing connection ${key}: ${error.message}`);
    }
  }
  connections.clear();
};

// Handle process termination
process.on('SIGINT', () => {
  closeConnections();
  process.exit(0);
});

process.on('SIGTERM', () => {
  closeConnections();
  process.exit(0);
});

module.exports = {
  connectToNetwork,
  getContract,
  submitTransaction,
  evaluateTransaction,
  closeConnections,
};
