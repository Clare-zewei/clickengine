const express = require('express');
const { body } = require('express-validator');
const {
  getMarketingChannels,
  getMarketingChannel,
  createMarketingChannel,
  updateMarketingChannel,
  deleteMarketingChannel
} = require('../controllers/marketingChannelsController');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Validation rules for marketing channels
const marketingChannelValidation = [
  body('name')
    .isLength({ min: 1, max: 100 })
    .withMessage('Name must be between 1 and 100 characters'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('is_active')
    .optional()
    .isBoolean()
    .withMessage('is_active must be a boolean')
];

// Routes
router.route('/')
  .get(getMarketingChannels)
  .post(optionalAuth, marketingChannelValidation, createMarketingChannel);

router.route('/:id')
  .get(getMarketingChannel)
  .put(optionalAuth, marketingChannelValidation, updateMarketingChannel)
  .delete(optionalAuth, deleteMarketingChannel);

module.exports = router;