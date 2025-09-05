const express = require('express');
const {
  getUserConversionPath,
  getCampaignConversionPaths,
  getConversionFunnel,
  getJourneyPatterns,
  getAttributionAnalysis,
  getTimeToConversion,
  getPathTouchpoints,
  getCommonConversionPaths,
  getConversionPathSummary
} = require('../../controllers/ga4/conversionPathsController');

const router = express.Router();

// Summary and overview routes
router.route('/summary')
  .get(getConversionPathSummary);

router.route('/funnel')
  .get(getConversionFunnel);

router.route('/attribution')
  .get(getAttributionAnalysis);

router.route('/journey-patterns')
  .get(getJourneyPatterns);

router.route('/time-to-conversion')
  .get(getTimeToConversion);

router.route('/touchpoints')
  .get(getPathTouchpoints);

router.route('/common-paths')
  .get(getCommonConversionPaths);

// Specific entity routes
router.route('/user/:userId')
  .get(getUserConversionPath);

router.route('/campaign/:campaignId')
  .get(getCampaignConversionPaths);

module.exports = router;