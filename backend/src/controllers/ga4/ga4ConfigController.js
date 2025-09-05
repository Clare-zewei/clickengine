const GA4SchedulerService = require('../../services/ga4/schedulerService');
const GA4DataService = require('../../services/ga4/dataService');
const GA4Account = require('../../models/ga4/GA4Account');
const SyncLog = require('../../models/ga4/SyncLog');
const logger = require('../../utils/logger');

// @desc    Get GA4 configuration dashboard
// @route   GET /api/v1/ga4/config/dashboard
// @access  Public
const getConfigDashboard = async (req, res, next) => {
  try {
    // Get account statistics
    const accountStats = await GA4Account.getSyncStats();
    
    // Get recent sync logs
    const recentSyncs = await SyncLog.getRecent(24, 10);
    
    // Get scheduler status
    const schedulerStatus = GA4SchedulerService.getJobStatuses();
    
    // Get failed syncs
    const failedSyncs = await SyncLog.getFailedSyncs(7);

    const dashboard = {
      accounts: accountStats,
      scheduler: schedulerStatus,
      recent_syncs: recentSyncs,
      failed_syncs: failedSyncs.slice(0, 5), // Last 5 failed syncs
      sync_health: {
        last_24h_success_rate: recentSyncs.length > 0 
          ? (recentSyncs.filter(s => s.sync_status === 'success').length / recentSyncs.length) * 100
          : 0
      }
    };

    res.status(200).json({
      success: true,
      data: dashboard
    });
  } catch (error) {
    logger.error('Error getting GA4 config dashboard:', error);
    next(error);
  }
};

// @desc    Get sync logs with filtering
// @route   GET /api/v1/ga4/config/sync-logs
// @access  Public
const getSyncLogs = async (req, res, next) => {
  try {
    const { 
      accountId, 
      status, 
      hours = 24, 
      limit = 50 
    } = req.query;

    let logs;
    
    if (accountId) {
      logs = await SyncLog.findByAccount(accountId, limit);
    } else {
      logs = await SyncLog.getRecent(hours, limit);
    }

    // Filter by status if provided
    if (status) {
      logs = logs.filter(log => log.sync_status === status);
    }

    res.status(200).json({
      success: true,
      count: logs.length,
      data: logs
    });
  } catch (error) {
    logger.error('Error getting sync logs:', error);
    next(error);
  }
};

// @desc    Get sync statistics
// @route   GET /api/v1/ga4/config/sync-stats
// @access  Public
const getSyncStatistics = async (req, res, next) => {
  try {
    const { days = 7 } = req.query;
    
    const stats = await SyncLog.getSyncStats(days);
    
    // Group stats by sync type and calculate rates
    const processedStats = stats.reduce((acc, stat) => {
      if (!acc[stat.sync_type]) {
        acc[stat.sync_type] = {
          sync_type: stat.sync_type,
          total_syncs: 0,
          successful_syncs: 0,
          failed_syncs: 0,
          avg_duration: 0,
          total_records: 0,
          success_rate: 0
        };
      }
      
      const count = parseInt(stat.sync_count);
      acc[stat.sync_type].total_syncs += count;
      
      if (stat.sync_status === 'success') {
        acc[stat.sync_type].successful_syncs += count;
      } else if (stat.sync_status === 'error') {
        acc[stat.sync_type].failed_syncs += count;
      }
      
      acc[stat.sync_type].avg_duration = parseFloat(stat.avg_duration_seconds || 0);
      acc[stat.sync_type].total_records += parseInt(stat.total_records_processed || 0);
      
      return acc;
    }, {});

    // Calculate success rates
    Object.values(processedStats).forEach(stat => {
      if (stat.total_syncs > 0) {
        stat.success_rate = (stat.successful_syncs / stat.total_syncs) * 100;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        timeframe: `${days} days`,
        statistics: Object.values(processedStats)
      }
    });
  } catch (error) {
    logger.error('Error getting sync statistics:', error);
    next(error);
  }
};

// @desc    Trigger manual sync for account
// @route   POST /api/v1/ga4/config/sync/:accountId
// @access  Private
const triggerManualSync = async (req, res, next) => {
  try {
    const { accountId } = req.params;
    const { startDate, endDate, force = false } = req.body;

    const result = await GA4SchedulerService.triggerAccountSync(accountId, {
      startDate,
      endDate,
      force
    });

    res.status(200).json({
      success: true,
      message: 'Manual sync triggered successfully',
      data: result
    });
  } catch (error) {
    logger.error('Error triggering manual sync:', error);
    next(error);
  }
};

// @desc    Sync all accounts
// @route   POST /api/v1/ga4/config/sync-all
// @access  Private
const syncAllAccounts = async (req, res, next) => {
  try {
    const results = await GA4SchedulerService.syncAllAccountsNow();

    res.status(200).json({
      success: true,
      message: 'Sync triggered for all accounts',
      data: {
        accounts_processed: results.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        results: results
      }
    });
  } catch (error) {
    logger.error('Error syncing all accounts:', error);
    next(error);
  }
};

// @desc    Get scheduler status and controls
// @route   GET /api/v1/ga4/config/scheduler
// @access  Public
const getSchedulerStatus = async (req, res, next) => {
  try {
    const status = GA4SchedulerService.getJobStatuses();

    res.status(200).json({
      success: true,
      data: status
    });
  } catch (error) {
    logger.error('Error getting scheduler status:', error);
    next(error);
  }
};

// @desc    Control scheduler (start/stop/restart)
// @route   POST /api/v1/ga4/config/scheduler/:action
// @access  Private
const controlScheduler = async (req, res, next) => {
  try {
    const { action } = req.params;

    let result;
    switch (action) {
      case 'start':
        GA4SchedulerService.init();
        result = { message: 'Scheduler started' };
        break;
      case 'stop':
        GA4SchedulerService.stop();
        result = { message: 'Scheduler stopped' };
        break;
      case 'restart':
        GA4SchedulerService.restart();
        result = { message: 'Scheduler restarted' };
        break;
      default:
        return res.status(400).json({
          success: false,
          error: 'Invalid action. Use start, stop, or restart'
        });
    }

    const status = GA4SchedulerService.getJobStatuses();

    res.status(200).json({
      success: true,
      data: {
        action: action,
        result: result,
        status: status
      }
    });
  } catch (error) {
    logger.error('Error controlling scheduler:', error);
    next(error);
  }
};

// @desc    Perform health check
// @route   GET /api/v1/ga4/config/health-check
// @access  Public
const performHealthCheck = async (req, res, next) => {
  try {
    const healthStatus = await GA4SchedulerService.performHealthCheck();

    res.status(200).json({
      success: true,
      data: healthStatus
    });
  } catch (error) {
    logger.error('Error performing health check:', error);
    res.status(500).json({
      success: false,
      error: 'Health check failed',
      details: error.message
    });
  }
};

// @desc    Get data quality report
// @route   GET /api/v1/ga4/config/data-quality
// @access  Public
const getDataQualityReport = async (req, res, next) => {
  try {
    const { accountId, days = 7 } = req.query;

    const report = {
      timeframe: `${days} days`,
      account_id: accountId,
      checks: []
    };

    // TODO: Implement comprehensive data quality checks
    // For now, return a basic structure

    const accounts = accountId 
      ? [await GA4Account.findById(accountId)] 
      : await GA4Account.findActive();

    for (const account of accounts.filter(a => a)) {
      const accountReport = {
        account_id: account.id,
        account_name: account.account_name,
        issues: [],
        metrics: {}
      };

      // Check for duplicate events
      // const duplicates = await GA4Event.findDuplicateEvents(account.id);
      // if (duplicates.length > 0) {
      //   accountReport.issues.push({
      //     type: 'duplicate_events',
      //     count: duplicates.length,
      //     severity: 'medium'
      //   });
      // }

      report.checks.push(accountReport);
    }

    res.status(200).json({
      success: true,
      data: report
    });
  } catch (error) {
    logger.error('Error getting data quality report:', error);
    next(error);
  }
};

module.exports = {
  getConfigDashboard,
  getSyncLogs,
  getSyncStatistics,
  triggerManualSync,
  syncAllAccounts,
  getSchedulerStatus,
  controlScheduler,
  performHealthCheck,
  getDataQualityReport
};