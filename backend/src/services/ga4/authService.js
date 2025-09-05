const { google } = require('googleapis');
const { OAuth2Client } = require('google-auth-library');
const logger = require('../../utils/logger');
const GA4Account = require('../../models/ga4/GA4Account');

class GA4AuthService {
  constructor() {
    this.oauth2Client = new OAuth2Client({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/api/v1/ga4/oauth/callback'
    });

    this.scopes = [
      'https://www.googleapis.com/auth/analytics.readonly',
      'https://www.googleapis.com/auth/analytics'
    ];
  }

  // Generate OAuth URL for user authorization
  getAuthUrl() {
    const authUrl = this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: this.scopes,
      include_granted_scopes: true,
      prompt: 'consent'
    });

    logger.info('Generated GA4 OAuth URL');
    return authUrl;
  }

  // Exchange authorization code for tokens
  async getTokens(code) {
    try {
      const { tokens } = await this.oauth2Client.getTokens(code);
      
      logger.info('Successfully obtained GA4 OAuth tokens');
      return tokens;
    } catch (error) {
      logger.error('Error getting GA4 OAuth tokens:', error);
      throw new Error('Failed to obtain OAuth tokens');
    }
  }

  // Set credentials for authenticated client
  setCredentials(tokens) {
    this.oauth2Client.setCredentials(tokens);
  }

  // Refresh access token using refresh token
  async refreshAccessToken(refreshToken) {
    try {
      this.oauth2Client.setCredentials({
        refresh_token: refreshToken
      });

      const { credentials } = await this.oauth2Client.refreshAccessToken();
      
      logger.info('Successfully refreshed GA4 access token');
      return credentials;
    } catch (error) {
      logger.error('Error refreshing GA4 access token:', error);
      throw new Error('Failed to refresh access token');
    }
  }

  // Get authenticated Analytics client
  async getAnalyticsClient(ga4AccountId) {
    try {
      const account = await GA4Account.findById(ga4AccountId);
      if (!account) {
        throw new Error('GA4 account not found');
      }

      // Check if token needs refresh
      if (account.token_expires_at && new Date() >= new Date(account.token_expires_at)) {
        const newTokens = await this.refreshAccessToken(account.refresh_token);
        
        // Update account with new tokens
        await GA4Account.updateTokens(ga4AccountId, newTokens);
        
        this.setCredentials(newTokens);
      } else {
        this.setCredentials({
          access_token: account.access_token,
          refresh_token: account.refresh_token
        });
      }

      const analytics = google.analyticsdata({
        version: 'v1beta',
        auth: this.oauth2Client
      });

      return analytics;
    } catch (error) {
      logger.error('Error getting GA4 Analytics client:', error);
      throw error;
    }
  }

  // Get Google Analytics Admin API client
  async getAdminClient(ga4AccountId) {
    try {
      const account = await GA4Account.findById(ga4AccountId);
      if (!account) {
        throw new Error('GA4 account not found');
      }

      // Set credentials (with token refresh if needed)
      await this.getAnalyticsClient(ga4AccountId);

      const admin = google.analyticsadmin({
        version: 'v1beta',
        auth: this.oauth2Client
      });

      return admin;
    } catch (error) {
      logger.error('Error getting GA4 Admin client:', error);
      throw error;
    }
  }

  // Validate and get account info
  async getAccountInfo() {
    try {
      const admin = google.analyticsadmin({
        version: 'v1beta',
        auth: this.oauth2Client
      });

      const response = await admin.accounts.list();
      
      logger.info('Successfully retrieved GA4 account information');
      return response.data.accounts || [];
    } catch (error) {
      logger.error('Error getting GA4 account info:', error);
      throw new Error('Failed to get account information');
    }
  }

  // Get properties for an account
  async getProperties(accountId) {
    try {
      const admin = google.analyticsadmin({
        version: 'v1beta',
        auth: this.oauth2Client
      });

      const response = await admin.properties.list({
        filter: `parent:accounts/${accountId}`
      });

      logger.info(`Retrieved ${response.data.properties?.length || 0} properties for account ${accountId}`);
      return response.data.properties || [];
    } catch (error) {
      logger.error(`Error getting properties for account ${accountId}:`, error);
      throw new Error('Failed to get properties');
    }
  }

  // Get data streams for a property
  async getDataStreams(propertyId) {
    try {
      const admin = google.analyticsadmin({
        version: 'v1beta',
        auth: this.oauth2Client
      });

      const response = await admin.properties.dataStreams.list({
        parent: `properties/${propertyId}`
      });

      logger.info(`Retrieved ${response.data.dataStreams?.length || 0} data streams for property ${propertyId}`);
      return response.data.dataStreams || [];
    } catch (error) {
      logger.error(`Error getting data streams for property ${propertyId}:`, error);
      throw new Error('Failed to get data streams');
    }
  }

  // Test connection to GA4
  async testConnection(ga4AccountId) {
    try {
      const analytics = await this.getAnalyticsClient(ga4AccountId);
      const account = await GA4Account.findById(ga4AccountId);

      // Simple test query to verify connection
      const response = await analytics.properties.runReport({
        property: `properties/${account.property_id}`,
        requestBody: {
          dateRanges: [
            {
              startDate: '7daysAgo',
              endDate: 'today'
            }
          ],
          metrics: [
            {
              name: 'sessions'
            }
          ],
          limit: 1
        }
      });

      logger.info(`GA4 connection test successful for account ${ga4AccountId}`);
      return {
        success: true,
        message: 'Connection successful',
        data: response.data
      };
    } catch (error) {
      logger.error(`GA4 connection test failed for account ${ga4AccountId}:`, error);
      return {
        success: false,
        message: error.message,
        error: error
      };
    }
  }
}

module.exports = new GA4AuthService();