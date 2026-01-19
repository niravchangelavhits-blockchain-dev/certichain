const logger = require('../utils/logger');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { generateId } = require('../utils/helpers');
const gateway = require('../fabric/gateway');
const ipfsService = require('../services/ipfsService');

// Create organization
const createOrganization = asyncHandler(async (req, res) => {
  const { name, type, country, website, logoUri } = req.body;
  const user = req.user;

  const orgId = generateId.org();

  const organization = {
    orgId,
    name,
    type,
    country,
    website: website || '',
    logoUri: logoUri || '',
  };

  await gateway.submitTransaction(
    user.orgName,
    'CreateOrganization',
    JSON.stringify(organization)
  );

  logger.info(`Organization ${orgId} created by ${user.email}`);

  res.status(201).json({
    success: true,
    message: 'Organization created successfully',
    data: {
      ...organization,
      isActive: true,
      createdAt: new Date().toISOString(),
    },
  });
});

// Get organization by ID
const getOrganization = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const organization = await gateway.evaluateTransaction(
    user.orgName,
    'GetOrganization',
    id
  );

  if (!organization) {
    throw new ApiError(404, 'Organization not found');
  }

  res.json({
    success: true,
    data: organization,
  });
});

// Get all organizations
const getAllOrganizations = asyncHandler(async (req, res) => {
  const user = req.user;

  const organizations = await gateway.evaluateTransaction(
    user.orgName,
    'GetAllOrganizations'
  );

  res.json({
    success: true,
    data: organizations || [],
  });
});

// Get organization statistics
const getOrganizationStats = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const queryOrgId = id || user.orgId;
  logger.info(`GetStatsByOrg called with orgId: ${queryOrgId} (param: ${id}, user.orgId: ${user.orgId})`);

  const stats = await gateway.evaluateTransaction(
    user.orgName,
    'GetStatsByOrg',
    queryOrgId
  );

  logger.info(`GetStatsByOrg returned stats:`, JSON.stringify(stats));

  res.json({
    success: true,
    data: stats || {
      totalCertificates: 0,
      activeCertificates: 0,
      revokedCertificates: 0,
      totalUsers: 0,
      totalTemplates: 0,
    },
  });
});

// Get my organization
const getMyOrganization = asyncHandler(async (req, res) => {
  const user = req.user;

  const organization = await gateway.evaluateTransaction(
    user.orgName,
    'GetOrganization',
    user.orgId
  );

  if (!organization) {
    // Return basic info from user context
    return res.json({
      success: true,
      data: {
        orgId: user.orgId,
        name: `Organization ${user.orgName.toUpperCase()}`,
        mspId: user.mspId,
        isActive: true,
      },
    });
  }

  res.json({
    success: true,
    data: organization,
  });
});

module.exports = {
  createOrganization,
  getOrganization,
  getAllOrganizations,
  getOrganizationStats,
  getMyOrganization,
};
