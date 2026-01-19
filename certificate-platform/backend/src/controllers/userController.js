const logger = require('../utils/logger');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const gateway = require('../fabric/gateway');
const { userCredentials, refreshUsersFromCA } = require('./authController');
const caClient = require('../fabric/caClient');

// Get user by ID
const getUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const userData = await gateway.evaluateTransaction(
    user.orgName,
    'GetUser',
    id
  );

  if (!userData) {
    throw new ApiError(404, 'User not found');
  }

  res.json({
    success: true,
    data: userData,
  });
});

// Get users by organization
const getUsersByOrg = asyncHandler(async (req, res) => {
  const { orgId } = req.params;
  const user = req.user;

  const users = await gateway.evaluateTransaction(
    user.orgName,
    'GetUsersByOrg',
    orgId || user.orgId
  );

  res.json({
    success: true,
    data: users || [],
  });
});

// Get all users for current organization (directly from CA)
const getOrgUsers = asyncHandler(async (req, res) => {
  const currentUser = req.user;

  // Refresh users from CA
  await refreshUsersFromCA(currentUser.orgName);

  // Return all users for this org from memory (exclude logged-in user)
  const orgUsers = [];
  for (const [email, userData] of userCredentials) {
    // Skip the currently logged-in user (check by email, userId, and fabricUserId)
    if (email === currentUser.email ||
      userData.userId === currentUser.userId ||
      userData.fabricUserId === currentUser.fabricUserId) {
      continue;
    }

    if (userData.orgName === currentUser.orgName) {
      orgUsers.push({
        userId: userData.userId,
        email: userData.email,
        name: userData.name,
        role: userData.role,
        orgId: userData.orgId,
        orgName: userData.orgName,
        isActive: true,
      });
    }
  }

  res.json({
    success: true,
    data: orgUsers,
  });
});

// Get all users in the network (for NFT transfer selection)
const getAllUsers = asyncHandler(async (req, res) => {
  const currentUser = req.user;
  console.log('getAllUsers called by:', currentUser.email);

  try {
    // Refresh users from CA
    await refreshUsersFromCA(currentUser.orgName);

    // Check if userCredentials is available
    if (!userCredentials || typeof userCredentials !== 'object') {
      logger.error('userCredentials is not available or not an object');
      return res.json({
        success: true,
        data: [],
      });
    }

    // Return all users for this org from memory (exclude logged-in user)
    const allUsers = [];
    
    // userCredentials is a Map, so we need to iterate over its entries
    for (const [email, userData] of userCredentials.entries()) {
      // Skip the currently logged-in user
      if (email === currentUser.email ||
          userData.userId === currentUser.userId ||
          userData.fabricUserId === currentUser.fabricUserId) {
        continue;
      }

      if (userData.orgName === currentUser.orgName) {
        allUsers.push({
          userId: userData.userId,
          email: email,
          name: userData.name,
          role: userData.role,
          orgId: userData.orgId,
          orgName: userData.orgName,
          isActive: true,
        });
      }
    }

    console.log('Returning users:', allUsers);
    res.json({
      success: true,
      data: allUsers,
    });
  } catch (error) {
    logger.error(`Error in getAllUsers: ${error.message}`);
    res.json({
      success: true,
      data: [],
    });
  }
});

// Update user status
const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;
  const user = req.user;

  await gateway.submitTransaction(
    user.orgName,
    'UpdateUserStatus',
    id,
    isActive.toString()
  );

  logger.info(`User ${id} status updated to ${isActive} by ${user.email}`);

  res.json({
    success: true,
    message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
  });
});

// Get users with OWNER role for recipient selection (directly from CA)
const getOwnerUsers = asyncHandler(async (req, res) => {
  const currentUser = req.user;

  // Refresh users from CA
  await refreshUsersFromCA(currentUser.orgName);

  // Return owners for this org from memory (exclude logged-in user)
  const owners = [];
  for (const [email, userData] of userCredentials) {
    // Skip the currently logged-in user (check by email, userId, and fabricUserId)
    if (email === currentUser.email ||
      userData.userId === currentUser.userId ||
      userData.fabricUserId === currentUser.fabricUserId) {
      continue;
    }

    if (userData.orgName === currentUser.orgName && userData.role === 'OWNER') {
      owners.push({
        userId: userData.userId,
        email: userData.email,
        name: userData.name,
        role: userData.role,
      });
    }
  }

  res.json({
    success: true,
    data: owners,
  });
});

module.exports = {
  getUser,
  getUsersByOrg,
  getOrgUsers,
  getAllUsers,
  updateUserStatus,
  getOwnerUsers,
};
