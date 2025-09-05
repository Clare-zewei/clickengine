const Campaign = require('../models/campaigns');
const { validationResult } = require('express-validator');
const logger = require('../utils/logger');

// @desc    Get all campaigns
// @route   GET /api/v1/campaigns
// @access  Public
const getCampaigns = async (req, res, next) => {
  try {
    const { channel_id, status, search } = req.query;
    const filters = {};

    if (channel_id) filters.channel_id = channel_id;
    if (status) filters.status = status;
    if (search) filters.search = search;

    const campaigns = await Campaign.findAll(filters);

    res.status(200).json({
      success: true,
      count: campaigns.length,
      data: campaigns
    });
  } catch (error) {
    logger.error('Error getting campaigns:', error);
    next(error);
  }
};

// @desc    Get single campaign
// @route   GET /api/v1/campaigns/:id
// @access  Public
const getCampaign = async (req, res, next) => {
  try {
    const campaign = await Campaign.findById(req.params.id);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    res.status(200).json({
      success: true,
      data: campaign
    });
  } catch (error) {
    logger.error('Error getting campaign:', error);
    next(error);
  }
};

// @desc    Create campaign
// @route   POST /api/v1/campaigns
// @access  Private
const createCampaign = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const campaign = await Campaign.create(req.body);

    res.status(201).json({
      success: true,
      data: campaign
    });
  } catch (error) {
    logger.error('Error creating campaign:', error);
    next(error);
  }
};

// @desc    Update campaign
// @route   PUT /api/v1/campaigns/:id
// @access  Private
const updateCampaign = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const campaign = await Campaign.update(req.params.id, req.body);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    res.status(200).json({
      success: true,
      data: campaign
    });
  } catch (error) {
    logger.error('Error updating campaign:', error);
    next(error);
  }
};

// @desc    Delete campaign
// @route   DELETE /api/v1/campaigns/:id
// @access  Private
const deleteCampaign = async (req, res, next) => {
  try {
    const campaign = await Campaign.delete(req.params.id);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: 'Campaign not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    logger.error('Error deleting campaign:', error);
    next(error);
  }
};

// @desc    Get campaign statistics
// @route   GET /api/v1/campaigns/stats
// @access  Public
const getCampaignStats = async (req, res, next) => {
  try {
    const stats = await Campaign.getStats();

    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    logger.error('Error getting campaign stats:', error);
    next(error);
  }
};

module.exports = {
  getCampaigns,
  getCampaign,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  getCampaignStats
};