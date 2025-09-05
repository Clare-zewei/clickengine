const logger = require('../../utils/logger');
const db = require('../../config/database');
const moment = require('moment');

class ChannelPerformanceService {
  constructor() {
    this.performanceWeights = {
      roi: 0.4,      // ROI is most important
      volume: 0.25,  // Conversion volume
      efficiency: 0.2, // CAC efficiency  
      consistency: 0.15 // Performance consistency
    };
  }

  // Generate channel performance rankings for a specific date
  async generateChannelRankings(analysisDate, options = {}) {
    const { minDataPoints = 7, lookbackDays = 30 } = options;
    
    logger.info(`Generating channel rankings for ${analysisDate}`);

    try {
      const endDate = moment(analysisDate);
      const startDate = endDate.clone().subtract(lookbackDays, 'days');

      // Get channel performance data
      const query = `
        SELECT 
          dk.channel_id,
          mc.name as channel_name,
          mc.type as channel_type,
          AVG(dk.roi) as avg_roi,
          AVG(dk.customer_acquisition_cost) as avg_cac,
          SUM(dk.total_paid_conversions) as total_conversions,
          SUM(dk.total_ad_spend) as total_spend,
          SUM(dk.total_revenue) as total_revenue,
          AVG(dk.registration_rate) as avg_registration_rate,
          AVG(dk.payment_conversion_rate) as avg_payment_rate,
          COUNT(DISTINCT dk.analysis_date) as data_points,
          STDDEV(dk.roi) as roi_stddev,
          STDDEV(dk.customer_acquisition_cost) as cac_stddev
        FROM daily_kpis dk
        JOIN marketing_channels mc ON dk.channel_id = mc.id
        WHERE dk.analysis_date >= $1 
          AND dk.analysis_date <= $2
          AND dk.roi > 0
          AND mc.is_active = true
        GROUP BY dk.channel_id, mc.name, mc.type
        HAVING COUNT(DISTINCT dk.analysis_date) >= $3
      `;

      const result = await db.query(query, [
        startDate.format('YYYY-MM-DD'),
        endDate.format('YYYY-MM-DD'),
        minDataPoints
      ]);

      const channelsData = result.rows;
      
      // Calculate performance scores and generate rankings
      const rankings = await this.calculateChannelRankings(channelsData);
      
      // Save rankings to database
      await this.saveChannelRankings(analysisDate, rankings);
      
      return rankings;

    } catch (error) {
      logger.error('Error generating channel rankings:', error);
      throw error;
    }
  }

  // Calculate performance scores and rankings
  async calculateChannelRankings(channelsData) {
    try {
      // Calculate normalized scores for each metric
      const maxROI = Math.max(...channelsData.map(c => parseFloat(c.avg_roi)));
      const minCAC = Math.min(...channelsData.map(c => parseFloat(c.avg_cac)));
      const maxConversions = Math.max(...channelsData.map(c => parseInt(c.total_conversions)));
      
      const scoredChannels = channelsData.map(channel => {
        const roi = parseFloat(channel.avg_roi) || 0;
        const cac = parseFloat(channel.avg_cac) || 0;
        const conversions = parseInt(channel.total_conversions) || 0;
        const roiStddev = parseFloat(channel.roi_stddev) || 0;
        const cacStddev = parseFloat(channel.cac_stddev) || 0;

        // Normalize scores (0-100 scale)
        const roiScore = maxROI > 0 ? (roi / maxROI) * 100 : 0;
        const volumeScore = maxConversions > 0 ? (conversions / maxConversions) * 100 : 0;
        const efficiencyScore = minCAC > 0 && cac > 0 ? (minCAC / cac) * 100 : 0;
        
        // Consistency score (lower std deviation = higher consistency)
        const roiConsistency = roi > 0 && roiStddev > 0 ? 
          Math.max(0, 100 - ((roiStddev / roi) * 100)) : 50;
        const cacConsistency = cac > 0 && cacStddev > 0 ? 
          Math.max(0, 100 - ((cacStddev / cac) * 100)) : 50;
        const consistencyScore = (roiConsistency + cacConsistency) / 2;

        // Calculate weighted performance score
        const performanceScore = 
          (roiScore * this.performanceWeights.roi) +
          (volumeScore * this.performanceWeights.volume) +
          (efficiencyScore * this.performanceWeights.efficiency) +
          (consistencyScore * this.performanceWeights.consistency);

        return {
          channel_id: parseInt(channel.channel_id),
          channel_name: channel.channel_name,
          channel_type: channel.channel_type,
          avg_roi: roi,
          avg_cac: cac,
          total_conversions: conversions,
          total_spend: parseFloat(channel.total_spend) || 0,
          total_revenue: parseFloat(channel.total_revenue) || 0,
          avg_registration_rate: parseFloat(channel.avg_registration_rate) || 0,
          avg_payment_rate: parseFloat(channel.avg_payment_rate) || 0,
          performance_score: Math.round(performanceScore * 100) / 100,
          consistency_score: Math.round(consistencyScore * 100) / 100,
          data_quality: Math.min(100, parseInt(channel.data_points) * 10), // More data points = higher quality
          recommendation: null // Will be set below
        };
      });

      // Sort by performance score and assign rankings
      scoredChannels.sort((a, b) => b.performance_score - a.performance_score);
      
      const rankings = scoredChannels.map((channel, index) => {
        const ranking = index + 1;
        const recommendation = this.generateChannelRecommendation(channel, ranking, scoredChannels.length);
        
        return {
          ...channel,
          ranking_position: ranking,
          recommendation_type: recommendation.type,
          recommendation_percentage: recommendation.percentage,
          recommendation_reason: recommendation.reason,
          confidence_level: recommendation.confidence
        };
      });

      return rankings;

    } catch (error) {
      logger.error('Error calculating channel rankings:', error);
      throw error;
    }
  }

  // Generate recommendation for each channel based on performance
  generateChannelRecommendation(channel, ranking, totalChannels) {
    const roi = channel.avg_roi;
    const performanceScore = channel.performance_score;
    const consistencyScore = channel.consistency_score;
    
    // Top performers
    if (ranking === 1 && roi > 2.0 && performanceScore > 80) {
      return {
        type: 'increase_investment',
        percentage: 30,
        reason: `Highest ROI (${Math.round(roi * 100)}%) and excellent performance score. Recommend significant budget increase.`,
        confidence: 'high'
      };
    }
    
    if (ranking <= 2 && roi > 1.5 && performanceScore > 70) {
      return {
        type: 'increase_investment',
        percentage: 20,
        reason: `Strong ROI (${Math.round(roi * 100)}%) and good performance. Recommend moderate budget increase.`,
        confidence: 'high'
      };
    }

    // Good performers
    if (ranking <= Math.ceil(totalChannels * 0.4) && roi > 1.0) {
      if (consistencyScore < 60) {
        return {
          type: 'optimize',
          percentage: 0,
          reason: `Good ROI but inconsistent performance. Focus on optimization before scaling.`,
          confidence: 'medium'
        };
      }
      return {
        type: 'maintain',
        percentage: 0,
        reason: `Solid performance with ${Math.round(roi * 100)}% ROI. Maintain current strategy.`,
        confidence: 'high'
      };
    }

    // Poor performers
    if (ranking > Math.ceil(totalChannels * 0.7) || roi < 0.5) {
      return {
        type: 'decrease_investment',
        percentage: -40,
        reason: `Low ROI (${Math.round(roi * 100)}%) and poor performance. Recommend reducing investment.`,
        confidence: 'medium'
      };
    }

    // Average performers
    if (roi < 1.2 && performanceScore < 50) {
      return {
        type: 'optimize',
        percentage: 0,
        reason: `Below-average performance. Focus on targeting and creative optimization.`,
        confidence: 'medium'
      };
    }

    return {
      type: 'maintain',
      percentage: 0,
      reason: `Average performance. Monitor closely and test optimizations.`,
      confidence: 'medium'
    };
  }

  // Save channel rankings to database
  async saveChannelRankings(analysisDate, rankings) {
    try {
      // Delete existing rankings for this date
      await db.query('DELETE FROM channel_rankings WHERE analysis_date = $1', [analysisDate]);

      // Insert new rankings
      for (const ranking of rankings) {
        const query = `
          INSERT INTO channel_rankings (
            analysis_date, channel_id, ranking_position, roi, 
            customer_acquisition_cost, total_conversions, performance_score,
            recommendation_type, recommendation_percentage, recommendation_reason,
            confidence_level
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `;

        await db.query(query, [
          analysisDate,
          ranking.channel_id,
          ranking.ranking_position,
          ranking.avg_roi,
          ranking.avg_cac,
          ranking.total_conversions,
          ranking.performance_score,
          ranking.recommendation_type,
          ranking.recommendation_percentage,
          ranking.recommendation_reason,
          ranking.confidence_level
        ]);
      }

      logger.info(`Saved ${rankings.length} channel rankings for ${analysisDate}`);

    } catch (error) {
      logger.error('Error saving channel rankings:', error);
      throw error;
    }
  }

  // Get latest channel rankings
  async getLatestChannelRankings() {
    try {
      const query = `
        SELECT 
          cr.*,
          mc.name as channel_name,
          mc.type as channel_type
        FROM channel_rankings cr
        JOIN marketing_channels mc ON cr.channel_id = mc.id
        WHERE cr.analysis_date = (
          SELECT MAX(analysis_date) FROM channel_rankings
        )
        ORDER BY cr.ranking_position
      `;

      const result = await db.query(query);
      
      return result.rows.map(row => ({
        ranking: row.ranking_position,
        channelId: row.channel_id,
        channelName: row.channel_name,
        channelType: row.channel_type,
        roi: parseFloat(row.roi),
        cac: parseFloat(row.customer_acquisition_cost),
        conversions: row.total_conversions,
        performanceScore: parseFloat(row.performance_score),
        recommendation: {
          type: row.recommendation_type,
          percentage: row.recommendation_percentage,
          reason: row.recommendation_reason,
          confidence: row.confidence_level
        },
        analysisDate: row.analysis_date
      }));

    } catch (error) {
      logger.error('Error getting latest channel rankings:', error);
      throw error;
    }
  }

  // Compare channels head-to-head
  async compareChannels(channelIds, startDate, endDate) {
    try {
      const query = `
        SELECT 
          dk.channel_id,
          mc.name as channel_name,
          AVG(dk.roi) as avg_roi,
          AVG(dk.customer_acquisition_cost) as avg_cac,
          SUM(dk.total_paid_conversions) as total_conversions,
          SUM(dk.total_ad_spend) as total_spend,
          SUM(dk.total_revenue) as total_revenue,
          AVG(dk.registration_rate) as avg_registration_rate,
          AVG(dk.payment_conversion_rate) as avg_payment_rate,
          COUNT(DISTINCT dk.analysis_date) as data_points
        FROM daily_kpis dk
        JOIN marketing_channels mc ON dk.channel_id = mc.id
        WHERE dk.channel_id = ANY($1::int[])
          AND dk.analysis_date >= $2 
          AND dk.analysis_date <= $3
        GROUP BY dk.channel_id, mc.name
        ORDER BY AVG(dk.roi) DESC
      `;

      const result = await db.query(query, [channelIds, startDate, endDate]);
      
      const comparison = result.rows.map(row => ({
        channelId: parseInt(row.channel_id),
        channelName: row.channel_name,
        avgROI: parseFloat(row.avg_roi) || 0,
        avgCAC: parseFloat(row.avg_cac) || 0,
        totalConversions: parseInt(row.total_conversions) || 0,
        totalSpend: parseFloat(row.total_spend) || 0,
        totalRevenue: parseFloat(row.total_revenue) || 0,
        registrationRate: parseFloat(row.avg_registration_rate) || 0,
        paymentRate: parseFloat(row.avg_payment_rate) || 0,
        dataPoints: parseInt(row.data_points) || 0
      }));

      // Add performance insights
      const insights = this.generateComparisonInsights(comparison);
      
      return {
        comparison,
        insights,
        period: { startDate, endDate },
        generatedAt: new Date().toISOString()
      };

    } catch (error) {
      logger.error('Error comparing channels:', error);
      throw error;
    }
  }

  // Generate insights from channel comparison
  generateComparisonInsights(comparison) {
    if (comparison.length < 2) return [];

    const insights = [];
    const sortedByROI = [...comparison].sort((a, b) => b.avgROI - a.avgROI);
    const sortedByCAC = [...comparison].sort((a, b) => a.avgCAC - b.avgCAC);

    // ROI leader insight
    const roiLeader = sortedByROI[0];
    const roiWorst = sortedByROI[sortedByROI.length - 1];
    
    if (roiLeader.avgROI > roiWorst.avgROI * 1.5) {
      insights.push({
        type: 'roi_opportunity',
        priority: 'high',
        title: `${roiLeader.channelName} significantly outperforms in ROI`,
        description: `${roiLeader.channelName} has ${Math.round(roiLeader.avgROI * 100)}% ROI vs ${Math.round(roiWorst.avgROI * 100)}% for ${roiWorst.channelName}. Consider reallocating budget.`,
        impact: 'high',
        recommendation: `Transfer 20-30% budget from ${roiWorst.channelName} to ${roiLeader.channelName}`
      });
    }

    // CAC efficiency insight
    const cacLeader = sortedByCAC[0];
    const cacWorst = sortedByCAC[sortedByCAC.length - 1];
    
    if (cacWorst.avgCAC > cacLeader.avgCAC * 2) {
      insights.push({
        type: 'cac_efficiency',
        priority: 'medium',
        title: `Large CAC difference between channels`,
        description: `${cacWorst.channelName} has $${Math.round(cacWorst.avgCAC)} CAC vs $${Math.round(cacLeader.avgCAC)} for ${cacLeader.channelName}.`,
        impact: 'medium',
        recommendation: `Optimize ${cacWorst.channelName} targeting or reduce investment`
      });
    }

    // Volume vs efficiency trade-off
    const volumeLeader = [...comparison].sort((a, b) => b.totalConversions - a.totalConversions)[0];
    
    if (volumeLeader.channelId !== roiLeader.channelId) {
      insights.push({
        type: 'volume_efficiency_tradeoff',
        priority: 'medium',
        title: 'Volume vs Efficiency Trade-off Detected',
        description: `${volumeLeader.channelName} drives highest volume (${volumeLeader.totalConversions} conversions) but ${roiLeader.channelName} has better ROI (${Math.round(roiLeader.avgROI * 100)}%).`,
        impact: 'medium',
        recommendation: 'Consider balanced approach: maintain volume while improving efficiency'
      });
    }

    return insights;
  }

  // Get budget reallocation recommendations
  async getBudgetReallocationRecommendations(totalBudget, options = {}) {
    const { currentAllocations = {}, riskTolerance = 'medium' } = options;
    
    try {
      const rankings = await this.getLatestChannelRankings();
      
      if (rankings.length === 0) {
        throw new Error('No channel rankings available for budget recommendations');
      }

      const recommendations = this.calculateOptimalBudgetAllocation(
        rankings, 
        totalBudget, 
        currentAllocations,
        riskTolerance
      );

      return {
        totalBudget,
        recommendations,
        expectedImpact: this.calculateExpectedImpact(recommendations, rankings),
        riskAssessment: this.assessReallocationRisk(recommendations, currentAllocations),
        generatedAt: new Date().toISOString()
      };

    } catch (error) {
      logger.error('Error getting budget recommendations:', error);
      throw error;
    }
  }

  // Calculate optimal budget allocation
  calculateOptimalBudgetAllocation(rankings, totalBudget, currentAllocations, riskTolerance) {
    const recommendations = [];
    let remainingBudget = totalBudget;
    
    // Risk tolerance factors
    const riskFactors = {
      conservative: { maxIncrease: 0.20, maxDecrease: 0.15, minChannels: 3 },
      medium: { maxIncrease: 0.35, maxDecrease: 0.30, minChannels: 2 },
      aggressive: { maxIncrease: 0.50, maxDecrease: 0.50, minChannels: 2 }
    };
    
    const risk = riskFactors[riskTolerance];
    
    // Allocate budget based on performance scores and recommendations
    for (const channel of rankings) {
      const currentBudget = currentAllocations[channel.channelId] || 0;
      let recommendedBudget = 0;
      
      // Base allocation on performance score
      const baseAllocation = (channel.performanceScore / 100) * (totalBudget / rankings.length);
      
      // Adjust based on channel recommendation
      switch (channel.recommendation.type) {
        case 'increase_investment':
          const increaseMultiplier = 1 + (channel.recommendation.percentage / 100);
          recommendedBudget = Math.min(
            baseAllocation * increaseMultiplier,
            currentBudget * (1 + risk.maxIncrease)
          );
          break;
          
        case 'decrease_investment':
          const decreaseMultiplier = 1 + (channel.recommendation.percentage / 100);
          recommendedBudget = Math.max(
            baseAllocation * decreaseMultiplier,
            currentBudget * (1 - risk.maxDecrease)
          );
          break;
          
        case 'maintain':
          recommendedBudget = Math.max(baseAllocation, currentBudget * 0.9);
          break;
          
        default: // optimize
          recommendedBudget = baseAllocation;
      }
      
      recommendedBudget = Math.min(recommendedBudget, remainingBudget);
      remainingBudget -= recommendedBudget;
      
      recommendations.push({
        channelId: channel.channelId,
        channelName: channel.channelName,
        currentBudget,
        recommendedBudget: Math.round(recommendedBudget),
        budgetChange: Math.round(recommendedBudget - currentBudget),
        percentageChange: currentBudget > 0 ? 
          Math.round(((recommendedBudget - currentBudget) / currentBudget) * 100) : 
          (recommendedBudget > 0 ? 100 : 0),
        reasoning: channel.recommendation.reason,
        confidence: channel.recommendation.confidence,
        expectedROI: channel.roi,
        ranking: channel.ranking
      });
    }
    
    // Distribute any remaining budget to top performers
    if (remainingBudget > 100) {
      const topPerformers = recommendations
        .filter(r => r.confidence === 'high' && r.expectedROI > 1.5)
        .sort((a, b) => b.expectedROI - a.expectedROI);
        
      const budgetPerTop = Math.floor(remainingBudget / Math.max(1, topPerformers.length));
      
      topPerformers.forEach(rec => {
        rec.recommendedBudget += budgetPerTop;
        rec.budgetChange += budgetPerTop;
        rec.percentageChange = rec.currentBudget > 0 ? 
          Math.round(((rec.recommendedBudget - rec.currentBudget) / rec.currentBudget) * 100) : 
          100;
      });
    }
    
    return recommendations.sort((a, b) => b.expectedROI - a.expectedROI);
  }

  // Calculate expected impact of budget reallocation
  calculateExpectedImpact(recommendations, rankings) {
    let expectedAdditionalROI = 0;
    let expectedAdditionalConversions = 0;
    let totalBudgetChange = 0;

    recommendations.forEach(rec => {
      const channel = rankings.find(r => r.channelId === rec.channelId);
      if (!channel) return;

      const budgetChange = rec.budgetChange;
      totalBudgetChange += Math.abs(budgetChange);

      if (budgetChange > 0) {
        // Estimate additional ROI from increased investment
        const additionalROI = (budgetChange * channel.roi);
        expectedAdditionalROI += additionalROI;
        
        // Estimate additional conversions (assuming average CAC)
        const additionalConversions = budgetChange / channel.cac;
        expectedAdditionalConversions += additionalConversions;
      }
    });

    return {
      expectedAdditionalROI: Math.round(expectedAdditionalROI),
      expectedAdditionalConversions: Math.round(expectedAdditionalConversions),
      totalBudgetReallocation: Math.round(totalBudgetChange),
      estimatedROIImprovement: expectedAdditionalROI > 0 ? 
        Math.round((expectedAdditionalROI / totalBudgetChange) * 100) : 0
    };
  }

  // Assess risk of budget reallocation
  assessReallocationRisk(recommendations, currentAllocations) {
    let totalChange = 0;
    let highRiskChanges = 0;
    let channelsWithMajorDecrease = 0;

    recommendations.forEach(rec => {
      const changePercent = Math.abs(rec.percentageChange);
      totalChange += changePercent;

      if (changePercent > 40) highRiskChanges++;
      if (rec.budgetChange < -1000) channelsWithMajorDecrease++;
    });

    const avgChangePercent = totalChange / recommendations.length;
    
    let riskLevel = 'low';
    if (avgChangePercent > 30 || highRiskChanges > 2) riskLevel = 'medium';
    if (avgChangePercent > 50 || channelsWithMajorDecrease > 1) riskLevel = 'high';

    return {
      riskLevel,
      averageChangePercent: Math.round(avgChangePercent),
      channelsWithMajorChanges: highRiskChanges,
      recommendedTestPeriod: riskLevel === 'high' ? '2 weeks' : 
                           riskLevel === 'medium' ? '1 week' : '3-5 days',
      mitigationStrategy: this.generateRiskMitigationStrategy(riskLevel, recommendations)
    };
  }

  generateRiskMitigationStrategy(riskLevel, recommendations) {
    switch (riskLevel) {
      case 'high':
        return 'Implement changes gradually over 2-3 weeks. Start with 50% of recommended changes and monitor daily performance.';
      case 'medium':
        return 'Implement changes over 1 week. Monitor conversion rates and CAC daily for the first 3 days.';
      default:
        return 'Changes can be implemented immediately. Monitor performance for 3-5 days to confirm expected results.';
    }
  }
}

module.exports = ChannelPerformanceService;