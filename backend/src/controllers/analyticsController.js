const KpiCalculationService = require('../services/analytics/kpiCalculationService');
const ChannelPerformanceService = require('../services/analytics/channelPerformanceService');
const AlertService = require('../services/analytics/alertService');
const RecommendationEngine = require('../services/analytics/recommendationEngine');
const ReportExportService = require('../services/analytics/reportExportService');
const logger = require('../utils/logger');
const moment = require('moment');
const path = require('path');
const fs = require('fs').promises;

class AnalyticsController {
  constructor() {
    this.kpiService = new KpiCalculationService();
    this.channelService = new ChannelPerformanceService();
    this.alertService = new AlertService();
    this.recommendationEngine = new RecommendationEngine();
    this.reportService = new ReportExportService();
    
    // Initialize report service
    this.reportService.init().catch(error => {
      logger.error('Failed to initialize report service:', error);
    });
  }

  // Dashboard data endpoint
  async getDashboardData(req, res) {
    try {
      const {
        start_date,
        end_date,
        channel_id,
        campaign_id
      } = req.query;

      const startDate = start_date || moment().subtract(30, 'days').format('YYYY-MM-DD');
      const endDate = end_date || moment().format('YYYY-MM-DD');

      const dashboardData = await this.kpiService.getDashboardData(startDate, endDate, {
        channelId: channel_id,
        campaignId: campaign_id
      });

      // Get recent alerts
      const recentAlerts = await this.alertService.getActiveAlerts({ limit: 5 });
      
      // Get top recommendations
      const recommendations = await this.recommendationEngine.getActiveRecommendations({ 
        limit: 5 
      });

      res.json({
        success: true,
        data: {
          ...dashboardData,
          recentAlerts,
          topRecommendations: recommendations
        }
      });

    } catch (error) {
      logger.error('Error getting dashboard data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve dashboard data'
      });
    }
  }

  // KPI calculation endpoints
  async calculateDailyKPIs(req, res) {
    try {
      const { 
        analysis_date = moment().subtract(1, 'day').format('YYYY-MM-DD'),
        channel_id,
        campaign_id,
        force_recalculate = false
      } = req.body;

      const results = await this.kpiService.calculateDailyKPIs(analysis_date, {
        channelId: channel_id,
        campaignId: campaign_id,
        forceRecalculate: force_recalculate === 'true'
      });

      res.json({
        success: true,
        data: {
          analysisDate: analysis_date,
          recordsProcessed: results.length,
          results
        }
      });

    } catch (error) {
      logger.error('Error calculating daily KPIs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to calculate daily KPIs'
      });
    }
  }

  async calculateMonthlyKPIs(req, res) {
    try {
      const { 
        year = moment().year(),
        month = moment().month() + 1,
        channel_id,
        campaign_id
      } = req.body;

      const results = await this.kpiService.calculateMonthlyKPIs(parseInt(year), parseInt(month), {
        channelId: channel_id,
        campaignId: campaign_id
      });

      res.json({
        success: true,
        data: {
          period: `${year}-${month.toString().padStart(2, '0')}`,
          recordsProcessed: results.length,
          results
        }
      });

    } catch (error) {
      logger.error('Error calculating monthly KPIs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to calculate monthly KPIs'
      });
    }
  }

  // Channel performance endpoints
  async getChannelRankings(req, res) {
    try {
      const {
        analysis_date = moment().format('YYYY-MM-DD'),
        min_data_points = 7,
        lookback_days = 30
      } = req.query;

      const rankings = await this.channelService.generateChannelRankings(analysis_date, {
        minDataPoints: parseInt(min_data_points),
        lookbackDays: parseInt(lookback_days)
      });

      res.json({
        success: true,
        data: {
          analysisDate: analysis_date,
          rankings
        }
      });

    } catch (error) {
      logger.error('Error getting channel rankings:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get channel rankings'
      });
    }
  }

  async getLatestChannelRankings(req, res) {
    try {
      const rankings = await this.channelService.getLatestChannelRankings();

      res.json({
        success: true,
        data: rankings
      });

    } catch (error) {
      logger.error('Error getting latest channel rankings:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get latest channel rankings'
      });
    }
  }

  async compareChannels(req, res) {
    try {
      const {
        channel_ids,
        start_date = moment().subtract(30, 'days').format('YYYY-MM-DD'),
        end_date = moment().format('YYYY-MM-DD')
      } = req.query;

      if (!channel_ids) {
        return res.status(400).json({
          success: false,
          error: 'channel_ids parameter is required'
        });
      }

      const channelIds = Array.isArray(channel_ids) 
        ? channel_ids.map(id => parseInt(id))
        : channel_ids.split(',').map(id => parseInt(id.trim()));

      const comparison = await this.channelService.compareChannels(channelIds, start_date, end_date);

      res.json({
        success: true,
        data: comparison
      });

    } catch (error) {
      logger.error('Error comparing channels:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to compare channels'
      });
    }
  }

  async getBudgetRecommendations(req, res) {
    try {
      const {
        total_budget,
        current_allocations,
        risk_tolerance = 'medium'
      } = req.body;

      if (!total_budget) {
        return res.status(400).json({
          success: false,
          error: 'total_budget is required'
        });
      }

      const recommendations = await this.channelService.getBudgetReallocationRecommendations(
        parseFloat(total_budget),
        {
          currentAllocations: current_allocations || {},
          riskTolerance: risk_tolerance
        }
      );

      res.json({
        success: true,
        data: recommendations
      });

    } catch (error) {
      logger.error('Error getting budget recommendations:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get budget recommendations'
      });
    }
  }

  // Alert system endpoints
  async runAnomalyDetection(req, res) {
    try {
      const {
        analysis_date = moment().format('YYYY-MM-DD'),
        channel_ids,
        campaign_ids,
        force_recalculation = false
      } = req.body;

      const channelIds = channel_ids ? (Array.isArray(channel_ids) ? channel_ids : [channel_ids]) : null;
      const campaignIds = campaign_ids ? (Array.isArray(campaign_ids) ? campaign_ids : [campaign_ids]) : null;

      const alerts = await this.alertService.detectAnomalies({
        analysisDate: analysis_date,
        channelIds,
        campaignIds,
        forceRecalculation: force_recalculation === 'true'
      });

      res.json({
        success: true,
        data: {
          analysisDate: analysis_date,
          alertsGenerated: alerts.length,
          alerts
        }
      });

    } catch (error) {
      logger.error('Error running anomaly detection:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to run anomaly detection'
      });
    }
  }

  async getActiveAlerts(req, res) {
    try {
      const {
        severity,
        channel_id,
        campaign_id,
        limit = 50,
        offset = 0
      } = req.query;

      const alerts = await this.alertService.getActiveAlerts({
        severity,
        channelId: channel_id,
        campaignId: campaign_id,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });

      res.json({
        success: true,
        data: alerts
      });

    } catch (error) {
      logger.error('Error getting active alerts:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get active alerts'
      });
    }
  }

  async acknowledgeAlert(req, res) {
    try {
      const { id } = req.params;
      const { acknowledged_by } = req.body;

      if (!acknowledged_by) {
        return res.status(400).json({
          success: false,
          error: 'acknowledged_by is required'
        });
      }

      const alert = await this.alertService.acknowledgeAlert(parseInt(id), acknowledged_by);

      res.json({
        success: true,
        data: alert
      });

    } catch (error) {
      logger.error('Error acknowledging alert:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to acknowledge alert'
      });
    }
  }

  async dismissAlert(req, res) {
    try {
      const { id } = req.params;
      const { dismissed_by } = req.body;

      if (!dismissed_by) {
        return res.status(400).json({
          success: false,
          error: 'dismissed_by is required'
        });
      }

      const alert = await this.alertService.dismissAlert(parseInt(id), dismissed_by);

      res.json({
        success: true,
        data: alert
      });

    } catch (error) {
      logger.error('Error dismissing alert:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to dismiss alert'
      });
    }
  }

  async getAlertSummary(req, res) {
    try {
      const { days = 7 } = req.query;
      const summary = await this.alertService.getAlertSummary(parseInt(days));

      res.json({
        success: true,
        data: summary
      });

    } catch (error) {
      logger.error('Error getting alert summary:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get alert summary'
      });
    }
  }

  // Recommendation engine endpoints
  async generateRecommendations(req, res) {
    try {
      const {
        analysis_date = moment().format('YYYY-MM-DD'),
        channel_ids,
        campaign_ids,
        lookback_days = 30,
        min_data_points = 7
      } = req.body;

      const channelIds = channel_ids ? (Array.isArray(channel_ids) ? channel_ids : [channel_ids]) : null;
      const campaignIds = campaign_ids ? (Array.isArray(campaign_ids) ? campaign_ids : [campaign_ids]) : null;

      const recommendations = await this.recommendationEngine.generateRecommendations({
        analysisDate: analysis_date,
        channelIds,
        campaignIds,
        lookbackDays: parseInt(lookback_days),
        minDataPoints: parseInt(min_data_points)
      });

      res.json({
        success: true,
        data: {
          analysisDate: analysis_date,
          recommendationsGenerated: recommendations.length,
          recommendations
        }
      });

    } catch (error) {
      logger.error('Error generating recommendations:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate recommendations'
      });
    }
  }

  async getActiveRecommendations(req, res) {
    try {
      const {
        priority,
        recommendation_type,
        channel_id,
        limit = 20,
        offset = 0
      } = req.query;

      const recommendations = await this.recommendationEngine.getActiveRecommendations({
        priority,
        recommendationType: recommendation_type,
        channelId: channel_id,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });

      res.json({
        success: true,
        data: recommendations
      });

    } catch (error) {
      logger.error('Error getting active recommendations:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get active recommendations'
      });
    }
  }

  async updateRecommendationStatus(req, res) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!['accepted', 'rejected', 'implemented'].includes(status)) {
        return res.status(400).json({
          success: false,
          error: 'Status must be one of: accepted, rejected, implemented'
        });
      }

      const recommendation = await this.recommendationEngine.updateRecommendationStatus(
        parseInt(id), 
        status
      );

      res.json({
        success: true,
        data: recommendation
      });

    } catch (error) {
      logger.error('Error updating recommendation status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update recommendation status'
      });
    }
  }

  async getRecommendationSummary(req, res) {
    try {
      const summary = await this.recommendationEngine.getRecommendationSummary();

      res.json({
        success: true,
        data: summary
      });

    } catch (error) {
      logger.error('Error getting recommendation summary:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get recommendation summary'
      });
    }
  }

  // Report export endpoints
  async generateReport(req, res) {
    try {
      const {
        report_type,
        format,
        start_date,
        end_date,
        filters = {},
        created_by = 'api_user'
      } = req.body;

      if (!report_type || !format) {
        return res.status(400).json({
          success: false,
          error: 'report_type and format are required'
        });
      }

      const dateRange = {
        startDate: start_date || moment().subtract(30, 'days').format('YYYY-MM-DD'),
        endDate: end_date || moment().format('YYYY-MM-DD')
      };

      const reportInfo = await this.reportService.generateReport(report_type, format, {
        dateRange,
        filters,
        createdBy: created_by
      });

      res.json({
        success: true,
        data: reportInfo
      });

    } catch (error) {
      logger.error('Error generating report:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to generate report'
      });
    }
  }

  async downloadReport(req, res) {
    try {
      const { id } = req.params;
      const reportInfo = await this.reportService.getReportDownloadInfo(parseInt(id));

      // Check if file exists
      try {
        await fs.access(reportInfo.filePath);
      } catch (error) {
        return res.status(404).json({
          success: false,
          error: 'Report file not found'
        });
      }

      // Set appropriate headers for download
      res.setHeader('Content-Disposition', `attachment; filename="${reportInfo.fileName}"`);
      res.setHeader('Content-Type', this.getContentType(reportInfo.format));
      res.setHeader('Content-Length', reportInfo.fileSize);

      // Stream the file
      const fileStream = require('fs').createReadStream(reportInfo.filePath);
      fileStream.pipe(res);

    } catch (error) {
      logger.error('Error downloading report:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to download report'
      });
    }
  }

  // Utility methods
  getContentType(format) {
    const contentTypes = {
      csv: 'text/csv',
      json: 'application/json',
      pdf: 'application/pdf',
      excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    };

    return contentTypes[format.toLowerCase()] || 'application/octet-stream';
  }

  // Batch processing endpoints
  async runDailyAnalytics(req, res) {
    try {
      const {
        analysis_date = moment().subtract(1, 'day').format('YYYY-MM-DD')
      } = req.body;

      logger.info(`Starting daily analytics processing for ${analysis_date}`);

      // Run KPI calculations
      const kpiResults = await this.kpiService.calculateDailyKPIs(analysis_date, {
        forceRecalculate: true
      });

      // Generate channel rankings
      const rankings = await this.channelService.generateChannelRankings(analysis_date);

      // Run anomaly detection
      const alerts = await this.alertService.detectAnomalies({
        analysisDate: analysis_date
      });

      // Generate recommendations
      const recommendations = await this.recommendationEngine.generateRecommendations({
        analysisDate: analysis_date
      });

      res.json({
        success: true,
        data: {
          analysisDate: analysis_date,
          kpiRecords: kpiResults.length,
          channelRankings: rankings.length,
          alertsGenerated: alerts.length,
          recommendationsGenerated: recommendations.length,
          completedAt: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Error running daily analytics:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to run daily analytics processing'
      });
    }
  }

  async getAnalyticsSummary(req, res) {
    try {
      // Get summary data from all services
      const alertSummary = await this.alertService.getAlertSummary(7);
      const recommendationSummary = await this.recommendationEngine.getRecommendationSummary();
      const dashboardData = await this.kpiService.getDashboardData(
        moment().subtract(7, 'days').format('YYYY-MM-DD'),
        moment().format('YYYY-MM-DD')
      );

      res.json({
        success: true,
        data: {
          alerts: alertSummary,
          recommendations: recommendationSummary,
          performance: {
            totalInvestment: dashboardData.overview.totalInvestment,
            totalConversions: dashboardData.overview.totalConversions,
            averageROI: dashboardData.overview.averageROI,
            topChannel: dashboardData.channelPerformance[0]?.channelName || 'N/A'
          },
          lastUpdated: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Error getting analytics summary:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get analytics summary'
      });
    }
  }
}

module.exports = AnalyticsController;