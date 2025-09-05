const ConversionPath = require('../../models/ga4/ConversionPath');
const GA4Event = require('../../models/ga4/GA4Event');
const { validationResult } = require('express-validator');
const logger = require('../../utils/logger');

// @desc    Get conversion path for a specific user
// @route   GET /api/v1/ga4/conversion-paths/user/:userId
// @access  Public
const getUserConversionPath = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { ga4AccountId, days = 30 } = req.query;

    const path = await ConversionPath.getUserPath(userId, ga4AccountId, days);

    res.status(200).json({
      success: true,
      count: path.length,
      data: {
        userId: userId,
        pathLength: path.length,
        path: path
      }
    });
  } catch (error) {
    logger.error('Error getting user conversion path:', error);
    next(error);
  }
};

// @desc    Get conversion paths by campaign
// @route   GET /api/v1/ga4/conversion-paths/campaign/:campaignId
// @access  Public
const getCampaignConversionPaths = async (req, res, next) => {
  try {
    const { campaignId } = req.params;
    const { days = 30 } = req.query;

    const paths = await ConversionPath.getByCampaign(campaignId, days);
    
    // Group paths by user
    const groupedPaths = paths.reduce((acc, path) => {
      if (!acc[path.user_id]) {
        acc[path.user_id] = [];
      }
      acc[path.user_id].push(path);
      return acc;
    }, {});

    res.status(200).json({
      success: true,
      count: paths.length,
      data: {
        campaignId: campaignId,
        totalEvents: paths.length,
        uniqueUsers: Object.keys(groupedPaths).length,
        paths: groupedPaths
      }
    });
  } catch (error) {
    logger.error('Error getting campaign conversion paths:', error);
    next(error);
  }
};

// @desc    Get conversion funnel analysis
// @route   GET /api/v1/ga4/conversion-paths/funnel
// @access  Public
const getConversionFunnel = async (req, res, next) => {
  try {
    const { campaignId, days = 30 } = req.query;

    const funnel = await ConversionPath.getConversionFunnel(campaignId, days);

    // Calculate conversion rates between steps
    const funnelWithRates = funnel.map((step, index) => {
      let conversionRate = 0;
      if (index > 0 && funnel[index - 1].unique_users > 0) {
        conversionRate = (step.unique_users / funnel[index - 1].unique_users) * 100;
      }
      
      return {
        ...step,
        conversion_rate: parseFloat(conversionRate.toFixed(2)),
        step_number: index + 1
      };
    });

    res.status(200).json({
      success: true,
      count: funnelWithRates.length,
      data: {
        campaignId: campaignId,
        timeframe: `${days} days`,
        funnel: funnelWithRates
      }
    });
  } catch (error) {
    logger.error('Error getting conversion funnel:', error);
    next(error);
  }
};

// @desc    Get user journey patterns
// @route   GET /api/v1/ga4/conversion-paths/journey-patterns
// @access  Public
const getJourneyPatterns = async (req, res, next) => {
  try {
    const { campaignId, days = 30 } = req.query;

    const patterns = await ConversionPath.getUserJourneyPatterns(campaignId, days);

    res.status(200).json({
      success: true,
      count: patterns.length,
      data: {
        campaignId: campaignId,
        timeframe: `${days} days`,
        patterns: patterns
      }
    });
  } catch (error) {
    logger.error('Error getting journey patterns:', error);
    next(error);
  }
};

// @desc    Get attribution analysis
// @route   GET /api/v1/ga4/conversion-paths/attribution
// @access  Public
const getAttributionAnalysis = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;

    const attribution = await ConversionPath.getAttributionAnalysis(days);

    // Group by conversion type and calculate totals
    const analysisData = attribution.reduce((acc, item) => {
      if (!acc[item.conversion_type]) {
        acc[item.conversion_type] = {
          conversion_type: item.conversion_type,
          total_conversions: 0,
          first_touch_attribution: {},
          last_touch_attribution: {}
        };
      }
      
      acc[item.conversion_type].total_conversions += parseInt(item.conversion_count);
      
      // First touch attribution
      const firstKey = `${item.first_source}/${item.first_campaign}`;
      if (!acc[item.conversion_type].first_touch_attribution[firstKey]) {
        acc[item.conversion_type].first_touch_attribution[firstKey] = 0;
      }
      acc[item.conversion_type].first_touch_attribution[firstKey] += parseInt(item.conversion_count);
      
      // Last touch attribution (if available)
      if (item.last_source) {
        const lastKey = `${item.last_source}/${item.last_campaign}`;
        if (!acc[item.conversion_type].last_touch_attribution[lastKey]) {
          acc[item.conversion_type].last_touch_attribution[lastKey] = 0;
        }
        acc[item.conversion_type].last_touch_attribution[lastKey] += parseInt(item.conversion_count);
      }
      
      return acc;
    }, {});

    res.status(200).json({
      success: true,
      data: {
        timeframe: `${days} days`,
        attribution_analysis: Object.values(analysisData)
      }
    });
  } catch (error) {
    logger.error('Error getting attribution analysis:', error);
    next(error);
  }
};

// @desc    Get time to conversion analysis
// @route   GET /api/v1/ga4/conversion-paths/time-to-conversion
// @access  Public
const getTimeToConversion = async (req, res, next) => {
  try {
    const { campaignId, days = 30 } = req.query;

    const timeAnalysis = await ConversionPath.getTimeToConversion(campaignId, days);

    res.status(200).json({
      success: true,
      data: {
        campaignId: campaignId,
        timeframe: `${days} days`,
        time_to_conversion: timeAnalysis
      }
    });
  } catch (error) {
    logger.error('Error getting time to conversion:', error);
    next(error);
  }
};

// @desc    Get conversion path touchpoints
// @route   GET /api/v1/ga4/conversion-paths/touchpoints
// @access  Public
const getPathTouchpoints = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;

    const touchpoints = await ConversionPath.getPathTouchpoints(days);

    res.status(200).json({
      success: true,
      data: {
        timeframe: `${days} days`,
        touchpoints: touchpoints
      }
    });
  } catch (error) {
    logger.error('Error getting path touchpoints:', error);
    next(error);
  }
};

// @desc    Get most common conversion paths
// @route   GET /api/v1/ga4/conversion-paths/common-paths
// @access  Public
const getCommonConversionPaths = async (req, res, next) => {
  try {
    const { limit = 10, days = 30 } = req.query;

    const paths = await ConversionPath.getCommonConversionPaths(limit, days);

    res.status(200).json({
      success: true,
      count: paths.length,
      data: {
        timeframe: `${days} days`,
        common_paths: paths
      }
    });
  } catch (error) {
    logger.error('Error getting common conversion paths:', error);
    next(error);
  }
};

// @desc    Get conversion path summary for dashboard
// @route   GET /api/v1/ga4/conversion-paths/summary
// @access  Public
const getConversionPathSummary = async (req, res, next) => {
  try {
    const { campaignId, days = 7 } = req.query;

    // Get multiple metrics in parallel
    const [
      funnel,
      attribution,
      timeToConversion,
      commonPaths
    ] = await Promise.all([
      ConversionPath.getConversionFunnel(campaignId, days),
      ConversionPath.getAttributionAnalysis(days),
      ConversionPath.getTimeToConversion(campaignId, days),
      ConversionPath.getCommonConversionPaths(5, days)
    ]);

    // Calculate summary metrics
    const totalUsers = funnel.reduce((sum, step) => sum + parseInt(step.unique_users), 0);
    const totalConversions = funnel.reduce((sum, step) => sum + parseInt(step.conversions), 0);
    const conversionRate = totalUsers > 0 ? (totalConversions / totalUsers) * 100 : 0;

    const summary = {
      timeframe: `${days} days`,
      campaignId: campaignId,
      metrics: {
        total_users_in_funnel: totalUsers,
        total_conversions: totalConversions,
        overall_conversion_rate: parseFloat(conversionRate.toFixed(2)),
        avg_time_to_convert: timeToConversion.length > 0 
          ? parseFloat(timeToConversion[0].avg_hours_to_convert.toFixed(2))
          : null
      },
      top_conversion_paths: commonPaths.slice(0, 3),
      funnel_overview: funnel.slice(0, 5), // Top 5 funnel steps
      attribution_summary: attribution.slice(0, 5) // Top 5 attribution sources
    };

    res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    logger.error('Error getting conversion path summary:', error);
    next(error);
  }
};

module.exports = {
  getUserConversionPath,
  getCampaignConversionPaths,
  getConversionFunnel,
  getJourneyPatterns,
  getAttributionAnalysis,
  getTimeToConversion,
  getPathTouchpoints,
  getCommonConversionPaths,
  getConversionPathSummary
};