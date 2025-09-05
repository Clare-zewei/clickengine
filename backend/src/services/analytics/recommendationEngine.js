const logger = require('../../utils/logger');
const db = require('../../config/database');
const moment = require('moment');

class RecommendationEngine {
  constructor() {
    this.recommendationTypes = {
      BUDGET_REALLOCATION: 'budget_reallocation',
      CREATIVE_OPTIMIZATION: 'creative_optimization',
      TARGETING_ADJUSTMENT: 'targeting_adjustment',
      BID_OPTIMIZATION: 'bid_optimization',
      LANDING_PAGE_OPTIMIZATION: 'landing_page_optimization',
      CAMPAIGN_SCALING: 'campaign_scaling',
      AUDIENCE_EXPANSION: 'audience_expansion',
      PERFORMANCE_ALERT: 'performance_alert'
    };

    this.priorityScoring = {
      impact: 0.4,    // Business impact weight
      confidence: 0.3, // Data confidence weight
      effort: 0.2,    // Implementation effort weight
      urgency: 0.1    // Time sensitivity weight
    };
  }

  // Generate comprehensive recommendations
  async generateRecommendations(options = {}) {
    const { 
      analysisDate = moment().format('YYYY-MM-DD'),
      channelIds = null,
      campaignIds = null,
      lookbackDays = 30,
      minDataPoints = 7
    } = options;

    logger.info(`Generating recommendations for ${analysisDate}`);

    try {
      const recommendations = [];

      // Get performance data
      const performanceData = await this.getPerformanceData(analysisDate, lookbackDays, { 
        channelIds, 
        campaignIds 
      });

      // Generate different types of recommendations
      const budgetRecommendations = await this.generateBudgetRecommendations(performanceData);
      const optimizationRecommendations = await this.generateOptimizationRecommendations(performanceData);
      const scalingRecommendations = await this.generateScalingRecommendations(performanceData);
      const alertRecommendations = await this.generateAlertBasedRecommendations(performanceData);

      recommendations.push(
        ...budgetRecommendations,
        ...optimizationRecommendations,
        ...scalingRecommendations,
        ...alertRecommendations
      );

      // Score and prioritize recommendations
      const scoredRecommendations = recommendations.map(rec => ({
        ...rec,
        priority_score: this.calculatePriorityScore(rec),
        generated_at: new Date().toISOString()
      }));

      // Sort by priority score
      scoredRecommendations.sort((a, b) => b.priority_score - a.priority_score);

      // Save to database
      for (const recommendation of scoredRecommendations.slice(0, 20)) { // Top 20
        await this.saveRecommendation(recommendation);
      }

      logger.info(`Generated ${scoredRecommendations.length} recommendations`);
      return scoredRecommendations;

    } catch (error) {
      logger.error('Error generating recommendations:', error);
      throw error;
    }
  }

  // Get performance data for analysis
  async getPerformanceData(analysisDate, lookbackDays, options = {}) {
    const { channelIds, campaignIds } = options;
    const endDate = moment(analysisDate);
    const startDate = endDate.clone().subtract(lookbackDays, 'days');

    try {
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

      const query = `
        SELECT 
          dk.channel_id,
          mc.name as channel_name,
          mc.type as channel_type,
          dk.campaign_id,
          c.name as campaign_name,
          c.budget as campaign_budget,
          AVG(dk.roi) as avg_roi,
          AVG(dk.customer_acquisition_cost) as avg_cac,
          AVG(dk.registration_rate) as avg_registration_rate,
          AVG(dk.payment_conversion_rate) as avg_payment_rate,
          SUM(dk.total_ad_spend) as total_spend,
          SUM(dk.total_registrations) as total_registrations,
          SUM(dk.total_paid_conversions) as total_conversions,
          SUM(dk.total_revenue) as total_revenue,
          COUNT(DISTINCT dk.analysis_date) as data_points,
          STDDEV(dk.roi) as roi_volatility,
          STDDEV(dk.customer_acquisition_cost) as cac_volatility,
          -- Trend analysis
          CORR(EXTRACT(EPOCH FROM dk.analysis_date), dk.roi) as roi_trend,
          CORR(EXTRACT(EPOCH FROM dk.analysis_date), dk.customer_acquisition_cost) as cac_trend,
          CORR(EXTRACT(EPOCH FROM dk.analysis_date), dk.payment_conversion_rate) as conversion_trend
        FROM daily_kpis dk
        JOIN marketing_channels mc ON dk.channel_id = mc.id
        LEFT JOIN campaigns c ON dk.campaign_id = c.id
        WHERE ${whereClause}
        GROUP BY 
          dk.channel_id, mc.name, mc.type, 
          dk.campaign_id, c.name, c.budget
        HAVING COUNT(DISTINCT dk.analysis_date) >= 5
        ORDER BY AVG(dk.roi) DESC
      `;

      const result = await db.query(query, params);
      return result.rows.map(row => ({
        channelId: parseInt(row.channel_id),
        channelName: row.channel_name,
        channelType: row.channel_type,
        campaignId: row.campaign_id ? parseInt(row.campaign_id) : null,
        campaignName: row.campaign_name,
        campaignBudget: parseFloat(row.campaign_budget) || 0,
        avgROI: parseFloat(row.avg_roi) || 0,
        avgCAC: parseFloat(row.avg_cac) || 0,
        avgRegistrationRate: parseFloat(row.avg_registration_rate) || 0,
        avgPaymentRate: parseFloat(row.avg_payment_rate) || 0,
        totalSpend: parseFloat(row.total_spend) || 0,
        totalRegistrations: parseInt(row.total_registrations) || 0,
        totalConversions: parseInt(row.total_conversions) || 0,
        totalRevenue: parseFloat(row.total_revenue) || 0,
        dataPoints: parseInt(row.data_points) || 0,
        roiVolatility: parseFloat(row.roi_volatility) || 0,
        cacVolatility: parseFloat(row.cac_volatility) || 0,
        roiTrend: parseFloat(row.roi_trend) || 0,
        cacTrend: parseFloat(row.cac_trend) || 0,
        conversionTrend: parseFloat(row.conversion_trend) || 0
      }));

    } catch (error) {
      logger.error('Error getting performance data:', error);
      throw error;
    }
  }

  // Generate budget reallocation recommendations
  async generateBudgetRecommendations(performanceData) {
    const recommendations = [];

    if (performanceData.length < 2) return recommendations;

    // Sort by ROI for comparison
    const sortedByROI = [...performanceData].sort((a, b) => b.avgROI - a.avgROI);
    const topPerformer = sortedByROI[0];
    const worstPerformer = sortedByROI[sortedByROI.length - 1];

    // High-ROI vs Low-ROI reallocation opportunity
    if (topPerformer.avgROI > worstPerformer.avgROI * 1.5 && worstPerformer.totalSpend > 1000) {
      const roiDifference = topPerformer.avgROI - worstPerformer.avgROI;
      const suggestedReallocation = Math.min(worstPerformer.totalSpend * 0.3, 5000);
      const expectedAdditionalROI = suggestedReallocation * roiDifference;

      recommendations.push({
        recommendation_type: this.recommendationTypes.BUDGET_REALLOCATION,
        priority: this.calculatePriorityLevel(roiDifference, topPerformer.dataPoints, 'medium'),
        confidence: topPerformer.dataPoints >= 14 && worstPerformer.dataPoints >= 14 ? 'high' : 'medium',
        title: `Reallocate budget from ${worstPerformer.channelName} to ${topPerformer.channelName}`,
        description: `${topPerformer.channelName} has ${(topPerformer.avgROI * 100).toFixed(1)}% ROI vs ${(worstPerformer.avgROI * 100).toFixed(1)}% for ${worstPerformer.channelName}. Reallocating budget could improve overall performance.`,
        recommendation_action: `Transfer $${suggestedReallocation.toLocaleString()} (${Math.round((suggestedReallocation / worstPerformer.totalSpend) * 100)}%) from ${worstPerformer.channelName} to ${topPerformer.channelName}`,
        estimated_impact: {
          additionalROI: Math.round(expectedAdditionalROI),
          reallocationAmount: suggestedReallocation,
          expectedROIImprovement: `+${(roiDifference * 100).toFixed(1)}%`,
          timeToSeeResults: '1-2 weeks'
        },
        affected_channels: [topPerformer.channelId, worstPerformer.channelId],
        affected_campaigns: [topPerformer.campaignId, worstPerformer.campaignId].filter(id => id !== null),
        implementation_effort: 'low',
        data_points_used: topPerformer.dataPoints + worstPerformer.dataPoints,
        calculation_confidence: Math.min(topPerformer.dataPoints / 30, 1.0)
      });
    }

    // Channel scaling opportunity
    const highROIChannels = performanceData.filter(channel => 
      channel.avgROI > 2.0 && 
      channel.roiVolatility < 0.5 && 
      channel.totalConversions >= 10
    );

    for (const channel of highROIChannels) {
      const currentBudgetUtilization = channel.totalSpend / (channel.campaignBudget || channel.totalSpend);
      
      if (currentBudgetUtilization < 0.8) { // Under-utilizing budget
        const suggestedIncrease = Math.min(channel.campaignBudget * 0.3, 3000);
        
        recommendations.push({
          recommendation_type: this.recommendationTypes.CAMPAIGN_SCALING,
          priority: 'high',
          confidence: channel.dataPoints >= 20 ? 'high' : 'medium',
          title: `Scale up high-performing ${channel.channelName} campaign`,
          description: `${channel.channelName} shows excellent ROI (${(channel.avgROI * 100).toFixed(1)}%) with low volatility and room for budget expansion.`,
          recommendation_action: `Increase budget by $${suggestedIncrease.toLocaleString()} (${Math.round((suggestedIncrease / channel.totalSpend) * 100)}% increase) to capitalize on strong performance`,
          estimated_impact: {
            additionalConversions: Math.round(suggestedIncrease / channel.avgCAC),
            additionalRevenue: Math.round(suggestedIncrease * channel.avgROI),
            expectedROI: `${(channel.avgROI * 100).toFixed(1)}%`,
            paybackPeriod: `${Math.round(1 / channel.avgROI)} months`
          },
          affected_channels: [channel.channelId],
          affected_campaigns: channel.campaignId ? [channel.campaignId] : [],
          implementation_effort: 'low',
          data_points_used: channel.dataPoints,
          calculation_confidence: Math.min(channel.dataPoints / 30, 1.0)
        });
      }
    }

    return recommendations;
  }

  // Generate optimization recommendations
  async generateOptimizationRecommendations(performanceData) {
    const recommendations = [];

    for (const data of performanceData) {
      // Conversion rate optimization opportunity
      if (data.avgRegistrationRate > 0.15 && data.avgPaymentRate < 0.08) {
        const conversionGap = 0.12 - data.avgPaymentRate;
        const potentialAdditionalConversions = data.totalRegistrations * conversionGap;
        
        recommendations.push({
          recommendation_type: this.recommendationTypes.LANDING_PAGE_OPTIMIZATION,
          priority: conversionGap > 0.05 ? 'high' : 'medium',
          confidence: data.dataPoints >= 14 ? 'high' : 'medium',
          title: `Optimize ${data.channelName} conversion funnel`,
          description: `High registration rate (${(data.avgRegistrationRate * 100).toFixed(1)}%) but low payment conversion (${(data.avgPaymentRate * 100).toFixed(1)}%). Large optimization opportunity in the funnel.`,
          recommendation_action: `Focus on payment page optimization, trial-to-paid messaging, and pricing psychology. Test simplified checkout process and payment options.`,
          estimated_impact: {
            potentialAdditionalConversions: Math.round(potentialAdditionalConversions),
            potentialAdditionalRevenue: Math.round(potentialAdditionalConversions * 29 * 12),
            currentConversionRate: `${(data.avgPaymentRate * 100).toFixed(1)}%`,
            targetConversionRate: '12%',
            improvementPotential: `+${Math.round(conversionGap * 100)}% points`
          },
          affected_channels: [data.channelId],
          affected_campaigns: data.campaignId ? [data.campaignId] : [],
          implementation_effort: 'medium',
          data_points_used: data.dataPoints,
          calculation_confidence: Math.min(data.dataPoints / 20, 1.0)
        });
      }

      // High CAC optimization
      if (data.avgCAC > 100 && data.avgROI > 1.0) {
        const targetCAC = Math.min(data.avgCAC * 0.8, 80);
        const cacReduction = data.avgCAC - targetCAC;
        const costSavings = cacReduction * data.totalRegistrations;

        recommendations.push({
          recommendation_type: this.recommendationTypes.TARGETING_ADJUSTMENT,
          priority: data.avgCAC > 150 ? 'high' : 'medium',
          confidence: data.cacVolatility < 20 ? 'high' : 'medium',
          title: `Reduce high acquisition costs for ${data.channelName}`,
          description: `Current CAC of $${data.avgCAC.toFixed(2)} is above optimal range. Targeting refinement could improve efficiency.`,
          recommendation_action: `Analyze top-converting audience segments, exclude poor-performing demographics, test lookalike audiences, and implement negative keywords.`,
          estimated_impact: {
            targetCAC: `$${targetCAC.toFixed(2)}`,
            potentialSavings: Math.round(costSavings),
            efficiencyImprovement: `${Math.round(cacReduction / data.avgCAC * 100)}%`,
            additionalConversionsFromSavings: Math.round(costSavings / targetCAC)
          },
          affected_channels: [data.channelId],
          affected_campaigns: data.campaignId ? [data.campaignId] : [],
          implementation_effort: 'medium',
          data_points_used: data.dataPoints,
          calculation_confidence: Math.min(data.dataPoints / 25, 1.0)
        });
      }

      // Declining trend alert
      if (data.roiTrend < -0.3 && data.avgROI > 0.5) {
        recommendations.push({
          recommendation_type: this.recommendationTypes.PERFORMANCE_ALERT,
          priority: 'high',
          confidence: data.dataPoints >= 10 ? 'high' : 'medium',
          title: `Address declining performance in ${data.channelName}`,
          description: `ROI showing declining trend over analysis period. Immediate attention needed to prevent further deterioration.`,
          recommendation_action: `Review recent campaign changes, analyze competitor activity, refresh ad creatives, and check for technical issues. Consider A/B testing new approaches.`,
          estimated_impact: {
            type: 'prevent_further_decline',
            currentROI: `${(data.avgROI * 100).toFixed(1)}%`,
            trendDirection: 'declining',
            urgency: 'high',
            potentialLossIfIgnored: `$${Math.round(data.totalSpend * 0.2)}`
          },
          affected_channels: [data.channelId],
          affected_campaigns: data.campaignId ? [data.campaignId] : [],
          implementation_effort: 'high',
          data_points_used: data.dataPoints,
          calculation_confidence: 0.8
        });
      }
    }

    return recommendations;
  }

  // Generate scaling recommendations
  async generateScalingRecommendations(performanceData) {
    const recommendations = [];

    // Identify expansion opportunities
    const excellentPerformers = performanceData.filter(data => 
      data.avgROI > 2.5 && 
      data.roiVolatility < 0.4 && 
      data.totalConversions >= 15 &&
      data.dataPoints >= 14
    );

    for (const performer of excellentPerformers) {
      // Audience expansion recommendation
      recommendations.push({
        recommendation_type: this.recommendationTypes.AUDIENCE_EXPANSION,
        priority: 'medium',
        confidence: 'high',
        title: `Expand audience for high-performing ${performer.channelName}`,
        description: `Consistent high performance (${(performer.avgROI * 100).toFixed(1)}% ROI, low volatility) indicates opportunity for audience expansion.`,
        recommendation_action: `Test broader audience segments, lookalike audiences based on best customers, and interest expansion. Start with 20% budget increase to test scalability.`,
        estimated_impact: {
          scalingPotential: 'high',
          suggestedBudgetIncrease: '20-30%',
          expectedMaintainedROI: `${Math.max(performer.avgROI * 0.9, 2.0) * 100}%`,
          riskLevel: 'low',
          testPeriod: '2-3 weeks'
        },
        affected_channels: [performer.channelId],
        affected_campaigns: performer.campaignId ? [performer.campaignId] : [],
        implementation_effort: 'medium',
        data_points_used: performer.dataPoints,
        calculation_confidence: Math.min(performer.dataPoints / 30, 1.0)
      });
    }

    return recommendations;
  }

  // Generate alert-based recommendations
  async generateAlertBasedRecommendations(performanceData) {
    const recommendations = [];

    // Check for recent alerts and create recommendations
    try {
      const recentAlerts = await db.query(`
        SELECT DISTINCT
          an.channel_id,
          an.campaign_id,
          an.alert_type,
          an.severity,
          an.metric_name,
          an.percentage_change,
          mc.name as channel_name
        FROM alert_notifications an
        JOIN marketing_channels mc ON an.channel_id = mc.id
        WHERE an.created_at >= NOW() - INTERVAL '7 days'
          AND an.status = 'active'
          AND an.severity IN ('critical', 'high')
        ORDER BY an.severity, an.created_at DESC
      `);

      for (const alert of recentAlerts.rows) {
        const channelData = performanceData.find(d => d.channelId === alert.channel_id);
        if (!channelData) continue;

        if (alert.alert_type === 'threshold' && alert.metric_name === 'conversion_rate') {
          recommendations.push({
            recommendation_type: this.recommendationTypes.CREATIVE_OPTIMIZATION,
            priority: alert.severity === 'critical' ? 'critical' : 'high',
            confidence: 'high',
            title: `URGENT: Fix conversion rate drop in ${alert.channel_name}`,
            description: `Conversion rate dropped ${Math.abs(alert.percentage_change).toFixed(1)}% in the past week. Immediate action required.`,
            recommendation_action: `1) Check landing page functionality, 2) Review recent ad creative changes, 3) Verify tracking implementation, 4) Test alternative messaging`,
            estimated_impact: {
              urgency: 'immediate',
              potentialDailyLoss: `$${Math.round(channelData.totalSpend * Math.abs(alert.percentage_change / 100) / 7)}`,
              recommendedAction: 'immediate_review',
              escalation: alert.severity === 'critical' ? 'management' : 'team_lead'
            },
            affected_channels: [alert.channel_id],
            affected_campaigns: alert.campaign_id ? [alert.campaign_id] : [],
            implementation_effort: 'high',
            data_points_used: 7,
            calculation_confidence: 0.9
          });
        }
      }

    } catch (error) {
      logger.error('Error generating alert-based recommendations:', error);
    }

    return recommendations;
  }

  // Calculate priority score for ranking
  calculatePriorityScore(recommendation) {
    const impactScore = this.getImpactScore(recommendation);
    const confidenceScore = this.getConfidenceScore(recommendation);
    const effortScore = this.getEffortScore(recommendation);
    const urgencyScore = this.getUrgencyScore(recommendation);

    return (
      impactScore * this.priorityScoring.impact +
      confidenceScore * this.priorityScoring.confidence +
      effortScore * this.priorityScoring.effort +
      urgencyScore * this.priorityScoring.urgency
    ) * 100;
  }

  getImpactScore(recommendation) {
    const impact = recommendation.estimated_impact;
    
    // Different scoring based on recommendation type
    switch (recommendation.recommendation_type) {
      case this.recommendationTypes.BUDGET_REALLOCATION:
        return Math.min((impact.additionalROI || 0) / 5000, 1.0);
      
      case this.recommendationTypes.CAMPAIGN_SCALING:
        return Math.min((impact.additionalRevenue || 0) / 10000, 1.0);
      
      case this.recommendationTypes.LANDING_PAGE_OPTIMIZATION:
        return Math.min((impact.potentialAdditionalRevenue || 0) / 20000, 1.0);
      
      default:
        return 0.5; // Default moderate impact
    }
  }

  getConfidenceScore(recommendation) {
    const confidenceMap = { low: 0.3, medium: 0.6, high: 0.9 };
    const baseScore = confidenceMap[recommendation.confidence] || 0.5;
    
    // Adjust based on data points
    const dataConfidence = Math.min(recommendation.data_points_used / 20, 1.0);
    
    return baseScore * 0.7 + dataConfidence * 0.3;
  }

  getEffortScore(recommendation) {
    const effortMap = { low: 0.9, medium: 0.6, high: 0.3 };
    return effortMap[recommendation.implementation_effort] || 0.5;
  }

  getUrgencyScore(recommendation) {
    const priorityMap = { low: 0.3, medium: 0.6, high: 0.8, critical: 1.0 };
    return priorityMap[recommendation.priority] || 0.5;
  }

  calculatePriorityLevel(value, dataPoints, defaultLevel) {
    if (dataPoints < 7) return 'low';
    
    if (value > 100) return 'critical';
    if (value > 50) return 'high';
    if (value > 20) return 'medium';
    return 'low';
  }

  // Save recommendation to database
  async saveRecommendation(recommendation) {
    try {
      // Check for similar existing recommendation
      const existingQuery = `
        SELECT id FROM optimization_recommendations 
        WHERE recommendation_type = $1 
          AND affected_channels @> $2::jsonb
          AND status = 'pending'
          AND created_at >= NOW() - INTERVAL '7 days'
        LIMIT 1
      `;

      const existing = await db.query(existingQuery, [
        recommendation.recommendation_type,
        JSON.stringify(recommendation.affected_channels)
      ]);

      if (existing.rows.length > 0) {
        logger.info(`Similar recommendation exists, skipping: ${recommendation.title}`);
        return existing.rows[0];
      }

      const insertQuery = `
        INSERT INTO optimization_recommendations (
          recommendation_type, priority, confidence, title, description,
          recommendation_action, estimated_impact, affected_channels,
          affected_campaigns, implementation_effort, data_points_used,
          calculation_confidence
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
      `;

      const values = [
        recommendation.recommendation_type,
        recommendation.priority,
        recommendation.confidence,
        recommendation.title,
        recommendation.description,
        recommendation.recommendation_action,
        JSON.stringify(recommendation.estimated_impact),
        JSON.stringify(recommendation.affected_channels),
        JSON.stringify(recommendation.affected_campaigns),
        recommendation.implementation_effort,
        recommendation.data_points_used,
        recommendation.calculation_confidence
      ];

      const result = await db.query(insertQuery, values);
      return result.rows[0];

    } catch (error) {
      logger.error('Error saving recommendation:', error);
      throw error;
    }
  }

  // Get active recommendations
  async getActiveRecommendations(options = {}) {
    const { 
      priority = null,
      recommendationType = null,
      channelId = null,
      limit = 20,
      offset = 0 
    } = options;

    try {
      let whereClause = `status = 'pending'`;
      const params = [];
      let paramIndex = 1;

      if (priority) {
        whereClause += ` AND priority = $${paramIndex}`;
        params.push(priority);
        paramIndex++;
      }

      if (recommendationType) {
        whereClause += ` AND recommendation_type = $${paramIndex}`;
        params.push(recommendationType);
        paramIndex++;
      }

      if (channelId) {
        whereClause += ` AND affected_channels @> $${paramIndex}::jsonb`;
        params.push(JSON.stringify([channelId]));
        paramIndex++;
      }

      const query = `
        SELECT *
        FROM optimization_recommendations
        WHERE ${whereClause}
        ORDER BY 
          CASE priority 
            WHEN 'critical' THEN 1 
            WHEN 'high' THEN 2 
            WHEN 'medium' THEN 3 
            ELSE 4 
          END,
          created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      params.push(limit, offset);
      const result = await db.query(query, params);

      return result.rows.map(row => ({
        id: row.id,
        type: row.recommendation_type,
        priority: row.priority,
        confidence: row.confidence,
        title: row.title,
        description: row.description,
        action: row.recommendation_action,
        estimatedImpact: row.estimated_impact,
        affectedChannels: row.affected_channels,
        affectedCampaigns: row.affected_campaigns,
        implementationEffort: row.implementation_effort,
        dataPoints: row.data_points_used,
        calculationConfidence: parseFloat(row.calculation_confidence),
        status: row.status,
        createdAt: row.created_at
      }));

    } catch (error) {
      logger.error('Error getting active recommendations:', error);
      throw error;
    }
  }

  // Update recommendation status
  async updateRecommendationStatus(recommendationId, status) {
    try {
      const query = `
        UPDATE optimization_recommendations
        SET status = $2, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
      `;

      const result = await db.query(query, [recommendationId, status]);
      return result.rows[0];

    } catch (error) {
      logger.error('Error updating recommendation status:', error);
      throw error;
    }
  }

  // Get recommendation summary
  async getRecommendationSummary() {
    try {
      const query = `
        SELECT 
          recommendation_type,
          priority,
          COUNT(*) as count,
          AVG(calculation_confidence) as avg_confidence
        FROM optimization_recommendations
        WHERE status = 'pending'
          AND created_at >= NOW() - INTERVAL '30 days'
        GROUP BY recommendation_type, priority
        ORDER BY priority, count DESC
      `;

      const result = await db.query(query);
      
      const summary = {
        totalActive: 0,
        byPriority: { critical: 0, high: 0, medium: 0, low: 0 },
        byType: {},
        averageConfidence: 0,
        generatedAt: new Date().toISOString()
      };

      let totalConfidence = 0;
      let totalCount = 0;

      result.rows.forEach(row => {
        const count = parseInt(row.count);
        summary.totalActive += count;
        summary.byPriority[row.priority] += count;
        
        if (!summary.byType[row.recommendation_type]) {
          summary.byType[row.recommendation_type] = 0;
        }
        summary.byType[row.recommendation_type] += count;

        totalConfidence += parseFloat(row.avg_confidence) * count;
        totalCount += count;
      });

      summary.averageConfidence = totalCount > 0 ? totalConfidence / totalCount : 0;

      return summary;

    } catch (error) {
      logger.error('Error getting recommendation summary:', error);
      throw error;
    }
  }
}

module.exports = RecommendationEngine;