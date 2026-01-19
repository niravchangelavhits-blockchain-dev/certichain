const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const logger = require('../utils/logger');
const { generateToken } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { generateId } = require('../utils/helpers');
const caClient = require('../fabric/caClient');

// In-memory user credentials
const userCredentials = new Map();

// Path for persistent password storage (only stores email -> passwordHash)
const DATA_DIR = path.join(__dirname, '../../data');
const PASSWORDS_FILE = path.join(DATA_DIR, 'passwords.json');

// Load password hashes from file
const loadPasswordHashes = () => {
  try {
    if (fs.existsSync(PASSWORDS_FILE)) {
      const data = fs.readFileSync(PASSWORDS_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    logger.error(`Failed to load password hashes: ${error.message}`);
  }
  return {};
};

// Save password hashes to file
const savePasswordHashes = (hashes) => {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(PASSWORDS_FILE, JSON.stringify(hashes, null, 2));
    logger.info('Password hashes saved');
  } catch (error) {
    logger.error(`Failed to save password hashes: ${error.message}`);
  }
};

// Get password hash for a user
const getPasswordHash = (email) => {
  const hashes = loadPasswordHashes();
  return hashes[email] || null;
};

// Set password hash for a user
const setPasswordHash = (email, hash) => {
  const hashes = loadPasswordHashes();
  hashes[email] = hash;
  savePasswordHashes(hashes);
};

// Initialize with default admin users only
const initializeDefaultUsers = () => {
  // Default admin for Org1
  const org1Admin = {
    userId: 'USER-ADMIN-ORG1',
    email: 'admin@org1.example.com',
    password: bcrypt.hashSync('adminpw', 10),
    name: 'Admin Org1',
    role: 'ADMIN',
    orgId: 'ORG-1',
    orgName: 'org1',
    mspId: 'Org1MSP',
    fabricUserId: 'admin',
  };

  // Default admin for Org2
  const org2Admin = {
    userId: 'USER-ADMIN-ORG2',
    email: 'admin@org2.example.com',
    password: bcrypt.hashSync('adminpw', 10),
    name: 'Admin Org2',
    role: 'ADMIN',
    orgId: 'ORG-2',
    orgName: 'org2',
    mspId: 'Org2MSP',
    fabricUserId: 'admin',
  };

  userCredentials.set('admin@org1.example.com', org1Admin);
  userCredentials.set('admin@org2.example.com', org2Admin);

  logger.info('Default admin users initialized');
};

// Load users from CA into memory
const loadUsersFromCA = async (orgName) => {
  try {
    const orgConfig = config.fabric[orgName];
    const identities = await caClient.getRegisteredIdentities(orgName);

    let loadedCount = 0;
    for (const identity of identities) {
      // Skip the bootstrap admin (already added)
      if (identity.id === 'admin') continue;

      // Skip network components (peers, orderers, admins)
      const id = identity.id.toLowerCase();
      if (id.startsWith('peer') ||
          id.startsWith('orderer') ||
          id.includes('peer') ||
          id.includes('orderer') ||
          id.includes('admin') ||
          identity.type === 'peer' ||
          identity.type === 'orderer') {
        logger.debug(`Skipping network component: ${identity.id}`);
        continue;
      }

      // Check if user already exists in memory
      const email = `${identity.id}@${orgName}.example.com`;
      const existingUser = userCredentials.get(email);
      if (existingUser) continue;

      // Get role and name from CA attributes (if available)
      let role = 'OWNER'; // Default role for pre-registered users
      let name = identity.id;
      if (identity.attrs && Array.isArray(identity.attrs)) {
        const roleAttr = identity.attrs.find(attr => attr.name === 'app.role');
        if (roleAttr) {
          role = roleAttr.value;
        }
        const nameAttr = identity.attrs.find(attr => attr.name === 'app.name');
        if (nameAttr) {
          name = nameAttr.value;
        }
      }

      // Check if user has saved identity (certificates)
      const savedIdentity = caClient.loadIdentity(orgName, identity.id);

      // Get persisted password hash or use default
      let passwordHash = getPasswordHash(email);
      if (!passwordHash) {
        // Use fabricUserId as default password for CA-loaded users without saved password
        passwordHash = bcrypt.hashSync(identity.id, 10);
        logger.warn(`No saved password for ${email}, using default (fabricUserId)`);
      }

      // Create user object
      const user = {
        userId: `USER-${identity.id.toUpperCase()}-${orgName.toUpperCase()}`,
        email: email,
        password: passwordHash,
        name: name,
        role: role,
        orgId: orgName === 'org1' ? 'ORG-1' : 'ORG-2',
        orgName: orgName,
        mspId: orgConfig.mspId,
        fabricUserId: identity.id,
        certPath: savedIdentity?.certPath || null,
        keyPath: savedIdentity?.keyPath || null,
      };

      userCredentials.set(email, user);
      loadedCount++;
      logger.info(`Loaded user ${identity.id} (${role}) from CA for ${orgName}`);
    }

    if (loadedCount > 0) {
      logger.info(`Loaded ${loadedCount} users from CA for ${orgName}`);
    }
  } catch (error) {
    logger.error(`Failed to load users from CA for ${orgName}: ${error.message}`);
  }
};

// Initialize users on startup
const initializeUsers = async () => {
  initializeDefaultUsers();

  // Load users from CA for both orgs
  await loadUsersFromCA('org1');
  await loadUsersFromCA('org2');

  logger.info(`Total users in memory: ${userCredentials.size}`);
};

// Initialize on module load
initializeUsers();

// Login with Fabric identity
const login = asyncHandler(async (req, res) => {
  const { email, password, orgName } = req.body;

  // Refresh users from CA before login
  await loadUsersFromCA(orgName);

  // Get user from in-memory store
  const user = userCredentials.get(email);

  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  // Verify password
  const isValidPassword = await bcrypt.compare(password, user.password);
  if (!isValidPassword) {
    throw new ApiError(401, 'Invalid email or password');
  }

  // Verify organization
  if (user.orgName !== orgName) {
    throw new ApiError(401, 'User does not belong to this organization');
  }

  // Get Fabric identity paths
  const orgConfig = config.fabric[orgName];
  let certPath, keyPath;

  // Check if user has enrolled identity
  const identity = caClient.loadIdentity(orgName, user.fabricUserId);
  if (identity) {
    certPath = identity.certPath;
    keyPath = identity.keyPath;
  } else {
    // Use default admin paths
    certPath = orgConfig.getCertPath();
    keyPath = orgConfig.getKeyPath();
  }

  // Generate JWT token
  const token = generateToken({
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
    orgId: user.orgId,
    orgName: user.orgName,
    mspId: user.mspId,
    certPath,
    keyPath,
    fabricUserId: user.fabricUserId,
  });

  logger.info(`User ${email} logged in successfully`);

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        orgId: user.orgId,
        orgName: user.orgName,
        mspId: user.mspId,
      },
    },
  });
});

// Register new user (Admin only)
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, orgId } = req.body;
  const adminUser = req.user;

  // Only admins can register new users
  if (adminUser.role !== 'ADMIN') {
    throw new ApiError(403, 'Only administrators can register new users');
  }

  // Check if user already exists in memory
  if (userCredentials.has(email)) {
    throw new ApiError(409, 'User with this email already exists');
  }

  // Generate Fabric user ID from email (alphanumeric only)
  const fabricUserId = email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '');

  // Generate user ID using consistent pattern that survives restarts
  // This must match the pattern in loadUsersFromCA and certificateController
  const userId = `USER-${fabricUserId.toUpperCase()}-${adminUser.orgName.toUpperCase()}`;

  // Check if already registered in CA
  const existingIdentities = await caClient.getRegisteredIdentityIds(adminUser.orgName);
  if (existingIdentities.includes(fabricUserId)) {
    throw new ApiError(409, 'User already registered in network');
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Register user with Fabric CA
  try {
    // First enroll admin to get proper CA identity
    const adminIdentity = await caClient.enrollAdmin(adminUser.orgName, 'admin', 'adminpw');
    logger.info(`Admin enrolled successfully for ${adminUser.orgName}`);

    // Register with Fabric CA (store app role as attribute)
    const orgConfig = config.fabric[adminUser.orgName];
    const caClient2 = caClient.initCAClient(adminUser.orgName);
    const adminUserCtx = await caClient.createUserContext(adminIdentity, 'admin', orgConfig.mspId);

    // Register user with role attribute
    const enrollmentSecret = await caClient2.register(
      {
        enrollmentID: fabricUserId,
        enrollmentSecret: password,
        role: 'client',
        affiliation: orgConfig.department,
        attrs: [
          { name: 'app.role', value: role, ecert: true },
          { name: 'app.name', value: name, ecert: true },
        ],
      },
      adminUserCtx
    );

    logger.info(`User ${fabricUserId} registered with CA, role: ${role}`);

    // Enroll user with the secret returned by CA
    const userIdentity = await caClient.enrollUser(
      adminUser.orgName,
      fabricUserId,
      enrollmentSecret
    );

    // Save identity to filesystem
    const identityPaths = await caClient.saveIdentity(
      adminUser.orgName,
      fabricUserId,
      userIdentity
    );

    // Store user credentials in memory
    const newUser = {
      userId,
      email,
      password: hashedPassword,
      name,
      role,
      orgId: orgId || adminUser.orgId,
      orgName: adminUser.orgName,
      mspId: adminUser.mspId,
      fabricUserId,
      certPath: identityPaths.certPath,
      keyPath: identityPaths.keyPath,
    };

    userCredentials.set(email, newUser);

    // Save password hash to persistent storage
    setPasswordHash(email, hashedPassword);

    logger.info(`User ${email} registered successfully with Fabric CA`);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        userId,
        email,
        name,
        role,
        orgId: newUser.orgId,
        orgName: newUser.orgName,
      },
    });
  } catch (error) {
    logger.error(`Failed to register user with Fabric CA: ${error.message}`);
    throw new ApiError(500, `Failed to register user: ${error.message}`);
  }
});

// Get current user profile
const getProfile = asyncHandler(async (req, res) => {
  const user = userCredentials.get(req.user.email);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  res.json({
    success: true,
    data: {
      userId: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
      orgId: user.orgId,
      orgName: user.orgName,
      mspId: user.mspId,
    },
  });
});

// Change password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = userCredentials.get(req.user.email);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  // Verify current password
  const isValidPassword = await bcrypt.compare(currentPassword, user.password);
  if (!isValidPassword) {
    throw new ApiError(401, 'Current password is incorrect');
  }

  // Update password in memory
  const newPasswordHash = await bcrypt.hash(newPassword, 10);
  user.password = newPasswordHash;
  userCredentials.set(req.user.email, user);

  // Save new password hash to persistent storage
  setPasswordHash(req.user.email, newPasswordHash);

  logger.info(`Password changed for user ${req.user.email}`);

  res.json({
    success: true,
    message: 'Password changed successfully',
  });
});

// Get all users for organization
const getUsers = () => {
  return userCredentials;
};

// Refresh users from CA
const refreshUsersFromCA = async (orgName) => {
  await loadUsersFromCA(orgName);
};

// List users in organization (for certificate recipient selection)
const listUsers = asyncHandler(async (req, res) => {
  const user = req.user;

  // Refresh users from CA
  await loadUsersFromCA(user.orgName);

  // Filter users by organization and return safe data
  const orgUsers = [];
  for (const [email, userData] of userCredentials.entries()) {
    if (userData.orgName === user.orgName) {
      orgUsers.push({
        userId: userData.userId,
        email: userData.email,
        name: userData.name,
        role: userData.role,
      });
    }
  }

  res.json({
    success: true,
    data: orgUsers,
  });
});

module.exports = {
  login,
  register,
  getProfile,
  changePassword,
  getUsers,
  userCredentials,
  refreshUsersFromCA,
  listUsers,
};
