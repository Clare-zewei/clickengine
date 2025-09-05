const express = require('express');
const { body } = require('express-validator');
const {
  getCampaigns,
  getCampaign,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  getCampaignStats
} = require('../controllers/campaignsController');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Validation rules for campaigns
const campaignValidation = [
  body('channel_id')
    .isInt({ min: 1 })
    .withMessage('Valid channel_id is required'),
  body('campaign_name')
    .isLength({ min: 1, max: 200 })
    .withMessage('Campaign name must be between 1 and 200 characters'),
  body('budget')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Budget must be a positive number'),
  body('actual_ad_spend')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Actual ad spend must be a positive number'),
  body('external_costs')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('External costs must be a positive number'),
  body('has_human_input')
    .optional()
    .isBoolean()
    .withMessage('has_human_input must be a boolean'),
  body('campaign_count')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Campaign count must be a positive integer'),
  body('primary_goal')
    .optional()
    .isIn(['registration', 'purchase', 'lead', 'engagement', 'awareness'])
    .withMessage('Invalid primary goal'),
  body('start_date')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid date'),
  body('end_date')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid date'),
  body('status')
    .optional()
    .isIn(['draft', 'active', 'paused', 'completed', 'cancelled'])
    .withMessage('Invalid status')
];

// Routes
router.route('/stats')
  .get(getCampaignStats);

router.route('/')
  .get(getCampaigns)
  .post(optionalAuth, campaignValidation, createCampaign);

router.route('/:id')
  .get(getCampaign)
  .put(optionalAuth, campaignValidation, updateCampaign)
  .delete(optionalAuth, deleteCampaign);

module.exports = router;