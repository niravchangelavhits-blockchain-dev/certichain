const jwt = require('jsonwebtoken');
const config = require('../config');
const logger = require('../utils/logger');

// Verify JWT token
const verifyToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'No authorization header provided',
      });
    }

    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : authHeader;

    const decoded = jwt.verify(token, config.jwt.secret);

    // Attach user info to request
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
      orgId: decoded.orgId,
      orgName: decoded.orgName,
      mspId: decoded.mspId,
      certPath: decoded.certPath,
      keyPath: decoded.keyPath,
      fabricUserId: decoded.fabricUserId,
    };

    // Debug logging for authentication
    console.log('JWT decoded user:', {
      userId: decoded.userId,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
      orgId: decoded.orgId
    });

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token has expired',
      });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
      });
    }
    logger.error(`Auth error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: 'Authentication failed',
    });
  }
};

// Check if user has required role
const requireRole = (...allowedRoles) => {
  console.log('requireRole called with arguments:', {
    arguments: arguments,
    allowedRoles: allowedRoles,
    allowedRolesType: typeof allowedRoles,
    allowedRolesIsArray: Array.isArray(allowedRoles),
    allowedRolesLength: allowedRoles.length,
    allowedRolesValues: Array.isArray(allowedRoles) ? allowedRoles : 'not an array'
  });
  
  // Ensure allowedRoles is a flat array of strings
  let normalizedRoles = [];
  if (Array.isArray(allowedRoles)) {
    normalizedRoles = allowedRoles.flat().map(role => String(role).toUpperCase());
  } else if (typeof allowedRoles === 'string') {
    normalizedRoles = [String(allowedRoles).toUpperCase()];
  } else {
    // Handle case where arguments might be nested
    normalizedRoles = Array.from(arguments).flat().map(role => String(role).toUpperCase());
  }
  
  console.log('Normalized roles:', normalizedRoles);
  
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // Debug logging with type checking
    console.log('Role check - User:', {
      email: req.user.email,
      role: req.user.role,
      roleType: typeof req.user.role,
      allowedRoles: normalizedRoles,
      hasAccess: normalizedRoles.includes(String(req.user.role).toUpperCase())
    });

    if (!normalizedRoles.includes(String(req.user.role).toUpperCase())) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required roles: ${normalizedRoles.join(', ')}`,
      });
    }

    next();
  };
};

// Check if user belongs to the organization
const requireOrgAccess = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
    });
  }

  const requestedOrgId = req.params.orgId || req.body.orgId;

  if (requestedOrgId && req.user.orgId !== requestedOrgId && req.user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only access your organization\'s resources.',
    });
  }

  next();
};

// Optional authentication (for public routes that may have auth)
const optionalAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return next();
    }

    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : authHeader;

    const decoded = jwt.verify(token, config.jwt.secret);

    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
      orgId: decoded.orgId,
      orgName: decoded.orgName,
      mspId: decoded.mspId,
    };

    next();
  } catch (error) {
    // Continue without authentication
    next();
  }
};

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
      orgId: user.orgId,
      orgName: user.orgName,
      mspId: user.mspId,
      certPath: user.certPath,
      keyPath: user.keyPath,
      fabricUserId: user.fabricUserId,
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
};

module.exports = {
  verifyToken,
  requireRole,
  requireOrgAccess,
  optionalAuth,
  generateToken,
};
