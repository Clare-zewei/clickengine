const logger = require('../../utils/logger');
const db = require('../../config/database');
const moment = require('moment');

class KpiCalculationService {
  constructor() {
    this.defaultRevenuePerConversion = 29; // Default monthly subscription price
    this.conversionValueMultiplier = 12; // Annual value multiplier
  }

  // Calculate daily KPIs for a specific date
  async calculateDailyKPIs(analysisDate, options = {}) {
    const { channelId, campaignId, forceRecalculate = false } = options;
    
    logger.info(`Calculating daily KPIs for ${analysisDate}`, {
      channelId, campaignId, forceRecalculate
    });

    try {
      const dateObj = moment(analysisDate);
      const startOfDay = dateObj.clone().startOf('day').toISOString();
      const endOfDay = dateObj.clone().endOf('day').toISOString();

      // Check if KPIs already exist for this date
      if (!forceRecalculate) {
        const existingKPIs = await this.getDailyKPIs(analysisDate, { channelId, campaignId });
        if (existingKPIs.length > 0) {
          logger.info(`Daily KPIs already exist for ${analysisDate}, skipping calculation`);
          return existingKPIs;
        }
      }

      // Get campaign data for the date
      const campaigns = await this.getCampaignData(startOfDay, endOfDay, { channelId, campaignId });
      const results = [];

      for (const campaign of campaigns) {
        const kpis = await this.calculateCampaignKPIs(campaign, startOfDay, endOfDay);
        
        // Insert or update daily KPI record
        await this.upsertDailyKPI({
          analysis_date: analysisDate,
          channel_id: campaign.channel_id,
          campaign_id: campaign.id,
          ...kpis
        });

        results.push({
          campaign_id: campaign.id,
          channel_id: campaign.channel_id,
          channel_name: campaign.channel_name,
          campaign_name: campaign.name,
          ...kpis
        });
      }

      logger.info(`Calculated daily KPIs for ${results.length} campaigns on ${analysisDate}`);
      return results;

    } catch (error) {
      logger.error('Error calculating daily KPIs:', error);
      throw error;
    }
  }

  // Calculate monthly KPIs and growth metrics
  async calculateMonthlyKPIs(year, month, options = {}) {
    const { channelId, campaignId } = options;
    
    logger.info(`Calculating monthly KPIs for ${year}-${month.toString().padStart(2, '0')}`);

    try {
      const startOfMonth = moment({ year, month: month - 1 }).startOf('month');
      const endOfMonth = startOfMonth.clone().endOf('month');
      
      // Get all daily KPIs for the month
      let whereClause = `analysis_date >= $1 AND analysis_date <= $2`;
      const params = [startOfMonth.format('YYYY-MM-DD'), endOfMonth.format('YYYY-MM-DD')];
      let paramIndex = 3;

      if (channelId) {
        whereClause += ` AND channel_id = $${paramIndex}`;
        params.push(channelId);
        paramIndex++;
      }

      if (campaignId) {
        whereClause += ` AND campaign_id = $${paramIndex}`;
        params.push(campaignId);
        paramIndex++;
      }

      const query = `
        SELECT 
          channel_id,
          campaign_id,
          SUM(total_ad_spend) as total_ad_spend,
          SUM(total_registrations) as total_registrations,
          SUM(total_paid_conversions) as total_paid_conversions,
          SUM(total_revenue) as total_revenue,
          AVG(customer_acquisition_cost) as avg_cac,
          AVG(registration_rate) as avg_registration_rate,
          AVG(payment_conversion_rate) as avg_payment_conversion_rate,
          AVG(roi) as avg_roi,
          COUNT(DISTINCT analysis_date) as active_days
        FROM daily_kpis
        WHERE ${whereClause}
        GROUP BY channel_id, campaign_id
      `;

      const result = await db.query(query, params);
      const monthlyResults = [];

      for (const row of result.rows) {
        // Calculate month-over-month growth
        const momGrowth = await this.calculateMonthOverMonthGrowth(
          year, month, row.channel_id, row.campaign_id
        );

        const monthlyKPI = {
          year,
          month,
          channel_id: row.channel_id,
          campaign_id: row.campaign_id,
          total_ad_spend: parseFloat(row.total_ad_spend) || 0,
          total_registrations: parseInt(row.total_registrations) || 0,
          total_paid_conversions: parseInt(row.total_paid_conversions) || 0,
          total_revenue: parseFloat(row.total_revenue) || 0,
          customer_acquisition_cost: parseFloat(row.avg_cac) || 0,
          registration_rate: parseFloat(row.avg_registration_rate) || 0,
          payment_conversion_rate: parseFloat(row.avg_payment_conversion_rate) || 0,
          roi: parseFloat(row.avg_roi) || 0,
          month_over_month_growth: momGrowth,
          quality_score: this.calculateQualityScore(row)
        };

        await this.upsertMonthlyKPI(monthlyKPI);
        monthlyResults.push(monthlyKPI);
      }

      return monthlyResults;

    } catch (error) {
      logger.error('Error calculating monthly KPIs:', error);
      throw error;
    }
  }

  // Calculate KPIs for a specific campaign on a specific day
  async calculateCampaignKPIs(campaign, startOfDay, endOfDay) {
    try {
      // Get user events for this campaign and date range
      const eventsQuery = `
        SELECT 
          event_type,
          COUNT(DISTINCT user_id) as unique_users,
          COUNT(*) as total_events
        FROM user_events 
        WHERE source_campaign_id = $1 
          AND timestamp >= $2 
          AND timestamp <= $3
        GROUP BY event_type
      `;
      
      const eventsResult = await db.query(eventsQuery, [campaign.id, startOfDay, endOfDay]);
      const eventCounts = {};
      
      eventsResult.rows.forEach(row => {
        eventCounts[row.event_type] = {
          unique_users: parseInt(row.unique_users),
          total_events: parseInt(row.total_events)
        };
      });

      // Calculate key metrics
      const adClicks = eventCounts.ad_click?.unique_users || 0;
      const registrations = eventCounts.user_registration?.unique_users || 0;
      const paidConversions = eventCounts.payment_completed?.unique_users || 0;

      const adSpend = parseFloat(campaign.daily_budget) || 0;
      const revenue = paidConversions * this.defaultRevenuePerConversion * this.conversionValueMultiplier;
      
      const cac = registrations > 0 ? adSpend / registrations : 0;
      const registrationRate = adClicks > 0 ? registrations / adClicks : 0;
      const paymentConversionRate = registrations > 0 ? paidConversions / registrations : 0;
      const roi = adSpend > 0 ? (revenue - adSpend) / adSpend : 0;

      return {
        total_ad_spend: adSpend,
        total_registrations: registrations,
        total_paid_conversions: paidConversions,
        total_revenue: revenue,
        customer_acquisition_cost: cac,
        registration_rate: registrationRate,
        payment_conversion_rate: paymentConversionRate,
        roi: roi,
        quality_score: this.calculateDataQualityScore({
          adClicks, registrations, paidConversions, adSpend
        })
      };

    } catch (error) {
      logger.error('Error calculating campaign KPIs:', error);
      throw error;
    }
  }

  // Calculate month-over-month growth metrics
  async calculateMonthOverMonthGrowth(year, month, channelId, campaignId) {
    try {
      const currentMonth = moment({ year, month: month - 1 });
      const previousMonth = currentMonth.clone().subtract(1, 'month');

      const query = `
        SELECT 
          year, month,
          total_registrations,
          total_ad_spend,
          roi
        FROM monthly_kpis
        WHERE channel_id = $1 
          AND campaign_id = $2
          AND ((year = $3 AND month = $4) OR (year = $5 AND month = $6))
        ORDER BY year, month
      `;

      const result = await db.query(query, [
        channelId, campaignId,
        year, month,
        previousMonth.year(), previousMonth.month() + 1
      ]);

      if (result.rows.length < 2) {
        return {
          registrations: 0,
          adSpend: 0,
          efficiency: 0,
          hasComparison: false
        };
      }

      const [prevMonth, currMonth] = result.rows;
      
      return {
        registrations: this.calculatePercentageGrowth(
          prevMonth.total_registrations, currMonth.total_registrations
        ),
        adSpend: this.calculatePercentageGrowth(
          prevMonth.total_ad_spend, currMonth.total_ad_spend
        ),
        efficiency: this.calculatePercentageGrowth(
          prevMonth.roi, currMonth.roi
        ),
        hasComparison: true
      };

    } catch (error) {
      logger.error('Error calculating month-over-month growth:', error);
      return { registrations: 0, adSpend: 0, efficiency: 0, hasComparison: false };
    }
  }

  // Get dashboard data for specified period
  async getDashboardData(startDate, endDate, options = {}) {
    const { channelId, campaignId } = options;
    
    try {
      let whereClause = `analysis_date >= $1 AND analysis_date <= $2`;
      const params = [startDate, endDate];
      let paramIndex = 3;

      if (channelId) {
        whereClause += ` AND channel_id = $${paramIndex}`;
        params.push(channelId);
        paramIndex++;
      }

      if (campaignId) {
        whereClause += ` AND campaign_id = $${paramIndex}`;
        params.push(campaignId);
        paramIndex++;
      }

      // Get aggregated KPIs
      const kpiQuery = `
        SELECT 
          SUM(total_ad_spend) as total_investment,
          SUM(total_registrations) as total_registrations,
          SUM(total_paid_conversions) as total_conversions,
          SUM(total_revenue) as total_revenue,
          AVG(customer_acquisition_cost) as avg_cac,
          AVG(roi) as avg_roi,
          AVG(registration_rate) as avg_registration_rate,
          AVG(payment_conversion_rate) as avg_payment_rate
        FROM daily_kpis
        WHERE ${whereClause}
      `;

      const kpiResult = await db.query(kpiQuery, params);
      const kpis = kpiResult.rows[0];

      // Get channel performance breakdown
      const channelQuery = `
        SELECT 
          mc.name as channel_name,
          mc.id as channel_id,
          SUM(dk.total_ad_spend) as total_spend,
          SUM(dk.total_registrations) as total_registrations,
          SUM(dk.total_paid_conversions) as total_conversions,
          SUM(dk.total_revenue) as total_revenue,
          AVG(dk.customer_acquisition_cost) as avg_cac,
          AVG(dk.roi) as avg_roi
        FROM daily_kpis dk
        JOIN marketing_channels mc ON dk.channel_id = mc.id
        WHERE ${whereClause.replace(/\$(\d+)/g, (match, num) => `$${parseInt(num)}`)}
        GROUP BY mc.id, mc.name
        ORDER BY AVG(dk.roi) DESC
      `;

      const channelResult = await db.query(channelQuery, params);
      
      // Get recent performance trends
      const trendQuery = `
        SELECT 
          analysis_date,
          SUM(total_ad_spend) as daily_spend,
          SUM(total_registrations) as daily_registrations,
          SUM(total_paid_conversions) as daily_conversions,
          AVG(roi) as daily_roi
        FROM daily_kpis
        WHERE ${whereClause}
        GROUP BY analysis_date
        ORDER BY analysis_date
      `;

      const trendResult = await db.query(trendQuery, params);

      return {
        period: { startDate, endDate },
        overview: {
          totalInvestment: parseFloat(kpis.total_investment) || 0,
          totalRegistrations: parseInt(kpis.total_registrations) || 0,
          totalConversions: parseInt(kpis.total_conversions) || 0,
          totalRevenue: parseFloat(kpis.total_revenue) || 0,
          averageCAC: parseFloat(kpis.avg_cac) || 0,
          averageROI: parseFloat(kpis.avg_roi) || 0,
          registrationRate: parseFloat(kpis.avg_registration_rate) || 0,
          paymentConversionRate: parseFloat(kpis.avg_payment_rate) || 0
        },
        channelPerformance: channelResult.rows.map(row => ({
          channelName: row.channel_name,
          channelId: parseInt(row.channel_id),
          totalSpend: parseFloat(row.total_spend) || 0,
          totalRegistrations: parseInt(row.total_registrations) || 0,
          totalConversions: parseInt(row.total_conversions) || 0,
          totalRevenue: parseFloat(row.total_revenue) || 0,
          averageCAC: parseFloat(row.avg_cac) || 0,
          averageROI: parseFloat(row.avg_roi) || 0
        })),
        dailyTrends: trendResult.rows.map(row => ({
          date: row.analysis_date,
          spend: parseFloat(row.daily_spend) || 0,
          registrations: parseInt(row.daily_registrations) || 0,
          conversions: parseInt(row.daily_conversions) || 0,
          roi: parseFloat(row.daily_roi) || 0
        }))
      };

    } catch (error) {
      logger.error('Error getting dashboard data:', error);
      throw error;
    }
  }

  // Utility functions
  async getCampaignData(startDate, endDate, options = {}) {
    const { channelId, campaignId } = options;
    
    let whereClause = `c.start_date <= $2 AND (c.end_date IS NULL OR c.end_date >= $1) AND c.status = 'active'`;
    const params = [startDate, endDate];
    let paramIndex = 3;

    if (channelId) {
      whereClause += ` AND c.channel_id = $${paramIndex}`;
      params.push(channelId);
      paramIndex++;
    }

    if (campaignId) {
      whereClause += ` AND c.id = $${paramIndex}`;
      params.push(campaignId);
      paramIndex++;
    }

    const query = `
      SELECT 
        c.id,
        c.name,
        c.channel_id,
        mc.name as channel_name,
        c.budget,
        CASE 
          WHEN c.end_date IS NULL OR c.end_date >= c.start_date 
          THEN c.budget / GREATEST(1, (COALESCE(c.end_date, CURRENT_DATE) - c.start_date + 1))
          ELSE c.budget
        END as daily_budget
      FROM campaigns c
      JOIN marketing_channels mc ON c.channel_id = mc.id
      WHERE ${whereClause}
    `;

    const result = await db.query(query, params);
    return result.rows;
  }

  async getDailyKPIs(date, options = {}) {
    const { channelId, campaignId } = options;
    
    let whereClause = `analysis_date = $1`;
    const params = [date];
    let paramIndex = 2;

    if (channelId) {
      whereClause += ` AND channel_id = $${paramIndex}`;
      params.push(channelId);
      paramIndex++;
    }

    if (campaignId) {
      whereClause += ` AND campaign_id = $${paramIndex}`;
      params.push(campaignId);
      paramIndex++;
    }

    const query = `SELECT * FROM daily_kpis WHERE ${whereClause}`;
    const result = await db.query(query, params);
    return result.rows;
  }

  async upsertDailyKPI(kpiData) {
    const query = `
      INSERT INTO daily_kpis (
        analysis_date, channel_id, campaign_id, total_ad_spend,
        total_registrations, total_paid_conversions, total_revenue,
        customer_acquisition_cost, registration_rate, payment_conversion_rate,
        roi, quality_score
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (analysis_date, channel_id, campaign_id)
      DO UPDATE SET
        total_ad_spend = EXCLUDED.total_ad_spend,
        total_registrations = EXCLUDED.total_registrations,
        total_paid_conversions = EXCLUDED.total_paid_conversions,
        total_revenue = EXCLUDED.total_revenue,
        customer_acquisition_cost = EXCLUDED.customer_acquisition_cost,
        registration_rate = EXCLUDED.registration_rate,
        payment_conversion_rate = EXCLUDED.payment_conversion_rate,
        roi = EXCLUDED.roi,
        quality_score = EXCLUDED.quality_score,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;

    const values = [
      kpiData.analysis_date,
      kpiData.channel_id,
      kpiData.campaign_id || null,
      kpiData.total_ad_spend || 0,
      kpiData.total_registrations || 0,
      kpiData.total_paid_conversions || 0,
      kpiData.total_revenue || 0,
      kpiData.customer_acquisition_cost || 0,
      kpiData.registration_rate || 0,
      kpiData.payment_conversion_rate || 0,
      kpiData.roi || 0,
      kpiData.quality_score || 1.0
    ];

    // Add unique constraint if it doesn't exist
    try {
      await db.query(`
        ALTER TABLE daily_kpis 
        ADD CONSTRAINT daily_kpis_unique_key 
        UNIQUE (analysis_date, channel_id, campaign_id)
      `);
    } catch (error) {
      // Constraint might already exist, ignore error
    }

    const result = await db.query(query, values);
    return result.rows[0];
  }

  async upsertMonthlyKPI(kpiData) {
    const query = `
      INSERT INTO monthly_kpis (
        year, month, channel_id, campaign_id, total_ad_spend,
        total_registrations, total_paid_conversions, total_revenue,
        customer_acquisition_cost, registration_rate, payment_conversion_rate,
        roi, month_over_month_growth, quality_score
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      ON CONFLICT (year, month, channel_id, campaign_id)
      DO UPDATE SET
        total_ad_spend = EXCLUDED.total_ad_spend,
        total_registrations = EXCLUDED.total_registrations,
        total_paid_conversions = EXCLUDED.total_paid_conversions,
        total_revenue = EXCLUDED.total_revenue,
        customer_acquisition_cost = EXCLUDED.customer_acquisition_cost,
        registration_rate = EXCLUDED.registration_rate,
        payment_conversion_rate = EXCLUDED.payment_conversion_rate,
        roi = EXCLUDED.roi,
        month_over_month_growth = EXCLUDED.month_over_month_growth,
        quality_score = EXCLUDED.quality_score,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;

    const values = [
      kpiData.year,
      kpiData.month,
      kpiData.channel_id,
      kpiData.campaign_id || null,
      kpiData.total_ad_spend || 0,
      kpiData.total_registrations || 0,
      kpiData.total_paid_conversions || 0,
      kpiData.total_revenue || 0,
      kpiData.customer_acquisition_cost || 0,
      kpiData.registration_rate || 0,
      kpiData.payment_conversion_rate || 0,
      kpiData.roi || 0,
      JSON.stringify(kpiData.month_over_month_growth || {}),
      kpiData.quality_score || 1.0
    ];

    // Add unique constraint if it doesn't exist
    try {
      await db.query(`
        ALTER TABLE monthly_kpis 
        ADD CONSTRAINT monthly_kpis_unique_key 
        UNIQUE (year, month, channel_id, campaign_id)
      `);
    } catch (error) {
      // Constraint might already exist, ignore error
    }

    const result = await db.query(query, values);
    return result.rows[0];
  }

  calculatePercentageGrowth(oldValue, newValue) {
    if (!oldValue || oldValue === 0) return newValue > 0 ? 100 : 0;
    return ((newValue - oldValue) / oldValue) * 100;
  }

  calculateQualityScore(data) {
    // Simple quality score based on data completeness and volume
    let score = 1.0;
    
    if (data.active_days < 7) score *= 0.8; // Penalize insufficient data
    if (data.total_registrations < 5) score *= 0.9; // Low volume penalty
    if (data.avg_roi <= 0) score *= 0.7; // Negative ROI penalty
    
    return Math.max(0.1, Math.min(1.0, score));
  }

  calculateDataQualityScore(data) {
    const { adClicks, registrations, paidConversions, adSpend } = data;
    
    let score = 1.0;
    
    // Check for data consistency
    if (registrations > adClicks) score *= 0.5; // Impossible scenario
    if (paidConversions > registrations) score *= 0.5; // Impossible scenario
    if (adSpend > 0 && adClicks === 0) score *= 0.6; // Spending without clicks
    if (adClicks > 0 && adSpend === 0) score *= 0.7; // Clicks without spending
    
    // Volume-based quality
    if (adClicks < 10) score *= 0.8;
    if (registrations < 1) score *= 0.9;
    
    return Math.max(0.1, Math.min(1.0, score));
  }

  // Batch processing for historical data
  async calculateHistoricalKPIs(startDate, endDate, options = {}) {
    const { batchSize = 7 } = options;
    const start = moment(startDate);
    const end = moment(endDate);
    const results = [];

    logger.info(`Starting historical KPI calculation from ${startDate} to ${endDate}`);

    while (start.isSameOrBefore(end)) {
      const batchEnd = moment.min(start.clone().add(batchSize - 1, 'days'), end);
      
      logger.info(`Processing batch: ${start.format('YYYY-MM-DD')} to ${batchEnd.format('YYYY-MM-DD')}`);
      
      const current = start.clone();
      while (current.isSameOrBefore(batchEnd)) {
        try {
          const dailyResults = await this.calculateDailyKPIs(
            current.format('YYYY-MM-DD'), 
            { forceRecalculate: true }
          );
          results.push(...dailyResults);
        } catch (error) {
          logger.error(`Error calculating KPIs for ${current.format('YYYY-MM-DD')}:`, error);
        }
        current.add(1, 'day');
      }

      start.add(batchSize, 'days');
      
      // Small delay to prevent database overload
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    logger.info(`Completed historical KPI calculation. Processed ${results.length} records`);
    return results;
  }
}

module.exports = KpiCalculationService;