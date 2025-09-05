const express = require('express');
const { body } = require('express-validator');
const {
  getConfigDashboard,
  getSyncLogs,
  getSyncStatistics,
  triggerManualSync,
  syncAllAccounts,
  getSchedulerStatus,
  controlScheduler,
  performHealthCheck,
  getDataQualityReport
} = require('../../controllers/ga4/ga4ConfigController');
const { optionalAuth } = require('../../middleware/auth');

const router = express.Router();

// Manual sync validation
const manualSyncValidation = [
  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid ISO date'),
  body('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid ISO date'),
  body('force')
    .optional()
    .isBoolean()
    .withMessage('Force must be a boolean')
];

// Dashboard and monitoring routes
router.route('/dashboard')
  .get(getConfigDashboard);

router.route('/health-check')
  .get(performHealthCheck);

router.route('/data-quality')
  .get(getDataQualityReport);

// Sync management routes
router.route('/sync-logs')
  .get(getSyncLogs);

router.route('/sync-stats')
  .get(getSyncStatistics);

router.route('/sync/:accountId')
  .post(optionalAuth, manualSyncValidation, triggerManualSync);

router.route('/sync-all')
  .post(optionalAuth, syncAllAccounts);

// Scheduler management routes
router.route('/scheduler')
  .get(getSchedulerStatus);

router.route('/scheduler/:action')
  .post(optionalAuth, controlScheduler);

module.exports = router;