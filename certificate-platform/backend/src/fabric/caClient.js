const FabricCAServices = require('fabric-ca-client');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const logger = require('../utils/logger');

// CA client instances
const caClients = new Map();

// Initialize CA client for an organization
const initCAClient = (orgName) => {
  if (caClients.has(orgName)) {
    return caClients.get(orgName);
  }

  const orgConfig = config.fabric[orgName];
  if (!orgConfig) {
    throw new Error(`Unknown organization: ${orgName}`);
  }

  try {
    // Read CA root certificate
    const caCertPath = orgConfig.getCaRootCertPath();

    let caCert;
    if (fs.existsSync(caCertPath)) {
      caCert = fs.readFileSync(caCertPath).toString();
    }

    // Create CA client
    const caClient = new FabricCAServices(
      orgConfig.caUrl,
      caCert ? { trustedRoots: [caCert], verify: false } : { verify: false },
      orgConfig.caName
    );

    caClients.set(orgName, caClient);
    logger.info(`Initialized CA client for ${orgName}`);

    return caClient;
  } catch (error) {
    logger.error(`Failed to initialize CA client for ${orgName}: ${error.message}`);
    throw error;
  }
};

// Enroll admin user (bootstrap)
const enrollAdmin = async (orgName, adminId = 'admin', adminSecret = 'adminpw') => {
  const caClient = initCAClient(orgName);
  const orgConfig = config.fabric[orgName];

  try {
    // Enroll admin
    const enrollment = await caClient.enroll({
      enrollmentID: adminId,
      enrollmentSecret: adminSecret,
    });

    const identity = {
      credentials: {
        certificate: enrollment.certificate,
        privateKey: enrollment.key.toBytes(),
      },
      mspId: orgConfig.mspId,
      type: 'X.509',
    };

    logger.info(`Admin enrolled successfully for ${orgName}`);
    return identity;
  } catch (error) {
    logger.error(`Failed to enroll admin for ${orgName}: ${error.message}`);
    throw error;
  }
};

// Register a new user with the CA
const registerUser = async (orgName, adminIdentity, userId, userSecret, role = 'client', affiliation = null) => {
  const caClient = initCAClient(orgName);
  const orgConfig = config.fabric[orgName];

  try {
    // Create admin user context for registration
    const adminUser = await createUserContext(adminIdentity, 'admin', orgConfig.mspId);

    // Register user
    const secret = await caClient.register(
      {
        enrollmentID: userId,
        enrollmentSecret: userSecret,
        role: role,
        affiliation: affiliation || orgConfig.department,
        attrs: [
          { name: 'role', value: role, ecert: true },
        ],
      },
      adminUser
    );

    logger.info(`User ${userId} registered successfully for ${orgName}`);
    return secret;
  } catch (error) {
    if (error.message.includes('already registered')) {
      logger.warn(`User ${userId} already registered`);
      return userSecret;
    }
    logger.error(`Failed to register user ${userId}: ${error.message}`);
    throw error;
  }
};

// Enroll a registered user
const enrollUser = async (orgName, userId, userSecret) => {
  const caClient = initCAClient(orgName);
  const orgConfig = config.fabric[orgName];

  try {
    const enrollment = await caClient.enroll({
      enrollmentID: userId,
      enrollmentSecret: userSecret,
    });

    const identity = {
      credentials: {
        certificate: enrollment.certificate,
        privateKey: enrollment.key.toBytes(),
      },
      mspId: orgConfig.mspId,
      type: 'X.509',
      userId: userId,
    };

    logger.info(`User ${userId} enrolled successfully for ${orgName}`);
    return identity;
  } catch (error) {
    logger.error(`Failed to enroll user ${userId}: ${error.message}`);
    throw error;
  }
};

// Create user context from identity
const createUserContext = async (identity, name, mspId) => {
  const { User } = await import('fabric-common');

  const user = User.createUser(
    name,
    '',
    mspId,
    identity.credentials.certificate,
    identity.credentials.privateKey
  );

  return user;
};

// Save identity to filesystem
const saveIdentity = async (orgName, userId, identity) => {
  const orgConfig = config.fabric[orgName];
  const userPath = path.join(
    orgConfig.getCryptoPath(),
    'users',
    `${userId}@${orgName}.example.com`,
    'msp'
  );

  // Create directories
  const certDir = path.join(userPath, 'signcerts');
  const keyDir = path.join(userPath, 'keystore');

  fs.mkdirSync(certDir, { recursive: true });
  fs.mkdirSync(keyDir, { recursive: true });

  // Save certificate
  fs.writeFileSync(
    path.join(certDir, 'cert.pem'),
    identity.credentials.certificate
  );

  // Save private key
  fs.writeFileSync(
    path.join(keyDir, 'key.pem'),
    identity.credentials.privateKey
  );

  logger.info(`Identity saved for ${userId} in ${orgName}`);

  return {
    certPath: path.join(certDir, 'cert.pem'),
    keyPath: path.join(keyDir, 'key.pem'),
  };
};

// Load identity from filesystem
const loadIdentity = (orgName, userId) => {
  const orgConfig = config.fabric[orgName];
  const userPath = path.join(
    orgConfig.getCryptoPath(),
    'users',
    `${userId}@${orgName}.example.com`,
    'msp'
  );

  const certPath = path.join(userPath, 'signcerts', 'cert.pem');
  const keyPath = path.join(userPath, 'keystore', 'key.pem');

  if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
    return null;
  }

  return {
    certPath,
    keyPath,
    certificate: fs.readFileSync(certPath).toString(),
    privateKey: fs.readFileSync(keyPath).toString(),
    mspId: orgConfig.mspId,
  };
};

// Check if user identity exists
const identityExists = (orgName, userId) => {
  const identity = loadIdentity(orgName, userId);
  return identity !== null;
};

// Revoke user certificate
const revokeUser = async (orgName, adminIdentity, userId, reason = 'unspecified') => {
  const caClient = initCAClient(orgName);
  const orgConfig = config.fabric[orgName];

  try {
    const adminUser = await createUserContext(adminIdentity, 'admin', orgConfig.mspId);

    await caClient.revoke(
      {
        enrollmentID: userId,
        reason: reason,
      },
      adminUser
    );

    logger.info(`User ${userId} certificate revoked for ${orgName}`);
    return true;
  } catch (error) {
    logger.error(`Failed to revoke user ${userId}: ${error.message}`);
    throw error;
  }
};

// Get all registered identities from CA with full details
const getRegisteredIdentities = async (orgName) => {
  const caClient = initCAClient(orgName);
  const orgConfig = config.fabric[orgName];

  try {
    // First enroll admin to get identity for CA operations
    const adminIdentity = await enrollAdmin(orgName, 'admin', 'adminpw');
    const adminUser = await createUserContext(adminIdentity, 'admin', orgConfig.mspId);

    // Get identity service and list all identities
    const identityService = caClient.newIdentityService();
    const response = await identityService.getAll(adminUser);

    // Return full identity objects with attributes
    const identities = response.result.identities || [];

    logger.info(`Found ${identities.length} registered identities in CA for ${orgName}`);
    return identities;
  } catch (error) {
    logger.error(`Failed to get registered identities for ${orgName}: ${error.message}`);
    // Return empty array if CA is not reachable or error occurs
    return [];
  }
};

// Get just the identity IDs from CA
const getRegisteredIdentityIds = async (orgName) => {
  const identities = await getRegisteredIdentities(orgName);
  return identities.map(identity => identity.id);
};

// Check if a specific user is registered in CA
const isUserRegisteredInCA = async (orgName, userId) => {
  try {
    const identityIds = await getRegisteredIdentityIds(orgName);
    return identityIds.includes(userId);
  } catch (error) {
    logger.error(`Failed to check if user ${userId} is registered: ${error.message}`);
    return false;
  }
};

module.exports = {
  initCAClient,
  enrollAdmin,
  registerUser,
  enrollUser,
  saveIdentity,
  loadIdentity,
  identityExists,
  revokeUser,
  createUserContext,
  getRegisteredIdentities,
  getRegisteredIdentityIds,
  isUserRegisteredInCA,
};
