const express = require('express');
const AnalyticsController = require('../../controllers/analyticsController');

const router = express.Router();
const analyticsController = new AnalyticsController();

// Dashboard and overview routes
router.get('/dashboard', analyticsController.getDashboardData.bind(analyticsController));
router.get('/summary', analyticsController.getAnalyticsSummary.bind(analyticsController));

// KPI calculation routes
router.post('/kpis/daily', analyticsController.calculateDailyKPIs.bind(analyticsController));
router.post('/kpis/monthly', analyticsController.calculateMonthlyKPIs.bind(analyticsController));

// Channel performance routes
router.get('/channels/rankings', analyticsController.getLatestChannelRankings.bind(analyticsController));
router.post('/channels/rankings', analyticsController.getChannelRankings.bind(analyticsController));
router.get('/channels/compare', analyticsController.compareChannels.bind(analyticsController));
router.post('/channels/budget-recommendations', analyticsController.getBudgetRecommendations.bind(analyticsController));

// Alert system routes
router.post('/alerts/detect', analyticsController.runAnomalyDetection.bind(analyticsController));
router.get('/alerts', analyticsController.getActiveAlerts.bind(analyticsController));
router.get('/alerts/summary', analyticsController.getAlertSummary.bind(analyticsController));
router.put('/alerts/:id/acknowledge', analyticsController.acknowledgeAlert.bind(analyticsController));
router.put('/alerts/:id/dismiss', analyticsController.dismissAlert.bind(analyticsController));

// Recommendation engine routes
router.post('/recommendations/generate', analyticsController.generateRecommendations.bind(analyticsController));
router.get('/recommendations', analyticsController.getActiveRecommendations.bind(analyticsController));
router.get('/recommendations/summary', analyticsController.getRecommendationSummary.bind(analyticsController));
router.put('/recommendations/:id/status', analyticsController.updateRecommendationStatus.bind(analyticsController));

// Report export routes
router.post('/reports/generate', analyticsController.generateReport.bind(analyticsController));
router.get('/reports/download/:id', analyticsController.downloadReport.bind(analyticsController));

// Batch processing routes
router.post('/batch/daily-analytics', analyticsController.runDailyAnalytics.bind(analyticsController));

module.exports = router;