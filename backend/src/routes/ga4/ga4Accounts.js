const express = require('express');
const { body } = require('express-validator');
const {
  getGA4Accounts,
  getGA4Account,
  createGA4Account,
  updateGA4Account,
  deleteGA4Account,
  getAuthUrl,
  handleOAuthCallback,
  testConnection,
  syncAccountData,
  getSyncStats
} = require('../../controllers/ga4/ga4AccountsController');
const { optionalAuth } = require('../../middleware/auth');

const router = express.Router();

// Validation rules for GA4 accounts
const ga4AccountValidation = [
  body('account_name')
    .isLength({ min: 1, max: 200 })
    .withMessage('Account name must be between 1 and 200 characters'),
  body('account_id')
    .isLength({ min: 1, max: 100 })
    .withMessage('Account ID is required and must be valid'),
  body('property_id')
    .isLength({ min: 1, max: 100 })
    .withMessage('Property ID is required and must be valid'),
  body('measurement_id')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Measurement ID cannot exceed 100 characters'),
  body('data_stream_id')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Data stream ID cannot exceed 100 characters'),
  body('is_active')
    .optional()
    .isBoolean()
    .withMessage('is_active must be a boolean')
];

// Sync data validation
const syncDataValidation = [
  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid ISO date'),
  body('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid ISO date')
];

// OAuth and setup routes
router.route('/auth/url')
  .get(getAuthUrl);

router.route('/oauth/callback')
  .get(handleOAuthCallback);

// Account management routes
router.route('/sync-stats')
  .get(getSyncStats);

router.route('/')
  .get(getGA4Accounts)
  .post(optionalAuth, ga4AccountValidation, createGA4Account);

router.route('/:id')
  .get(getGA4Account)
  .put(optionalAuth, ga4AccountValidation, updateGA4Account)
  .delete(optionalAuth, deleteGA4Account);

// Account-specific operations
router.route('/:id/test')
  .get(testConnection);

router.route('/:id/sync')
  .post(optionalAuth, syncDataValidation, syncAccountData);

module.exports = router;