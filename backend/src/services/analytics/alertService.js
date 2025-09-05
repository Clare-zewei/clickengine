const logger = require('../../utils/logger');
const db = require('../../config/database');
const moment = require('moment');

class AlertService {
  constructor() {
    this.alertThresholds = {
      conversion_rate: {
        critical: 50,  // % drop
        high: 35,
        medium: 20,
        low: 10
      },
      customer_acquisition_cost: {
        critical: 80,  // % increase
        high: 50,
        medium: 30,
        low: 15
      },
      roi: {
        critical: 60,  // % drop
        high: 40,
        medium: 25,
        low: 15
      },
      ad_spend: {
        critical: 200, // % over budget
        high: 150,
        medium: 120,
        low: 110
      }
    };
  }

  // Main anomaly detection function
  async detectAnomalies(options = {}) {
    const { 
      analysisDate = moment().format('YYYY-MM-DD'),
      channelIds = null,
      campaignIds = null,
      forceRecalculation = false 
    } = options;
    
    logger.info(`Running anomaly detection for ${analysisDate}`);

    try {
      const alerts = [];
      
      // Update performance baselines first
      await this.updatePerformanceBaselines();
      
      // Detect threshold-based anomalies
      const thresholdAlerts = await this.detectThresholdAnomalies(analysisDate, { channelIds, campaignIds });
      alerts.push(...thresholdAlerts);
      
      // Detect trend-based anomalies
      const trendAlerts = await this.detectTrendAnomalies(analysisDate, { channelIds, campaignIds });
      alerts.push(...trendAlerts);
      
      // Detect budget overruns
      const budgetAlerts = await this.detectBudgetOverruns(analysisDate, { channelIds, campaignIds });
      alerts.push(...budgetAlerts);
      
      // Save alerts to database
      for (const alert of alerts) {
        await this.createAlert(alert);
      }
      
      logger.info(`Generated ${alerts.length} alerts for ${analysisDate}`);
      return alerts;

    } catch (error) {
      logger.error('Error in anomaly detection:', error);
      throw error;
    }
  }

  // Detect threshold-based anomalies
  async detectThresholdAnomalies(analysisDate, options = {}) {
    const { channelIds, campaignIds } = options;
    
    try {
      let whereClause = `dk.analysis_date = $1`;
      const params = [analysisDate];
      let paramIndex = 2;

      if (channelIds && channelIds.length > 0) {
        whereClause += ` AND dk.channel_id = ANY($${paramIndex}::int[])`;
        params.push(channelIds);
        paramIndex++;
      }

      if (campaignIds && campaignIds.length > 0) {
        whereClause += ` AND dk.campaign_id = ANY($${paramIndex}::int[])`;
        params.push(campaignIds);
        paramIndex++;
      }

      // Get current performance data with baselines
      const query = `
        SELECT 
          dk.*,
          mc.name as channel_name,
          COALESCE(c.campaign_name, 'N/A') as campaign_name,
          pb_cr.baseline_value as cr_baseline,
          pb_cr.lower_threshold as cr_lower,
          pb_cr.upper_threshold as cr_upper,
          pb_cac.baseline_value as cac_baseline,
          pb_cac.lower_threshold as cac_lower,
          pb_cac.upper_threshold as cac_upper,
          pb_roi.baseline_value as roi_baseline,
          pb_roi.lower_threshold as roi_lower,
          pb_roi.upper_threshold as roi_upper
        FROM daily_kpis dk
        JOIN marketing_channels mc ON dk.channel_id = mc.id
        LEFT JOIN campaigns c ON dk.campaign_id = c.id
        LEFT JOIN performance_baselines pb_cr ON pb_cr.metric_name = 'conversion_rate' 
          AND (pb_cr.channel_id = dk.channel_id OR pb_cr.channel_id IS NULL)
        LEFT JOIN performance_baselines pb_cac ON pb_cac.metric_name = 'customer_acquisition_cost'
          AND (pb_cac.channel_id = dk.channel_id OR pb_cac.channel_id IS NULL)
        LEFT JOIN performance_baselines pb_roi ON pb_roi.metric_name = 'roi'
          AND (pb_roi.channel_id = dk.channel_id OR pb_roi.channel_id IS NULL)
        WHERE ${whereClause}
      `;

      const result = await db.query(query, params);
      const alerts = [];

      for (const row of result.rows) {
        // Check conversion rate anomalies
        if (row.cr_baseline && row.payment_conversion_rate < row.cr_lower) {
          const percentageDrop = ((row.cr_baseline - row.payment_conversion_rate) / row.cr_baseline) * 100;
          
          alerts.push({
            channel_id: row.channel_id,
            campaign_id: row.campaign_id,
            alert_type: 'threshold',
            severity: this.calculateSeverity('conversion_rate', percentageDrop),
            metric_name: 'conversion_rate',
            current_value: row.payment_conversion_rate,
            threshold_value: row.cr_baseline,
            percentage_change: -percentageDrop,
            message: `Conversion rate dropped to ${(row.payment_conversion_rate * 100).toFixed(2)}% (baseline: ${(row.cr_baseline * 100).toFixed(2)}%) for ${row.channel_name || 'Unknown Channel'}`,
            recommendation: this.generateConversionRateRecommendation(percentageDrop, row),
            estimated_impact: this.estimateConversionRateImpact(row, percentageDrop)
          });
        }

        // Check CAC anomalies
        if (row.cac_baseline && row.customer_acquisition_cost > row.cac_upper) {
          const percentageIncrease = ((row.customer_acquisition_cost - row.cac_baseline) / row.cac_baseline) * 100;
          
          alerts.push({
            channel_id: row.channel_id,
            campaign_id: row.campaign_id,
            alert_type: 'threshold',
            severity: this.calculateSeverity('customer_acquisition_cost', percentageIncrease),
            metric_name: 'customer_acquisition_cost',
            current_value: row.customer_acquisition_cost,
            threshold_value: row.cac_baseline,
            percentage_change: percentageIncrease,
            message: `Customer acquisition cost increased to $${row.customer_acquisition_cost.toFixed(2)} (baseline: $${row.cac_baseline.toFixed(2)}) for ${row.channel_name || 'Unknown Channel'}`,
            recommendation: this.generateCACRecommendation(percentageIncrease, row),
            estimated_impact: this.estimateCACImpact(row, percentageIncrease)
          });
        }

        // Check ROI anomalies
        if (row.roi_baseline && row.roi < row.roi_lower) {
          const percentageDrop = ((row.roi_baseline - row.roi) / row.roi_baseline) * 100;
          
          alerts.push({
            channel_id: row.channel_id,
            campaign_id: row.campaign_id,
            alert_type: 'threshold',
            severity: this.calculateSeverity('roi', percentageDrop),
            metric_name: 'roi',
            current_value: row.roi,
            threshold_value: row.roi_baseline,
            percentage_change: -percentageDrop,
            message: `ROI dropped to ${(row.roi * 100).toFixed(1)}% (baseline: ${(row.roi_baseline * 100).toFixed(1)}%) for ${row.channel_name || 'Unknown Channel'}`,
            recommendation: this.generateROIRecommendation(percentageDrop, row),
            estimated_impact: this.estimateROIImpact(row, percentageDrop)
          });
        }
      }

      return alerts;

    } catch (error) {
      logger.error('Error detecting threshold anomalies:', error);
      throw error;
    }
  }

  // Detect trend-based anomalies
  async detectTrendAnomalies(analysisDate, options = {}) {
    const { channelIds, campaignIds } = options;
    
    try {
      // Look at 7-day trends
      const endDate = moment(analysisDate);
      const startDate = endDate.clone().subtract(6, 'days');
      
      let whereClause = `dk.analysis_date >= $1 AND dk.analysis_date <= $2`;
      const params = [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')];
      let paramIndex = 3;

      if (channelIds && channelIds.length > 0) {
        whereClause += ` AND dk.channel_id = ANY($${paramIndex}::int[])`;
        params.push(channelIds);
        paramIndex++;
      }

      if (campaignIds && campaignIds.length > 0) {
        whereClause += ` AND dk.campaign_id = ANY($${paramIndex}::int[])`;
        params.push(campaignIds);
        paramIndex++;
      }

      // Get trend data
      const query = `
        SELECT 
          dk.channel_id,
          dk.campaign_id,
          mc.name as channel_name,
          c.name as campaign_name,
          ARRAY_AGG(dk.payment_conversion_rate ORDER BY dk.analysis_date) as cr_trend,
          ARRAY_AGG(dk.customer_acquisition_cost ORDER BY dk.analysis_date) as cac_trend,
          ARRAY_AGG(dk.roi ORDER BY dk.analysis_date) as roi_trend,
          ARRAY_AGG(dk.analysis_date ORDER BY dk.analysis_date) as dates
        FROM daily_kpis dk
        JOIN marketing_channels mc ON dk.channel_id = mc.id
        LEFT JOIN campaigns c ON dk.campaign_id = c.id
        WHERE ${whereClause}
        GROUP BY dk.channel_id, dk.campaign_id, mc.name, c.name
        HAVING COUNT(*) >= 5  -- Need at least 5 days of data
      `;

      const result = await db.query(query, params);
      const alerts = [];

      for (const row of result.rows) {
        // Analyze conversion rate trend
        const crTrend = this.analyzeTrend(row.cr_trend);
        if (crTrend.isSignificantDecline && crTrend.percentageChange < -25) {
          alerts.push({
            channel_id: row.channel_id,
            campaign_id: row.campaign_id,
            alert_type: 'trend_change',
            severity: crTrend.percentageChange < -50 ? 'critical' : 'high',
            metric_name: 'conversion_rate',
            current_value: crTrend.currentValue,
            threshold_value: crTrend.previousValue,
            percentage_change: crTrend.percentageChange,
            message: `Conversion rate showing declining trend over 7 days (${crTrend.percentageChange.toFixed(1)}% change) for ${row.channel_name || 'Unknown Channel'}`,
            recommendation: 'Review recent campaign changes, ad creative performance, and landing page experience',
            estimated_impact: { type: 'declining_conversions', severity: 'high' }
          });
        }

        // Analyze CAC trend
        const cacTrend = this.analyzeTrend(row.cac_trend);
        if (cacTrend.isSignificantIncrease && cacTrend.percentageChange > 30) {
          alerts.push({
            channel_id: row.channel_id,
            campaign_id: row.campaign_id,
            alert_type: 'trend_change',
            severity: cacTrend.percentageChange > 70 ? 'critical' : 'high',
            metric_name: 'customer_acquisition_cost',
            current_value: cacTrend.currentValue,
            threshold_value: cacTrend.previousValue,
            percentage_change: cacTrend.percentageChange,
            message: `Customer acquisition cost showing increasing trend over 7 days (+${cacTrend.percentageChange.toFixed(1)}%) for ${row.channel_name || 'Unknown Channel'}`,
            recommendation: 'Review targeting settings, bid strategies, and audience quality',
            estimated_impact: { type: 'increasing_costs', severity: 'medium' }
          });
        }

        // Analyze ROI trend
        const roiTrend = this.analyzeTrend(row.roi_trend);
        if (roiTrend.isSignificantDecline && roiTrend.percentageChange < -20) {
          alerts.push({
            channel_id: row.channel_id,
            campaign_id: row.campaign_id,
            alert_type: 'trend_change',
            severity: roiTrend.percentageChange < -40 ? 'critical' : 'high',
            metric_name: 'roi',
            current_value: roiTrend.currentValue,
            threshold_value: roiTrend.previousValue,
            percentage_change: roiTrend.percentageChange,
            message: `ROI showing declining trend over 7 days (${roiTrend.percentageChange.toFixed(1)}% change) for ${row.channel_name || 'Unknown Channel'}`,
            recommendation: 'Immediate optimization needed: review campaign performance, adjust targeting, or pause underperforming campaigns',
            estimated_impact: { type: 'declining_roi', severity: 'high' }
          });
        }
      }

      return alerts;

    } catch (error) {
      logger.error('Error detecting trend anomalies:', error);
      throw error;
    }
  }

  // Detect budget overruns
  async detectBudgetOverruns(analysisDate, options = {}) {
    const { channelIds, campaignIds } = options;
    
    try {
      // Get monthly spend vs budget
      const currentDate = moment(analysisDate);
      const startOfMonth = currentDate.clone().startOf('month');
      
      let whereClause = `dk.analysis_date >= $1 AND dk.analysis_date <= $2 AND c.status = 'active'`;
      const params = [startOfMonth.format('YYYY-MM-DD'), analysisDate];
      let paramIndex = 3;

      if (channelIds && channelIds.length > 0) {
        whereClause += ` AND dk.channel_id = ANY($${paramIndex}::int[])`;
        params.push(channelIds);
        paramIndex++;
      }

      if (campaignIds && campaignIds.length > 0) {
        whereClause += ` AND dk.campaign_id = ANY($${paramIndex}::int[])`;
        params.push(campaignIds);
        paramIndex++;
      }

      const query = `
        SELECT 
          c.id as campaign_id,
          c.name as campaign_name,
          c.channel_id,
          mc.name as channel_name,
          c.budget as monthly_budget,
          SUM(dk.total_ad_spend) as actual_spend,
          COUNT(DISTINCT dk.analysis_date) as active_days
        FROM campaigns c
        JOIN marketing_channels mc ON c.channel_id = mc.id
        LEFT JOIN daily_kpis dk ON c.id = dk.campaign_id
        WHERE ${whereClause}
        GROUP BY c.id, c.name, c.channel_id, mc.name, c.budget
        HAVING c.budget > 0 AND SUM(dk.total_ad_spend) > 0
      `;

      const result = await db.query(query, params);
      const alerts = [];

      for (const row of result.rows) {
        const monthlyBudget = parseFloat(row.monthly_budget);
        const actualSpend = parseFloat(row.actual_spend) || 0;
        const spendPercentage = (actualSpend / monthlyBudget) * 100;
        
        // Calculate expected spend based on days passed in month
        const daysInMonth = currentDate.daysInMonth();
        const daysPassed = currentDate.date();
        const expectedSpendPercentage = (daysPassed / daysInMonth) * 100;
        
        // Alert if spending is significantly ahead of schedule
        if (spendPercentage > expectedSpendPercentage + 20) {
          const overSpendAmount = actualSpend - (monthlyBudget * expectedSpendPercentage / 100);
          
          alerts.push({
            channel_id: row.channel_id,
            campaign_id: row.campaign_id,
            alert_type: 'budget_overrun',
            severity: spendPercentage > expectedSpendPercentage + 50 ? 'critical' : 
                     spendPercentage > expectedSpendPercentage + 35 ? 'high' : 'medium',
            metric_name: 'ad_spend',
            current_value: actualSpend,
            threshold_value: monthlyBudget * expectedSpendPercentage / 100,
            percentage_change: spendPercentage - expectedSpendPercentage,
            message: `Campaign "${row.campaign_name}" has spent $${actualSpend.toFixed(2)} (${spendPercentage.toFixed(1)}% of monthly budget) vs expected $${(monthlyBudget * expectedSpendPercentage / 100).toFixed(2)} (${expectedSpendPercentage.toFixed(1)}%)`,
            recommendation: spendPercentage > 120 ? 'Immediate action required: pause campaign or increase budget' : 'Monitor closely and consider budget adjustment',
            estimated_impact: {
              type: 'budget_overrun',
              overSpendAmount: overSpendAmount.toFixed(2),
              projectedMonthEnd: ((actualSpend / daysPassed) * daysInMonth).toFixed(2)
            }
          });
        }
      }

      return alerts;

    } catch (error) {
      logger.error('Error detecting budget overruns:', error);
      throw error;
    }
  }

  // Analyze trend in data series
  analyzeTrend(values) {
    if (!values || values.length < 3) {
      return { isSignificantDecline: false, isSignificantIncrease: false };
    }

    const numericValues = values.map(v => parseFloat(v) || 0);
    const firstHalf = numericValues.slice(0, Math.floor(numericValues.length / 2));
    const secondHalf = numericValues.slice(Math.floor(numericValues.length / 2));
    
    const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
    
    const percentageChange = firstAvg > 0 ? ((secondAvg - firstAvg) / firstAvg) * 100 : 0;
    
    return {
      percentageChange,
      currentValue: secondAvg,
      previousValue: firstAvg,
      isSignificantDecline: percentageChange < -15,
      isSignificantIncrease: percentageChange > 20
    };
  }

  // Calculate severity based on metric and percentage change
  calculateSeverity(metricName, percentageChange) {
    const thresholds = this.alertThresholds[metricName];
    if (!thresholds) return 'medium';

    const absChange = Math.abs(percentageChange);
    
    if (absChange >= thresholds.critical) return 'critical';
    if (absChange >= thresholds.high) return 'high';
    if (absChange >= thresholds.medium) return 'medium';
    return 'low';
  }

  // Generate recommendations based on alert type
  generateConversionRateRecommendation(percentageDrop, data) {
    if (percentageDrop > 50) {
      return 'URGENT: Check ad settings, landing page functionality, and recent changes. Consider pausing campaign if issue persists.';
    } else if (percentageDrop > 30) {
      return 'Review ad creative performance, landing page conversion elements, and target audience quality.';
    } else {
      return 'Monitor closely and test alternative ad creatives or landing page elements.';
    }
  }

  generateCACRecommendation(percentageIncrease, data) {
    if (percentageIncrease > 80) {
      return 'URGENT: Review bidding strategy, narrow targeting, or pause underperforming ad sets immediately.';
    } else if (percentageIncrease > 50) {
      return 'Optimize targeting parameters, review bid adjustments, and test different audience segments.';
    } else {
      return 'Consider bid optimization, audience refinement, or creative testing.';
    }
  }

  generateROIRecommendation(percentageDrop, data) {
    if (percentageDrop > 60) {
      return 'CRITICAL: Immediate campaign review required. Consider pausing until issues are identified and resolved.';
    } else if (percentageDrop > 40) {
      return 'Urgent optimization needed: review all campaign elements and performance data.';
    } else {
      return 'Optimize campaign performance through A/B testing and performance analysis.';
    }
  }

  // Estimate impact of anomalies
  estimateConversionRateImpact(data, percentageDrop) {
    const expectedConversions = data.total_registrations * (100 / (100 - percentageDrop));
    const lostConversions = expectedConversions - data.total_registrations;
    const estimatedRevenueLoss = lostConversions * 29 * 12; // Assuming $29/month * 12 months

    return {
      type: 'lost_conversions',
      lostConversions: Math.round(lostConversions),
      estimatedRevenueLoss: Math.round(estimatedRevenueLoss),
      severity: percentageDrop > 40 ? 'high' : 'medium'
    };
  }

  estimateCACImpact(data, percentageIncrease) {
    const normalCAC = data.customer_acquisition_cost / (1 + percentageIncrease / 100);
    const extraCost = data.customer_acquisition_cost - normalCAC;
    const totalExtraCost = extraCost * data.total_registrations;

    return {
      type: 'increased_costs',
      extraCostPerCustomer: Math.round(extraCost),
      totalExtraCost: Math.round(totalExtraCost),
      severity: percentageIncrease > 60 ? 'high' : 'medium'
    };
  }

  estimateROIImpact(data, percentageDrop) {
    const normalROI = data.roi / (1 - percentageDrop / 100);
    const lostROI = normalROI - data.roi;
    const estimatedLostRevenue = data.total_ad_spend * lostROI;

    return {
      type: 'lost_roi',
      lostROIPercentage: Math.round(lostROI * 100),
      estimatedLostRevenue: Math.round(estimatedLostRevenue),
      severity: percentageDrop > 50 ? 'high' : 'medium'
    };
  }

  // Update performance baselines
  async updatePerformanceBaselines() {
    try {
      await db.query('SELECT update_performance_baselines()');
      logger.info('Performance baselines updated successfully');
    } catch (error) {
      logger.error('Error updating performance baselines:', error);
      throw error;
    }
  }

  // Create alert in database
  async createAlert(alertData) {
    try {
      // Check if similar alert already exists in the last 24 hours
      const existingQuery = `
        SELECT id FROM alert_notifications 
        WHERE channel_id = $1 
          AND campaign_id = $2 
          AND alert_type = $3 
          AND metric_name = $4
          AND status = 'active'
          AND created_at >= NOW() - INTERVAL '24 hours'
        LIMIT 1
      `;

      const existing = await db.query(existingQuery, [
        alertData.channel_id,
        alertData.campaign_id || null,
        alertData.alert_type,
        alertData.metric_name
      ]);

      if (existing.rows.length > 0) {
        logger.info(`Similar alert already exists, skipping: ${alertData.message}`);
        return existing.rows[0];
      }

      // Create new alert
      const insertQuery = `
        INSERT INTO alert_notifications (
          channel_id, campaign_id, alert_type, severity, metric_name,
          current_value, threshold_value, percentage_change, message,
          recommendation, estimated_impact
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      `;

      const result = await db.query(insertQuery, [
        alertData.channel_id,
        alertData.campaign_id || null,
        alertData.alert_type,
        alertData.severity,
        alertData.metric_name,
        alertData.current_value,
        alertData.threshold_value,
        alertData.percentage_change,
        alertData.message,
        alertData.recommendation,
        JSON.stringify(alertData.estimated_impact)
      ]);

      return result.rows[0];

    } catch (error) {
      logger.error('Error creating alert:', error);
      throw error;
    }
  }

  // Get active alerts
  async getActiveAlerts(options = {}) {
    const { 
      severity = null, 
      channelId = null, 
      campaignId = null, 
      limit = 50,
      offset = 0 
    } = options;

    try {
      let whereClause = `an.status = 'active'`;
      const params = [];
      let paramIndex = 1;

      if (severity) {
        whereClause += ` AND an.severity = $${paramIndex}`;
        params.push(severity);
        paramIndex++;
      }

      if (channelId) {
        whereClause += ` AND an.channel_id = $${paramIndex}`;
        params.push(channelId);
        paramIndex++;
      }

      if (campaignId) {
        whereClause += ` AND an.campaign_id = $${paramIndex}`;
        params.push(campaignId);
        paramIndex++;
      }

      const query = `
        SELECT 
          an.*,
          mc.name as channel_name,
          COALESCE(c.campaign_name, 'N/A') as campaign_name
        FROM alert_notifications an
        LEFT JOIN marketing_channels mc ON an.channel_id = mc.id
        LEFT JOIN campaigns c ON an.campaign_id = c.id
        WHERE ${whereClause}
        ORDER BY 
          CASE an.severity 
            WHEN 'critical' THEN 1 
            WHEN 'high' THEN 2 
            WHEN 'medium' THEN 3 
            ELSE 4 
          END,
          an.created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      params.push(limit, offset);
      const result = await db.query(query, params);

      return result.rows.map(row => ({
        id: row.id,
        channelId: row.channel_id,
        channelName: row.channel_name,
        campaignId: row.campaign_id,
        campaignName: row.campaign_name,
        alertType: row.alert_type,
        severity: row.severity,
        metricName: row.metric_name,
        currentValue: parseFloat(row.current_value),
        thresholdValue: parseFloat(row.threshold_value),
        percentageChange: parseFloat(row.percentage_change),
        message: row.message,
        recommendation: row.recommendation,
        estimatedImpact: row.estimated_impact,
        status: row.status,
        createdAt: row.created_at
      }));

    } catch (error) {
      logger.error('Error getting active alerts:', error);
      throw error;
    }
  }

  // Acknowledge alert
  async acknowledgeAlert(alertId, acknowledgedBy) {
    try {
      const query = `
        UPDATE alert_notifications 
        SET status = 'acknowledged',
            acknowledged_by = $2,
            acknowledged_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
      `;

      const result = await db.query(query, [alertId, acknowledgedBy]);
      return result.rows[0];

    } catch (error) {
      logger.error('Error acknowledging alert:', error);
      throw error;
    }
  }

  // Dismiss alert
  async dismissAlert(alertId, dismissedBy) {
    try {
      const query = `
        UPDATE alert_notifications 
        SET status = 'dismissed',
            acknowledged_by = $2,
            acknowledged_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
      `;

      const result = await db.query(query, [alertId, dismissedBy]);
      return result.rows[0];

    } catch (error) {
      logger.error('Error dismissing alert:', error);
      throw error;
    }
  }

  // Get alert summary statistics
  async getAlertSummary(days = 7) {
    try {
      const query = `
        SELECT 
          severity,
          alert_type,
          COUNT(*) as alert_count,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_count,
          AVG(percentage_change) as avg_change
        FROM alert_notifications
        WHERE created_at >= NOW() - INTERVAL '${days} days'
        GROUP BY severity, alert_type
        ORDER BY 
          CASE severity 
            WHEN 'critical' THEN 1 
            WHEN 'high' THEN 2 
            WHEN 'medium' THEN 3 
            ELSE 4 
          END,
          alert_count DESC
      `;

      const result = await db.query(query);
      
      const summary = {
        totalAlerts: 0,
        activeAlerts: 0,
        criticalAlerts: 0,
        byType: {},
        bySeverity: {},
        generatedAt: new Date().toISOString()
      };

      result.rows.forEach(row => {
        summary.totalAlerts += parseInt(row.alert_count);
        summary.activeAlerts += parseInt(row.active_count);
        
        if (row.severity === 'critical') {
          summary.criticalAlerts += parseInt(row.active_count);
        }

        if (!summary.byType[row.alert_type]) {
          summary.byType[row.alert_type] = 0;
        }
        summary.byType[row.alert_type] += parseInt(row.alert_count);

        if (!summary.bySeverity[row.severity]) {
          summary.bySeverity[row.severity] = 0;
        }
        summary.bySeverity[row.severity] += parseInt(row.alert_count);
      });

      return summary;

    } catch (error) {
      logger.error('Error getting alert summary:', error);
      throw error;
    }
  }
}

module.exports = AlertService;