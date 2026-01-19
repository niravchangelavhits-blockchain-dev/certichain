const logger = require('../utils/logger');
const config = require('../config');

// Custom API Error class
class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Error handler middleware
const errorHandler = (err, req, res, next) => {
  // Log error
  logger.error(`${err.message}\n${err.stack}`);

  // Default error values
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = err.details || null;

  // Handle specific error types
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation Error';
    details = err.errors;
  }

  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid ID format';
  }

  // Fabric-specific errors
  if (err.message && err.message.includes('ENDORSEMENT_POLICY_FAILURE')) {
    statusCode = 403;
    message = 'Transaction endorsement failed. Check organization permissions.';
  }

  if (err.message && err.message.includes('already exists')) {
    statusCode = 409;
    message = err.message;
  }

  if (err.message && err.message.includes('does not exist')) {
    statusCode = 404;
    message = err.message;
  }

  if (err.message && err.message.includes('unauthorized')) {
    statusCode = 403;
    message = err.message;
  }

  // Don't expose internal errors in production
  if (config.nodeEnv === 'production' && statusCode === 500) {
    message = 'Something went wrong. Please try again later.';
    details = null;
  }

  res.status(statusCode).json({
    success: false,
    message,
    details,
    ...(config.nodeEnv === 'development' && { stack: err.stack }),
  });
};

// Not found handler
const notFoundHandler = (req, res, next) => {
  const error = new ApiError(404, `Route ${req.originalUrl} not found`);
  next(error);
};

// Async handler wrapper
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
  ApiError,
  errorHandler,
  notFoundHandler,
  asyncHandler,
};
