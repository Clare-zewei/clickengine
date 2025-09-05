const logger = require('../../utils/logger');
const db = require('../../config/database');
const ConversionPath = require('../../models/ga4/ConversionPath');
const moment = require('moment');

class FunnelCalculationService {
  constructor() {
    this.defaultFunnelSteps = [
      { step: 1, name: 'Ad Click', eventNames: ['ad_click'], required: true },
      { step: 2, name: 'Landing Page View', eventNames: ['page_view'], required: true },
      { step: 3, name: 'User Registration', eventNames: ['user_registration'], required: true },
      { step: 4, name: 'First Login', eventNames: ['first_login'], required: true },
      { step: 5, name: 'Trial Activation', eventNames: ['trial_start'], required: true },
      { step: 6, name: 'Pricing View', eventNames: ['pricing_page_view'], required: false },
      { step: 7, name: 'Payment Conversion', eventNames: ['payment_completed'], required: true }
    ];
  }

  // Calculate conversion funnel for given parameters
  async calculateFunnel(options = {}) {
    const {
      funnelConfigId = 1,
      channelId = null,
      campaignId = null,
      startDate = moment().subtract(30, 'days').format('YYYY-MM-DD'),
      endDate = moment().format('YYYY-MM-DD'),
      includeAnomalies = true
    } = options;

    try {
      logger.info(`Calculating funnel for config ${funnelConfigId} from ${startDate} to ${endDate}`);

      // Get funnel configuration
      const funnelConfig = await this.getFunnelConfig(funnelConfigId);
      if (!funnelConfig) {
        throw new Error('Funnel configuration not found');
      }

      // Get user progression data
      const userProgressions = await this.getUserProgressions(funnelConfigId, channelId, campaignId, startDate, endDate);
      
      // Calculate step-by-step funnel data
      const funnelSteps = await this.calculateFunnelSteps(funnelConfig.steps, userProgressions);
      
      // Calculate conversion rates and identify drop-off points
      const funnelAnalysis = this.analyzeFunnelData(funnelSteps);
      
      // Detect anomalies if requested
      let anomalies = [];
      if (includeAnomalies) {
        anomalies = await this.detectFunnelAnomalies(funnelConfigId, funnelAnalysis, startDate, endDate);
      }

      // Calculate insights and recommendations
      const insights = this.generateInsights(funnelAnalysis, anomalies);

      const result = {
        funnelName: funnelConfig.funnel_name,
        funnelConfigId: funnelConfigId,
        dateRange: { startDate, endDate },
        channelId,
        campaignId,
        funnelSteps: funnelAnalysis.steps,
        totalUsers: funnelAnalysis.totalUsers,
        convertedUsers: funnelAnalysis.convertedUsers,
        overallConversionRate: funnelAnalysis.overallConversionRate,
        averageTimeToConversion: funnelAnalysis.averageTimeToConversion,
        medianTimeToConversion: funnelAnalysis.medianTimeToConversion,
        dropOffPoints: funnelAnalysis.dropOffPoints,
        anomalies: anomalies,
        insights: insights,
        dataQuality: this.assessDataQuality(userProgressions),
        calculatedAt: moment().toISOString()
      };

      // Cache the result for performance
      await this.cacheFunnelAnalysis(result);

      return result;

    } catch (error) {
      logger.error('Error calculating funnel:', error);
      throw error;
    }
  }

  // Get funnel configuration from database
  async getFunnelConfig(funnelConfigId) {
    const query = `
      SELECT id, funnel_name, description, steps, is_active
      FROM funnel_configs 
      WHERE id = $1 AND is_active = true
    `;
    const result = await db.query(query, [funnelConfigId]);
    return result.rows[0];
  }

  // Get user progressions for the specified criteria
  async getUserProgressions(funnelConfigId, channelId, campaignId, startDate, endDate) {
    let query = `
      SELECT 
        user_id,
        channel_id,
        campaign_id,
        progression_data,
        current_step,
        max_step_reached,
        is_converted,
        conversion_timestamp,
        first_step_timestamp,
        time_to_conversion,
        drop_off_step
      FROM user_funnel_progression
      WHERE funnel_config_id = $1
      AND first_step_timestamp >= $2
      AND first_step_timestamp <= $3
    `;
    
    const params = [funnelConfigId, startDate, endDate];
    
    if (channelId) {
      query += ` AND channel_id = $${params.length + 1}`;
      params.push(channelId);
    }
    
    if (campaignId) {
      query += ` AND campaign_id = $${params.length + 1}`;
      params.push(campaignId);
    }
    
    query += ` ORDER BY first_step_timestamp`;
    
    const result = await db.query(query, params);
    return result.rows;
  }

  // Calculate funnel steps with user counts and conversion rates
  async calculateFunnelSteps(funnelStepsConfig, userProgressions) {
    const steps = [];
    const totalUsers = userProgressions.length;
    
    if (totalUsers === 0) {
      return { steps: [], totalUsers: 0 };
    }

    for (let i = 0; i < funnelStepsConfig.length; i++) {
      const stepConfig = funnelStepsConfig[i];
      
      // Count users who reached this step
      const usersAtStep = userProgressions.filter(user => 
        user.max_step_reached >= stepConfig.step
      ).length;
      
      // Calculate conversion rate from previous step
      const previousStepUsers = i === 0 ? totalUsers : steps[i - 1].users;
      const conversionFromPrevious = previousStepUsers > 0 ? (usersAtStep / previousStepUsers) * 100 : 0;
      
      // Calculate drop-off rate
      const dropOffRate = previousStepUsers > 0 ? ((previousStepUsers - usersAtStep) / previousStepUsers) * 100 : 0;
      
      // Calculate overall conversion rate from start
      const overallConversionRate = totalUsers > 0 ? (usersAtStep / totalUsers) * 100 : 0;
      
      steps.push({
        step: stepConfig.step,
        name: stepConfig.name,
        eventNames: stepConfig.eventNames,
        users: usersAtStep,
        conversionFromPrevious: parseFloat(conversionFromPrevious.toFixed(2)),
        dropOffRate: parseFloat(dropOffRate.toFixed(2)),
        overallConversionRate: parseFloat(overallConversionRate.toFixed(2)),
        required: stepConfig.required || true
      });
    }
    
    return { steps, totalUsers };
  }

  // Analyze funnel data and identify key metrics
  analyzeFunnelData(funnelStepsData) {
    const { steps, totalUsers } = funnelStepsData;
    
    if (steps.length === 0) {
      return {
        steps: [],
        totalUsers: 0,
        convertedUsers: 0,
        overallConversionRate: 0,
        dropOffPoints: [],
        averageTimeToConversion: null,
        medianTimeToConversion: null
      };
    }

    // Find converted users (users who completed the final step)
    const finalStep = steps[steps.length - 1];
    const convertedUsers = finalStep.users;
    const overallConversionRate = totalUsers > 0 ? (convertedUsers / totalUsers) * 100 : 0;

    // Identify major drop-off points (>40% drop-off rate)
    const dropOffPoints = steps
      .filter((step, index) => index > 0 && step.dropOffRate > 40)
      .map((step, index) => {
        const stepIndex = steps.findIndex(s => s.step === step.step);
        return {
          step: step.step,
          name: step.name,
          dropOffRate: step.dropOffRate,
          usersLost: stepIndex > 0 ? steps[stepIndex - 1].users - step.users : 0,
          severity: this.classifyDropOffSeverity(step.dropOffRate)
        };
      })
      .sort((a, b) => b.dropOffRate - a.dropOffRate);

    return {
      steps,
      totalUsers,
      convertedUsers,
      overallConversionRate: parseFloat(overallConversionRate.toFixed(2)),
      dropOffPoints,
      averageTimeToConversion: null, // Will be calculated from user progressions
      medianTimeToConversion: null   // Will be calculated from user progressions
    };
  }

  // Classify drop-off severity
  classifyDropOffSeverity(dropOffRate) {
    if (dropOffRate >= 80) return 'critical';
    if (dropOffRate >= 60) return 'high';
    if (dropOffRate >= 40) return 'medium';
    return 'low';
  }

  // Detect funnel anomalies
  async detectFunnelAnomalies(funnelConfigId, currentAnalysis, startDate, endDate) {
    try {
      // Get historical data for comparison
      const historicalData = await this.getHistoricalFunnelData(funnelConfigId, startDate, endDate);
      
      const anomalies = [];
      
      // Compare current conversion rates with historical averages
      for (const step of currentAnalysis.steps) {
        const historical = historicalData.find(h => h.step === step.step);
        if (historical) {
          const deviation = Math.abs(step.overallConversionRate - historical.avgConversionRate);
          const threshold = historical.avgConversionRate * 0.3; // 30% threshold
          
          if (deviation > threshold) {
            anomalies.push({
              type: 'conversion_rate_anomaly',
              step: step.step,
              stepName: step.name,
              currentValue: step.overallConversionRate,
              expectedValue: historical.avgConversionRate,
              deviation: deviation,
              severity: deviation > historical.avgConversionRate * 0.5 ? 'high' : 'medium',
              description: `Step ${step.step} conversion rate is ${deviation.toFixed(1)}% ${step.overallConversionRate > historical.avgConversionRate ? 'higher' : 'lower'} than expected`
            });
          }
        }
      }
      
      // Detect unusual drop-off patterns
      const highDropOffs = currentAnalysis.dropOffPoints.filter(dp => dp.severity === 'critical' || dp.severity === 'high');
      for (const dropOff of highDropOffs) {
        anomalies.push({
          type: 'high_drop_off',
          step: dropOff.step,
          stepName: dropOff.name,
          currentValue: dropOff.dropOffRate,
          severity: dropOff.severity,
          description: `Unusually high drop-off rate (${dropOff.dropOffRate}%) at ${dropOff.name}`
        });
      }
      
      return anomalies;
    } catch (error) {
      logger.warn('Error detecting funnel anomalies:', error);
      return [];
    }
  }

  // Get historical funnel data for comparison
  async getHistoricalFunnelData(funnelConfigId, currentStartDate, currentEndDate) {
    // Get data from 30 days before the current period for comparison
    const historicalStartDate = moment(currentStartDate).subtract(30, 'days').format('YYYY-MM-DD');
    const historicalEndDate = moment(currentStartDate).subtract(1, 'day').format('YYYY-MM-DD');
    
    const query = `
      SELECT 
        (funnel_data->'steps'->step_index->>'step')::int as step,
        AVG((funnel_data->'steps'->step_index->>'overallConversionRate')::decimal) as avgConversionRate
      FROM funnel_analytics fa,
           generate_series(0, jsonb_array_length(fa.funnel_data->'steps') - 1) as step_index
      WHERE fa.funnel_config_id = $1
      AND fa.analysis_date BETWEEN $2 AND $3
      GROUP BY step
    `;
    
    const result = await db.query(query, [funnelConfigId, historicalStartDate, historicalEndDate]);
    return result.rows;
  }

  // Generate insights and recommendations
  generateInsights(funnelAnalysis, anomalies) {
    const insights = [];
    
    // Overall performance insight
    if (funnelAnalysis.overallConversionRate > 0) {
      insights.push({
        type: 'performance_summary',
        title: 'Overall Conversion Performance',
        description: `Your funnel converted ${funnelAnalysis.convertedUsers} out of ${funnelAnalysis.totalUsers} users (${funnelAnalysis.overallConversionRate}% conversion rate).`,
        impact: this.assessConversionRateImpact(funnelAnalysis.overallConversionRate)
      });
    }
    
    // Drop-off insights
    if (funnelAnalysis.dropOffPoints.length > 0) {
      const majorDropOff = funnelAnalysis.dropOffPoints[0]; // Highest drop-off
      
      const potentialGain = this.calculateOptimizationPotential(majorDropOff, funnelAnalysis.totalUsers);
      
      insights.push({
        type: 'optimization_opportunity',
        title: `Major Drop-off at ${majorDropOff.name}`,
        description: `${majorDropOff.dropOffRate}% of users drop off at ${majorDropOff.name}. This is your biggest optimization opportunity.`,
        recommendation: this.getDropOffRecommendation(majorDropOff),
        potentialImpact: potentialGain,
        priority: majorDropOff.severity
      });
    }
    
    // Anomaly insights
    for (const anomaly of anomalies) {
      if (anomaly.severity === 'high' || anomaly.severity === 'critical') {
        insights.push({
          type: 'anomaly_alert',
          title: `${anomaly.type.replace('_', ' ').toUpperCase()}`,
          description: anomaly.description,
          severity: anomaly.severity,
          actionRequired: true
        });
      }
    }
    
    return insights;
  }

  // Assess conversion rate impact
  assessConversionRateImpact(conversionRate) {
    if (conversionRate >= 5) return 'excellent';
    if (conversionRate >= 3) return 'good';
    if (conversionRate >= 1.5) return 'average';
    return 'needs_improvement';
  }

  // Calculate optimization potential
  calculateOptimizationPotential(dropOffPoint, totalUsers) {
    // Assume optimizing to industry average could reduce drop-off by 50%
    const improvementPotential = dropOffPoint.dropOffRate * 0.5;
    const additionalConversions = Math.floor((totalUsers * improvementPotential) / 100);
    
    // Estimate revenue impact (assuming $350 average revenue per conversion)
    const revenueImpact = additionalConversions * 350;
    
    return {
      additionalConversions,
      revenueImpact,
      description: `If optimized to reduce drop-off by 50%, expect ${additionalConversions} additional conversions worth $${revenueImpact.toLocaleString()}`
    };
  }

  // Get recommendation for drop-off point
  getDropOffRecommendation(dropOff) {
    const recommendations = {
      'Landing Page View': 'Optimize page load speed, improve headline clarity, and ensure mobile responsiveness',
      'User Registration': 'Simplify the registration form, reduce required fields, add social login options',
      'First Login': 'Improve onboarding emails, add login reminders, optimize email deliverability',
      'Trial Activation': 'Enhance product tour, provide clearer value proposition, improve first-run experience',
      'Pricing View': 'Test different pricing strategies, improve value communication, add customer testimonials',
      'Payment Conversion': 'Optimize checkout flow, add payment options, improve trust signals'
    };
    
    return recommendations[dropOff.name] || 'Analyze user behavior at this step and A/B test improvements';
  }

  // Assess data quality
  assessDataQuality(userProgressions) {
    if (userProgressions.length === 0) return 'no_data';
    if (userProgressions.length < 100) return 'low';
    if (userProgressions.length < 1000) return 'medium';
    return 'high';
  }

  // Cache funnel analysis results
  async cacheFunnelAnalysis(analysisResult) {
    try {
      const query = `
        INSERT INTO funnel_analytics (
          funnel_config_id, channel_id, campaign_id, analysis_date, 
          analysis_period, funnel_data, total_users, converted_users, 
          overall_conversion_rate, data_quality_score
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (funnel_config_id, channel_id, campaign_id, analysis_date, analysis_period)
        DO UPDATE SET 
          funnel_data = EXCLUDED.funnel_data,
          total_users = EXCLUDED.total_users,
          converted_users = EXCLUDED.converted_users,
          overall_conversion_rate = EXCLUDED.overall_conversion_rate,
          calculation_timestamp = CURRENT_TIMESTAMP
      `;
      
      const qualityScore = this.getDataQualityScore(analysisResult.dataQuality);
      
      await db.query(query, [
        analysisResult.funnelConfigId,
        analysisResult.channelId,
        analysisResult.campaignId,
        moment(analysisResult.dateRange.endDate).format('YYYY-MM-DD'),
        'daily',
        JSON.stringify(analysisResult),
        analysisResult.totalUsers,
        analysisResult.convertedUsers,
        analysisResult.overallConversionRate,
        qualityScore
      ]);
      
    } catch (error) {
      logger.warn('Error caching funnel analysis:', error);
    }
  }

  // Convert data quality assessment to numeric score
  getDataQualityScore(qualityAssessment) {
    const scores = {
      'high': 1.0,
      'medium': 0.7,
      'low': 0.4,
      'no_data': 0.0
    };
    return scores[qualityAssessment] || 0.5;
  }

  // Compare funnels across different dimensions
  async compareFunnels(options = {}) {
    const {
      funnelConfigId = 1,
      compareBy = 'channel', // 'channel', 'campaign', 'time'
      startDate = moment().subtract(30, 'days').format('YYYY-MM-DD'),
      endDate = moment().format('YYYY-MM-DD')
    } = options;

    try {
      let comparisons = [];
      
      if (compareBy === 'channel') {
        comparisons = await this.compareByChannel(funnelConfigId, startDate, endDate);
      } else if (compareBy === 'campaign') {
        comparisons = await this.compareByCampaign(funnelConfigId, startDate, endDate);
      } else if (compareBy === 'time') {
        comparisons = await this.compareByTimePeriod(funnelConfigId, startDate, endDate);
      }
      
      return {
        compareBy,
        dateRange: { startDate, endDate },
        comparisons: comparisons.sort((a, b) => b.overallConversionRate - a.overallConversionRate)
      };
      
    } catch (error) {
      logger.error('Error comparing funnels:', error);
      throw error;
    }
  }

  // Compare funnel performance by channel
  async compareByChannel(funnelConfigId, startDate, endDate) {
    const query = `
      SELECT 
        mc.id as channel_id,
        mc.name as channel_name,
        COUNT(DISTINCT ufp.user_id) as total_users,
        COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END) as converted_users,
        ROUND(
          COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END)::DECIMAL / 
          NULLIF(COUNT(DISTINCT ufp.user_id), 0) * 100, 2
        ) as overall_conversion_rate,
        AVG(EXTRACT(EPOCH FROM ufp.time_to_conversion)/3600)::DECIMAL(8,2) as avg_hours_to_conversion
      FROM marketing_channels mc
      LEFT JOIN user_funnel_progression ufp ON mc.id = ufp.channel_id 
        AND ufp.funnel_config_id = $1
        AND ufp.first_step_timestamp BETWEEN $2 AND $3
      WHERE mc.is_active = true
      GROUP BY mc.id, mc.name
      HAVING COUNT(DISTINCT ufp.user_id) > 0
      ORDER BY overall_conversion_rate DESC
    `;
    
    const result = await db.query(query, [funnelConfigId, startDate, endDate]);
    return result.rows.map(row => ({
      ...row,
      overall_conversion_rate: parseFloat(row.overall_conversion_rate) || 0,
      avg_hours_to_conversion: parseFloat(row.avg_hours_to_conversion) || null
    }));
  }

  // Compare funnel performance by campaign
  async compareByCampaign(funnelConfigId, startDate, endDate) {
    const query = `
      SELECT 
        c.id as campaign_id,
        c.campaign_name,
        mc.name as channel_name,
        COUNT(DISTINCT ufp.user_id) as total_users,
        COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END) as converted_users,
        ROUND(
          COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END)::DECIMAL / 
          NULLIF(COUNT(DISTINCT ufp.user_id), 0) * 100, 2
        ) as overall_conversion_rate
      FROM campaigns c
      JOIN marketing_channels mc ON c.channel_id = mc.id
      LEFT JOIN user_funnel_progression ufp ON c.id = ufp.campaign_id 
        AND ufp.funnel_config_id = $1
        AND ufp.first_step_timestamp BETWEEN $2 AND $3
      GROUP BY c.id, c.campaign_name, mc.name
      HAVING COUNT(DISTINCT ufp.user_id) > 0
      ORDER BY overall_conversion_rate DESC
      LIMIT 20
    `;
    
    const result = await db.query(query, [funnelConfigId, startDate, endDate]);
    return result.rows.map(row => ({
      ...row,
      overall_conversion_rate: parseFloat(row.overall_conversion_rate) || 0
    }));
  }

  // Compare funnel performance by time period
  async compareByTimePeriod(funnelConfigId, startDate, endDate) {
    const query = `
      SELECT 
        DATE_TRUNC('week', ufp.first_step_timestamp) as period_start,
        COUNT(DISTINCT ufp.user_id) as total_users,
        COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END) as converted_users,
        ROUND(
          COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END)::DECIMAL / 
          NULLIF(COUNT(DISTINCT ufp.user_id), 0) * 100, 2
        ) as overall_conversion_rate
      FROM user_funnel_progression ufp
      WHERE ufp.funnel_config_id = $1
      AND ufp.first_step_timestamp BETWEEN $2 AND $3
      GROUP BY DATE_TRUNC('week', ufp.first_step_timestamp)
      ORDER BY period_start
    `;
    
    const result = await db.query(query, [funnelConfigId, startDate, endDate]);
    return result.rows.map(row => ({
      ...row,
      period_start: moment(row.period_start).format('YYYY-MM-DD'),
      overall_conversion_rate: parseFloat(row.overall_conversion_rate) || 0
    }));
  }
}

module.exports = FunnelCalculationService;