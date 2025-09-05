const moment = require('moment');
const logger = require('../../utils/logger');
const GA4AuthService = require('./authService');
const GA4Account = require('../../models/ga4/GA4Account');
const GA4Event = require('../../models/ga4/GA4Event');
const ConversionPath = require('../../models/ga4/ConversionPath');
const SyncLog = require('../../models/ga4/SyncLog');

class GA4DataService {
  constructor() {
    this.maxRetries = 3;
    this.retryDelay = 1000; // 1 second
    this.batchSize = 1000;
    
    // Core events we track for conversion paths
    this.coreEvents = [
      'ad_click',
      'page_view', 
      'user_registration',
      'first_login',
      'trial_start',
      'pricing_page_view',
      'payment_completed'
    ];
  }

  // Fetch data from GA4 for a specific account
  async fetchGA4Data(ga4AccountId, startDate, endDate) {
    const syncLogId = await SyncLog.create({
      ga4_account_id: ga4AccountId,
      sync_type: 'data_fetch',
      sync_status: 'running',
      start_time: new Date(),
      sync_parameters: { startDate, endDate }
    });

    try {
      logger.info(`Starting GA4 data fetch for account ${ga4AccountId}`);
      
      const analytics = await GA4AuthService.getAnalyticsClient(ga4AccountId);
      const account = await GA4Account.findById(ga4AccountId);
      
      if (!account) {
        throw new Error('GA4 account not found');
      }

      // Update sync status
      await GA4Account.updateSyncStatus(ga4AccountId, 'syncing');

      // Fetch events data with core dimensions and metrics
      const response = await analytics.properties.runReport({
        property: `properties/${account.property_id}`,
        requestBody: {
          dateRanges: [
            {
              startDate: startDate,
              endDate: endDate
            }
          ],
          dimensions: [
            { name: 'eventName' },
            { name: 'clientId' },
            { name: 'sessionId' },
            { name: 'pagePath' },
            { name: 'pageTitle' },
            { name: 'source' },
            { name: 'medium' },
            { name: 'campaign' },
            { name: 'content' },
            { name: 'term' },
            { name: 'deviceCategory' },
            { name: 'browser' },
            { name: 'operatingSystem' },
            { name: 'country' },
            { name: 'city' }
          ],
          metrics: [
            { name: 'eventCount' },
            { name: 'eventValue' }
          ],
          orderBys: [
            {
              dimension: {
                dimensionName: 'eventName'
              }
            }
          ]
        }
      });

      logger.info(`Received ${response.data.rows?.length || 0} event rows from GA4`);

      // Process and save the data
      const processedEvents = await this.processGA4Events(
        response.data.rows || [],
        ga4AccountId
      );

      // Build conversion paths
      await this.buildConversionPaths(ga4AccountId, startDate, endDate);

      // Update sync completion
      await GA4Account.updateSyncStatus(ga4AccountId, 'success');
      await SyncLog.updateStatus(syncLogId, 'success', {
        records_processed: processedEvents.length,
        records_success: processedEvents.length,
        end_time: new Date()
      });

      logger.info(`GA4 data sync completed successfully for account ${ga4AccountId}`);
      
      return {
        success: true,
        eventsProcessed: processedEvents.length,
        syncLogId
      };

    } catch (error) {
      logger.error(`GA4 data fetch failed for account ${ga4AccountId}:`, error);
      
      await GA4Account.updateSyncStatus(ga4AccountId, 'error', error.message);
      await SyncLog.updateStatus(syncLogId, 'error', {
        error_details: { message: error.message, stack: error.stack },
        end_time: new Date()
      });
      
      throw error;
    }
  }

  // Process raw GA4 event data
  async processGA4Events(rows, ga4AccountId) {
    const processedEvents = [];
    
    for (const row of rows) {
      try {
        const eventData = this.parseEventRow(row, ga4AccountId);
        if (eventData) {
          const savedEvent = await GA4Event.create(eventData);
          processedEvents.push(savedEvent);
        }
      } catch (error) {
        logger.warn('Error processing GA4 event row:', error);
        continue; // Skip this row and continue
      }
    }

    logger.info(`Processed ${processedEvents.length} events from GA4`);
    return processedEvents;
  }

  // Parse individual event row from GA4
  parseEventRow(row, ga4AccountId) {
    const dimensions = row.dimensionValues || [];
    const metrics = row.metricValues || [];

    // Extract dimension values
    const eventName = dimensions[0]?.value || 'unknown_event';
    const clientId = dimensions[1]?.value;
    const sessionId = dimensions[2]?.value;
    const pagePath = dimensions[3]?.value;
    const pageTitle = dimensions[4]?.value;
    const utmSource = dimensions[5]?.value;
    const utmMedium = dimensions[6]?.value;
    const utmCampaign = dimensions[7]?.value;
    const utmContent = dimensions[8]?.value;
    const utmTerm = dimensions[9]?.value;
    const deviceCategory = dimensions[10]?.value;
    const browser = dimensions[11]?.value;
    const operatingSystem = dimensions[12]?.value;
    const country = dimensions[13]?.value;
    const city = dimensions[14]?.value;

    // Extract metric values
    const eventCount = parseInt(metrics[0]?.value || '0');
    const eventValue = parseFloat(metrics[1]?.value || '0');

    // Skip if no client ID (required for tracking)
    if (!clientId) {
      return null;
    }

    return {
      ga4_account_id: ga4AccountId,
      ga_client_id: clientId,
      session_id: sessionId,
      event_name: eventName,
      event_timestamp: new Date(), // TODO: Get actual timestamp from GA4
      page_path: pagePath,
      page_title: pageTitle,
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      utm_content: utmContent,
      utm_term: utmTerm,
      device_category: deviceCategory,
      browser: browser,
      operating_system: operatingSystem,
      country: country,
      city: city,
      event_value: eventValue,
      ga4_raw_data: {
        eventCount,
        dimensions: row.dimensionValues,
        metrics: row.metricValues
      }
    };
  }

  // Build conversion paths from processed events
  async buildConversionPaths(ga4AccountId, startDate, endDate) {
    logger.info(`Building conversion paths for account ${ga4AccountId}`);

    // Get events grouped by user for the date range
    const userEvents = await GA4Event.getEventsForPathBuilding(
      ga4AccountId, 
      startDate, 
      endDate
    );

    const pathsCreated = [];

    // Process each user's events
    for (const userId in userEvents) {
      const events = userEvents[userId];
      
      // Sort events by timestamp
      events.sort((a, b) => new Date(a.event_timestamp) - new Date(b.event_timestamp));

      // Build conversion path for this user
      const userPaths = await this.createConversionPathsForUser(
        userId, 
        events, 
        ga4AccountId
      );
      
      pathsCreated.push(...userPaths);
    }

    logger.info(`Created ${pathsCreated.length} conversion path records`);
    return pathsCreated;
  }

  // Create conversion paths for a specific user
  async createConversionPathsForUser(userId, events, ga4AccountId) {
    const paths = [];
    let previousEventTime = null;

    for (let i = 0; i < events.length; i++) {
      const event = events[i];
      const eventTime = new Date(event.event_timestamp);
      
      // Calculate time from previous event
      const timeFromPrevious = previousEventTime 
        ? eventTime - previousEventTime 
        : null;

      // Check if this is a conversion event
      const isConversion = this.isConversionEvent(event.event_name);
      const conversionType = isConversion ? this.getConversionType(event.event_name) : null;

      // Try to match with campaign based on UTM parameters
      const campaignId = await this.findCampaignByUTM(
        event.utm_source,
        event.utm_medium, 
        event.utm_campaign
      );

      const pathData = {
        user_id: userId,
        session_id: event.session_id,
        ga_client_id: event.ga_client_id,
        campaign_id: campaignId,
        path_sequence: i + 1,
        event_type: this.categorizeEvent(event.event_name),
        event_name: event.event_name,
        event_timestamp: eventTime,
        time_from_previous_event: timeFromPrevious,
        utm_source: event.utm_source,
        utm_medium: event.utm_medium,
        utm_campaign: event.utm_campaign,
        page_path: event.page_path,
        event_value: event.event_value,
        event_properties: {
          device_category: event.device_category,
          browser: event.browser,
          country: event.country,
          city: event.city
        },
        is_conversion: isConversion,
        conversion_type: conversionType
      };

      const savedPath = await ConversionPath.create(pathData);
      paths.push(savedPath);

      previousEventTime = eventTime;
    }

    return paths;
  }

  // Categorize event type
  categorizeEvent(eventName) {
    if (eventName.includes('click') || eventName.includes('ad_')) {
      return 'acquisition';
    } else if (eventName.includes('view') || eventName.includes('page_')) {
      return 'engagement';
    } else if (this.isConversionEvent(eventName)) {
      return 'conversion';
    } else if (eventName.includes('login') || eventName.includes('signup')) {
      return 'activation';
    } else {
      return 'engagement';
    }
  }

  // Check if event is a conversion event
  isConversionEvent(eventName) {
    const conversionEvents = [
      'user_registration',
      'first_login', 
      'trial_start',
      'payment_completed',
      'purchase'
    ];
    return conversionEvents.includes(eventName);
  }

  // Get conversion type
  getConversionType(eventName) {
    const conversionTypes = {
      'user_registration': 'signup',
      'first_login': 'activation',
      'trial_start': 'trial',
      'payment_completed': 'purchase',
      'purchase': 'purchase'
    };
    return conversionTypes[eventName] || 'other';
  }

  // Find campaign ID by UTM parameters
  async findCampaignByUTM(utmSource, utmMedium, utmCampaign) {
    if (!utmSource || !utmMedium || !utmCampaign) {
      return null;
    }

    try {
      // First check UTM mapping table
      const mapping = await db.query(`
        SELECT campaign_id FROM utm_campaign_mapping 
        WHERE utm_source = $1 AND utm_medium = $2 AND utm_campaign = $3
      `, [utmSource, utmMedium, utmCampaign]);

      if (mapping.rows.length > 0) {
        return mapping.rows[0].campaign_id;
      }

      // If no mapping found, try to find campaign by name similarity
      const campaign = await db.query(`
        SELECT c.id FROM campaigns c 
        JOIN marketing_channels mc ON c.channel_id = mc.id
        WHERE c.campaign_name ILIKE $1 
        OR mc.name ILIKE $2
        LIMIT 1
      `, [`%${utmCampaign}%`, `%${utmSource}%`]);

      if (campaign.rows.length > 0) {
        // Create automatic mapping for future use
        await db.query(`
          INSERT INTO utm_campaign_mapping (utm_source, utm_medium, utm_campaign, campaign_id, auto_mapped)
          VALUES ($1, $2, $3, $4, true)
          ON CONFLICT (utm_source, utm_medium, utm_campaign) DO NOTHING
        `, [utmSource, utmMedium, utmCampaign, campaign.rows[0].id]);

        return campaign.rows[0].id;
      }

      return null;
    } catch (error) {
      logger.warn('Error finding campaign by UTM:', error);
      return null;
    }
  }

  // Sync data for all active accounts
  async syncAllAccounts() {
    logger.info('Starting GA4 sync for all active accounts');
    
    const accounts = await GA4Account.findAccountsForSync();
    const results = [];

    for (const account of accounts) {
      try {
        const endDate = moment().format('YYYY-MM-DD');
        const startDate = moment().subtract(7, 'days').format('YYYY-MM-DD');
        
        const result = await this.fetchGA4Data(account.id, startDate, endDate);
        results.push({ accountId: account.id, success: true, ...result });
        
        // Add delay between accounts to avoid rate limiting
        await this.delay(2000);
        
      } catch (error) {
        logger.error(`Failed to sync account ${account.id}:`, error);
        results.push({ 
          accountId: account.id, 
          success: false, 
          error: error.message 
        });
      }
    }

    logger.info(`GA4 sync completed. ${results.filter(r => r.success).length}/${results.length} accounts synced successfully`);
    return results;
  }

  // Utility function for delays
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Get conversion path for specific user
  async getUserConversionPath(userId, ga4AccountId, days = 30) {
    return await ConversionPath.getUserPath(userId, ga4AccountId, days);
  }

  // Get conversion paths by campaign
  async getCampaignConversionPaths(campaignId, days = 30) {
    return await ConversionPath.getByCampaign(campaignId, days);
  }
}

module.exports = new GA4DataService();