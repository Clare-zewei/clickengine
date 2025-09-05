const GA4Account = require('../../models/ga4/GA4Account');
const GA4AuthService = require('../../services/ga4/authService');
const GA4DataService = require('../../services/ga4/dataService');
const { validationResult } = require('express-validator');
const logger = require('../../utils/logger');

// @desc    Get all GA4 accounts
// @route   GET /api/v1/ga4/accounts
// @access  Public
const getGA4Accounts = async (req, res, next) => {
  try {
    const activeOnly = req.query.active === 'true';
    const accounts = activeOnly 
      ? await GA4Account.findActive()
      : await GA4Account.findAll();

    res.status(200).json({
      success: true,
      count: accounts.length,
      data: accounts
    });
  } catch (error) {
    logger.error('Error getting GA4 accounts:', error);
    next(error);
  }
};

// @desc    Get single GA4 account
// @route   GET /api/v1/ga4/accounts/:id
// @access  Public
const getGA4Account = async (req, res, next) => {
  try {
    const account = await GA4Account.findById(req.params.id);

    if (!account) {
      return res.status(404).json({
        success: false,
        error: 'GA4 account not found'
      });
    }

    // Remove sensitive token data from response
    delete account.refresh_token;
    delete account.access_token;

    res.status(200).json({
      success: true,
      data: account
    });
  } catch (error) {
    logger.error('Error getting GA4 account:', error);
    next(error);
  }
};

// @desc    Create GA4 account
// @route   POST /api/v1/ga4/accounts
// @access  Private
const createGA4Account = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const account = await GA4Account.create(req.body);

    res.status(201).json({
      success: true,
      data: account
    });
  } catch (error) {
    logger.error('Error creating GA4 account:', error);
    next(error);
  }
};

// @desc    Update GA4 account
// @route   PUT /api/v1/ga4/accounts/:id
// @access  Private
const updateGA4Account = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const account = await GA4Account.update(req.params.id, req.body);

    if (!account) {
      return res.status(404).json({
        success: false,
        error: 'GA4 account not found'
      });
    }

    res.status(200).json({
      success: true,
      data: account
    });
  } catch (error) {
    logger.error('Error updating GA4 account:', error);
    next(error);
  }
};

// @desc    Delete GA4 account
// @route   DELETE /api/v1/ga4/accounts/:id
// @access  Private
const deleteGA4Account = async (req, res, next) => {
  try {
    const account = await GA4Account.delete(req.params.id);

    if (!account) {
      return res.status(404).json({
        success: false,
        error: 'GA4 account not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    logger.error('Error deleting GA4 account:', error);
    next(error);
  }
};

// @desc    Get GA4 OAuth authorization URL
// @route   GET /api/v1/ga4/auth/url
// @access  Public
const getAuthUrl = async (req, res, next) => {
  try {
    const authUrl = GA4AuthService.getAuthUrl();

    res.status(200).json({
      success: true,
      data: {
        authUrl: authUrl
      }
    });
  } catch (error) {
    logger.error('Error generating GA4 auth URL:', error);
    next(error);
  }
};

// @desc    Handle GA4 OAuth callback
// @route   GET /api/v1/ga4/oauth/callback
// @access  Public
const handleOAuthCallback = async (req, res, next) => {
  try {
    const { code, state } = req.query;

    if (!code) {
      return res.status(400).json({
        success: false,
        error: 'Authorization code not provided'
      });
    }

    // Exchange code for tokens
    const tokens = await GA4AuthService.getTokens(code);
    
    // Set credentials to get account info
    GA4AuthService.setCredentials(tokens);
    
    // Get account and property information
    const accounts = await GA4AuthService.getAccountInfo();
    
    if (accounts.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No GA4 accounts found for this user'
      });
    }

    // For now, use the first account - in production, let user choose
    const firstAccount = accounts[0];
    const properties = await GA4AuthService.getProperties(firstAccount.name.split('/')[1]);
    
    let accountData = {
      account_name: firstAccount.displayName,
      account_id: firstAccount.name.split('/')[1],
      refresh_token: tokens.refresh_token,
      access_token: tokens.access_token,
      token_expires_at: tokens.expiry_date ? new Date(tokens.expiry_date) : null
    };

    if (properties.length > 0) {
      const firstProperty = properties[0];
      accountData.property_id = firstProperty.name.split('/')[1];
      
      // Get data streams
      const dataStreams = await GA4AuthService.getDataStreams(accountData.property_id);
      if (dataStreams.length > 0) {
        accountData.data_stream_id = dataStreams[0].name.split('/')[3];
        accountData.measurement_id = dataStreams[0].webStreamData?.measurementId;
      }
    }

    // Check if account already exists
    const existingAccount = await GA4Account.findByAccountId(accountData.account_id);
    
    let savedAccount;
    if (existingAccount) {
      // Update existing account with new tokens
      savedAccount = await GA4Account.updateTokens(existingAccount.id, tokens);
    } else {
      // Create new account
      savedAccount = await GA4Account.create(accountData);
    }

    // Test the connection
    const connectionTest = await GA4AuthService.testConnection(savedAccount.id);

    res.status(200).json({
      success: true,
      message: 'GA4 account connected successfully',
      data: {
        account: savedAccount,
        connectionTest: connectionTest,
        availableAccounts: accounts.map(acc => ({
          name: acc.displayName,
          id: acc.name.split('/')[1]
        }))
      }
    });

  } catch (error) {
    logger.error('Error handling GA4 OAuth callback:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to connect GA4 account'
    });
  }
};

// @desc    Test GA4 connection
// @route   GET /api/v1/ga4/accounts/:id/test
// @access  Public
const testConnection = async (req, res, next) => {
  try {
    const result = await GA4AuthService.testConnection(req.params.id);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Error testing GA4 connection:', error);
    res.status(200).json({
      success: false,
      error: error.message,
      data: { success: false, message: error.message }
    });
  }
};

// @desc    Sync GA4 data for account
// @route   POST /api/v1/ga4/accounts/:id/sync
// @access  Private
const syncAccountData = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.body;
    
    // Default to last 7 days if not provided
    const start = startDate || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const end = endDate || new Date().toISOString().split('T')[0];

    const result = await GA4DataService.fetchGA4Data(req.params.id, start, end);

    res.status(200).json({
      success: true,
      message: 'Data sync initiated successfully',
      data: result
    });
  } catch (error) {
    logger.error('Error syncing GA4 data:', error);
    next(error);
  }
};

// @desc    Get GA4 account sync statistics
// @route   GET /api/v1/ga4/accounts/sync-stats
// @access  Public
const getSyncStats = async (req, res, next) => {
  try {
    const stats = await GA4Account.getSyncStats();

    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    logger.error('Error getting GA4 sync stats:', error);
    next(error);
  }
};

module.exports = {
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
};