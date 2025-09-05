const cron = require('node-cron');
const logger = require('../../utils/logger');
const GA4DataService = require('./dataService');
const GA4Account = require('../../models/ga4/GA4Account');
const SyncLog = require('../../models/ga4/SyncLog');
const ConversionPath = require('../../models/ga4/ConversionPath');
const GA4Event = require('../../models/ga4/GA4Event');

class GA4SchedulerService {
  constructor() {
    this.jobs = new Map();
    this.isInitialized = false;
  }

  // Initialize all scheduled jobs
  init() {
    if (this.isInitialized) {
      logger.warn('GA4 Scheduler already initialized');
      return;
    }

    logger.info('Initializing GA4 Scheduler Service');

    // Hourly data sync for active accounts
    this.scheduleHourlySync();
    
    // Daily comprehensive sync
    this.scheduleDailySync();
    
    // Weekly data cleanup
    this.scheduleWeeklyCleanup();
    
    // Daily health check
    this.scheduleDailyHealthCheck();

    this.isInitialized = true;
    logger.info('GA4 Scheduler Service initialized successfully');
  }

  // Schedule hourly incremental data sync
  scheduleHourlySync() {
    const job = cron.schedule('0 * * * *', async () => {
      try {
        logger.info('Starting hourly GA4 data sync');
        await this.performHourlySync();
      } catch (error) {
        logger.error('Hourly sync failed:', error);
      }
    }, {
      scheduled: true,
      timezone: 'UTC'
    });

    this.jobs.set('hourlySync', job);
    logger.info('Scheduled hourly GA4 data sync (every hour at :00)');
  }

  // Schedule daily comprehensive sync
  scheduleDailySync() {
    const job = cron.schedule('0 2 * * *', async () => {
      try {
        logger.info('Starting daily comprehensive GA4 data sync');
        await this.performDailySync();
      } catch (error) {
        logger.error('Daily sync failed:', error);
      }
    }, {
      scheduled: true,
      timezone: 'UTC'
    });

    this.jobs.set('dailySync', job);
    logger.info('Scheduled daily GA4 comprehensive sync (2:00 AM UTC)');
  }

  // Schedule weekly data cleanup
  scheduleWeeklyCleanup() {
    const job = cron.schedule('0 3 * * 0', async () => {
      try {
        logger.info('Starting weekly GA4 data cleanup');
        await this.performWeeklyCleanup();
      } catch (error) {
        logger.error('Weekly cleanup failed:', error);
      }
    }, {
      scheduled: true,
      timezone: 'UTC'
    });

    this.jobs.set('weeklyCleanup', job);
    logger.info('Scheduled weekly GA4 data cleanup (3:00 AM UTC on Sundays)');
  }

  // Schedule daily health check
  scheduleDailyHealthCheck() {
    const job = cron.schedule('0 1 * * *', async () => {
      try {
        logger.info('Starting daily GA4 health check');
        await this.performHealthCheck();
      } catch (error) {
        logger.error('Daily health check failed:', error);
      }
    }, {
      scheduled: true,
      timezone: 'UTC'
    });

    this.jobs.set('dailyHealthCheck', job);
    logger.info('Scheduled daily GA4 health check (1:00 AM UTC)');
  }

  // Perform hourly incremental sync
  async performHourlySync() {
    const accounts = await GA4Account.findActive();
    const results = [];

    for (const account of accounts) {
      try {
        // Sync last 2 hours to ensure no data is missed
        const endDate = new Date().toISOString().split('T')[0];
        const startDate = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString().split('T')[0];

        const result = await GA4DataService.fetchGA4Data(account.id, startDate, endDate);
        results.push({ accountId: account.id, success: true, ...result });

        // Add delay to avoid rate limiting
        await this.delay(5000);
        
      } catch (error) {
        logger.error(`Hourly sync failed for account ${account.id}:`, error);
        results.push({ 
          accountId: account.id, 
          success: false, 
          error: error.message 
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    logger.info(`Hourly sync completed: ${successCount}/${results.length} accounts synced`);
    
    return results;
  }

  // Perform daily comprehensive sync
  async performDailySync() {
    const accounts = await GA4Account.findActive();
    const results = [];

    for (const account of accounts) {
      try {
        // Sync last 7 days for comprehensive data
        const endDate = new Date().toISOString().split('T')[0];
        const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        const result = await GA4DataService.fetchGA4Data(account.id, startDate, endDate);
        results.push({ accountId: account.id, success: true, ...result });

        // Add longer delay for comprehensive sync
        await this.delay(10000);
        
      } catch (error) {
        logger.error(`Daily sync failed for account ${account.id}:`, error);
        results.push({ 
          accountId: account.id, 
          success: false, 
          error: error.message 
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    logger.info(`Daily sync completed: ${successCount}/${results.length} accounts synced`);
    
    return results;
  }

  // Perform weekly data cleanup
  async performWeeklyCleanup() {
    logger.info('Starting weekly data cleanup');

    const cleanupResults = {
      oldEvents: 0,
      oldPaths: 0,
      oldLogs: 0,
      duplicateEvents: 0
    };

    try {
      // Clean up events older than 90 days
      cleanupResults.oldEvents = await GA4Event.deleteOldEvents(90);
      logger.info(`Deleted ${cleanupResults.oldEvents} old events`);

      // Clean up conversion paths older than 90 days
      cleanupResults.oldPaths = await ConversionPath.deleteOldPaths(90);
      logger.info(`Deleted ${cleanupResults.oldPaths} old conversion paths`);

      // Clean up sync logs older than 30 days
      cleanupResults.oldLogs = await SyncLog.deleteOldLogs(30);
      logger.info(`Deleted ${cleanupResults.oldLogs} old sync logs`);

      // TODO: Clean up duplicate events if needed
      // cleanupResults.duplicateEvents = await this.cleanupDuplicateEvents();

      logger.info('Weekly cleanup completed successfully', cleanupResults);
      
    } catch (error) {
      logger.error('Weekly cleanup failed:', error);
      throw error;
    }

    return cleanupResults;
  }

  // Perform daily health check
  async performHealthCheck() {
    logger.info('Starting daily GA4 health check');

    const healthStatus = {
      accounts: {
        total: 0,
        active: 0,
        syncing: 0,
        errors: 0
      },
      sync: {
        last24h: 0,
        successful: 0,
        failed: 0
      },
      data: {
        eventsToday: 0,
        pathsToday: 0
      },
      issues: []
    };

    try {
      // Check account statuses
      const accounts = await GA4Account.findAll();
      healthStatus.accounts.total = accounts.length;
      
      accounts.forEach(account => {
        if (account.is_active) {
          healthStatus.accounts.active++;
          
          if (account.sync_status === 'syncing') {
            healthStatus.accounts.syncing++;
          } else if (account.sync_status === 'error') {
            healthStatus.accounts.errors++;
            healthStatus.issues.push({
              type: 'account_sync_error',
              accountId: account.id,
              message: account.sync_error_message
            });
          }
        }
      });

      // Check sync logs from last 24 hours
      const recentLogs = await SyncLog.getRecent(24);
      healthStatus.sync.last24h = recentLogs.length;
      
      recentLogs.forEach(log => {
        if (log.sync_status === 'success') {
          healthStatus.sync.successful++;
        } else if (log.sync_status === 'error') {
          healthStatus.sync.failed++;
        }
      });

      // Check data quality
      // TODO: Add specific data quality checks
      
      // Log health status
      logger.info('GA4 Health Check Results:', healthStatus);

      // Alert on critical issues
      if (healthStatus.accounts.errors > 0) {
        logger.warn(`${healthStatus.accounts.errors} GA4 accounts have sync errors`);
      }
      
      if (healthStatus.sync.failed > healthStatus.sync.successful) {
        logger.warn('More sync failures than successes in the last 24 hours');
      }

    } catch (error) {
      logger.error('Health check failed:', error);
      throw error;
    }

    return healthStatus;
  }

  // Manual sync trigger for specific account
  async triggerAccountSync(accountId, options = {}) {
    logger.info(`Manually triggering sync for account ${accountId}`);
    
    try {
      const { startDate, endDate, force = false } = options;
      
      const account = await GA4Account.findById(accountId);
      if (!account) {
        throw new Error('Account not found');
      }

      if (!account.is_active && !force) {
        throw new Error('Account is inactive');
      }

      const start = startDate || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const end = endDate || new Date().toISOString().split('T')[0];

      const result = await GA4DataService.fetchGA4Data(accountId, start, end);
      
      logger.info(`Manual sync completed for account ${accountId}:`, result);
      return result;
      
    } catch (error) {
      logger.error(`Manual sync failed for account ${accountId}:`, error);
      throw error;
    }
  }

  // Sync all accounts immediately
  async syncAllAccountsNow() {
    logger.info('Manually triggering sync for all active accounts');
    return await this.performDailySync();
  }

  // Stop all scheduled jobs
  stop() {
    logger.info('Stopping GA4 Scheduler Service');
    
    this.jobs.forEach((job, name) => {
      job.stop();
      logger.info(`Stopped job: ${name}`);
    });
    
    this.jobs.clear();
    this.isInitialized = false;
    
    logger.info('GA4 Scheduler Service stopped');
  }

  // Restart all jobs
  restart() {
    this.stop();
    this.init();
  }

  // Get job statuses
  getJobStatuses() {
    const statuses = {};
    
    this.jobs.forEach((job, name) => {
      statuses[name] = {
        running: job.running,
        scheduled: job.scheduled
      };
    });
    
    return {
      initialized: this.isInitialized,
      jobCount: this.jobs.size,
      jobs: statuses
    };
  }

  // Utility function for delays
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance
module.exports = new GA4SchedulerService();