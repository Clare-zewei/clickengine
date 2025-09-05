const express = require('express');
const FunnelController = require('../../controllers/funnelController');

const router = express.Router();
const funnelController = new FunnelController();

// Funnel configuration routes
router.get('/', funnelController.getFunnelConfigs.bind(funnelController));
router.get('/summaries', funnelController.getFunnelSummaries.bind(funnelController));
router.get('/comparison', funnelController.getFunnelComparison.bind(funnelController));
router.post('/', funnelController.createFunnelConfig.bind(funnelController));

router.get('/:id', funnelController.getFunnelConfig.bind(funnelController));
router.put('/:id', funnelController.updateFunnelConfig.bind(funnelController));
router.delete('/:id', funnelController.deleteFunnelConfig.bind(funnelController));

// Funnel analysis routes
router.get('/:id/analysis', funnelController.getFunnelAnalysis.bind(funnelController));
router.get('/:id/channels/comparison', funnelController.getChannelComparison.bind(funnelController));
router.get('/:id/dropoff', funnelController.getDropOffAnalysis.bind(funnelController));
router.get('/:id/conversion-time', funnelController.getConversionTimeAnalysis.bind(funnelController));
router.get('/:id/anomalies', funnelController.getAnomalies.bind(funnelController));
router.get('/:id/trends', funnelController.getTrendAnalysis.bind(funnelController));

// User progression routes
router.get('/:id/users', funnelController.getUserProgression.bind(funnelController));

module.exports = router;