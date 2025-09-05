const MarketingChannel = require('../models/marketingChannels');
const { validationResult } = require('express-validator');
const logger = require('../utils/logger');

// @desc    Get all marketing channels
// @route   GET /api/v1/marketing-channels
// @access  Public
const getMarketingChannels = async (req, res, next) => {
  try {
    const activeOnly = req.query.active === 'true';
    const channels = activeOnly 
      ? await MarketingChannel.findActive()
      : await MarketingChannel.findAll();

    res.status(200).json({
      success: true,
      count: channels.length,
      data: channels
    });
  } catch (error) {
    logger.error('Error getting marketing channels:', error);
    next(error);
  }
};

// @desc    Get single marketing channel
// @route   GET /api/v1/marketing-channels/:id
// @access  Public
const getMarketingChannel = async (req, res, next) => {
  try {
    const channel = await MarketingChannel.findById(req.params.id);

    if (!channel) {
      return res.status(404).json({
        success: false,
        error: 'Marketing channel not found'
      });
    }

    res.status(200).json({
      success: true,
      data: channel
    });
  } catch (error) {
    logger.error('Error getting marketing channel:', error);
    next(error);
  }
};

// @desc    Create marketing channel
// @route   POST /api/v1/marketing-channels
// @access  Private
const createMarketingChannel = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const channel = await MarketingChannel.create(req.body);

    res.status(201).json({
      success: true,
      data: channel
    });
  } catch (error) {
    logger.error('Error creating marketing channel:', error);
    next(error);
  }
};

// @desc    Update marketing channel
// @route   PUT /api/v1/marketing-channels/:id
// @access  Private
const updateMarketingChannel = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const channel = await MarketingChannel.update(req.params.id, req.body);

    if (!channel) {
      return res.status(404).json({
        success: false,
        error: 'Marketing channel not found'
      });
    }

    res.status(200).json({
      success: true,
      data: channel
    });
  } catch (error) {
    logger.error('Error updating marketing channel:', error);
    next(error);
  }
};

// @desc    Delete marketing channel
// @route   DELETE /api/v1/marketing-channels/:id
// @access  Private
const deleteMarketingChannel = async (req, res, next) => {
  try {
    const channel = await MarketingChannel.delete(req.params.id);

    if (!channel) {
      return res.status(404).json({
        success: false,
        error: 'Marketing channel not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    logger.error('Error deleting marketing channel:', error);
    next(error);
  }
};

module.exports = {
  getMarketingChannels,
  getMarketingChannel,
  createMarketingChannel,
  updateMarketingChannel,
  deleteMarketingChannel
};