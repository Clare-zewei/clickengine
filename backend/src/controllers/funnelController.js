const FunnelConfig = require('../models/funnel/FunnelConfig');
const UserFunnelProgression = require('../models/funnel/UserFunnelProgression');
const FunnelCalculationService = require('../services/funnel/funnelCalculationService');

class FunnelController {
  constructor() {
    this.funnelService = new FunnelCalculationService();
  }

  async getFunnelConfigs(req, res) {
    try {
      const funnels = await FunnelConfig.findAll();
      res.json({
        success: true,
        data: funnels
      });
    } catch (error) {
      console.error('Error fetching funnel configs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch funnel configurations'
      });
    }
  }

  async getFunnelConfig(req, res) {
    try {
      const { id } = req.params;
      const funnel = await FunnelConfig.findById(id);
      
      if (!funnel) {
        return res.status(404).json({
          success: false,
          error: 'Funnel configuration not found'
        });
      }

      res.json({
        success: true,
        data: funnel
      });
    } catch (error) {
      console.error('Error fetching funnel config:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch funnel configuration'
      });
    }
  }

  async createFunnelConfig(req, res) {
    try {
      const { funnel_name, description, steps, created_by } = req.body;

      FunnelConfig.validateSteps(steps);

      const funnel = await FunnelConfig.create({
        funnel_name,
        description,
        steps,
        created_by
      });

      res.status(201).json({
        success: true,
        data: funnel
      });
    } catch (error) {
      console.error('Error creating funnel config:', error);
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to create funnel configuration'
      });
    }
  }

  async updateFunnelConfig(req, res) {
    try {
      const { id } = req.params;
      const updateData = req.body;

      if (updateData.steps) {
        FunnelConfig.validateSteps(updateData.steps);
      }

      const funnel = await FunnelConfig.update(id, updateData);
      
      if (!funnel) {
        return res.status(404).json({
          success: false,
          error: 'Funnel configuration not found'
        });
      }

      res.json({
        success: true,
        data: funnel
      });
    } catch (error) {
      console.error('Error updating funnel config:', error);
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to update funnel configuration'
      });
    }
  }

  async deleteFunnelConfig(req, res) {
    try {
      const { id } = req.params;
      const result = await FunnelConfig.delete(id);
      
      if (!result) {
        return res.status(404).json({
          success: false,
          error: 'Funnel configuration not found'
        });
      }

      res.json({
        success: true,
        message: 'Funnel configuration deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting funnel config:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete funnel configuration'
      });
    }
  }

  async getFunnelAnalysis(req, res) {
    try {
      const { id } = req.params;
      const { 
        channel_id, 
        campaign_id, 
        start_date, 
        end_date,
        include_time_analysis = false,
        include_cohort_analysis = false 
      } = req.query;

      const options = {
        funnelConfigId: id,
        channelId: channel_id,
        campaignId: campaign_id,
        startDate: start_date,
        endDate: end_date,
        includeTimeAnalysis: include_time_analysis === 'true',
        includeCohortAnalysis: include_cohort_analysis === 'true'
      };

      const analysis = await this.funnelService.calculateFunnel(options);

      res.json({
        success: true,
        data: analysis
      });
    } catch (error) {
      console.error('Error calculating funnel analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to calculate funnel analysis'
      });
    }
  }

  async getFunnelSummaries(req, res) {
    try {
      const summaries = await FunnelConfig.getAllSummaries();
      res.json({
        success: true,
        data: summaries
      });
    } catch (error) {
      console.error('Error fetching funnel summaries:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch funnel summaries'
      });
    }
  }

  async getFunnelComparison(req, res) {
    try {
      const { 
        funnel_config_ids,
        channel_id,
        campaign_id,
        start_date,
        end_date 
      } = req.query;

      if (!funnel_config_ids) {
        return res.status(400).json({
          success: false,
          error: 'funnel_config_ids parameter is required'
        });
      }

      const funnelIds = Array.isArray(funnel_config_ids) 
        ? funnel_config_ids 
        : funnel_config_ids.split(',').map(id => id.trim());

      const comparison = await this.funnelService.compareFunnels({
        funnelConfigIds: funnelIds,
        channelId: channel_id,
        campaignId: campaign_id,
        startDate: start_date,
        endDate: end_date
      });

      res.json({
        success: true,
        data: comparison
      });
    } catch (error) {
      console.error('Error comparing funnels:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to compare funnels'
      });
    }
  }

  async getChannelComparison(req, res) {
    try {
      const { id } = req.params;
      const { 
        channel_ids,
        start_date,
        end_date 
      } = req.query;

      const channelIds = channel_ids 
        ? (Array.isArray(channel_ids) ? channel_ids : channel_ids.split(',').map(id => id.trim()))
        : null;

      const comparison = await this.funnelService.compareChannels({
        funnelConfigId: id,
        channelIds,
        startDate: start_date,
        endDate: end_date
      });

      res.json({
        success: true,
        data: comparison
      });
    } catch (error) {
      console.error('Error comparing channels:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to compare channels'
      });
    }
  }

  async getUserProgression(req, res) {
    try {
      const { user_id } = req.query;
      const { id: funnelConfigId } = req.params;

      if (!user_id) {
        return res.status(400).json({
          success: false,
          error: 'user_id parameter is required'
        });
      }

      let progressions;
      if (funnelConfigId) {
        progressions = await UserFunnelProgression.findByFunnel(funnelConfigId, { 
          userId: user_id 
        });
      } else {
        progressions = await UserFunnelProgression.findByUserId(user_id);
      }

      res.json({
        success: true,
        data: progressions
      });
    } catch (error) {
      console.error('Error fetching user progression:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch user progression'
      });
    }
  }

  async getDropOffAnalysis(req, res) {
    try {
      const { id } = req.params;
      const { 
        channel_id, 
        campaign_id, 
        start_date, 
        end_date 
      } = req.query;

      const dropOffData = await UserFunnelProgression.getDropOffAnalysis(id, {
        channelId: channel_id,
        campaignId: campaign_id,
        startDate: start_date,
        endDate: end_date
      });

      res.json({
        success: true,
        data: dropOffData
      });
    } catch (error) {
      console.error('Error getting drop-off analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get drop-off analysis'
      });
    }
  }

  async getConversionTimeAnalysis(req, res) {
    try {
      const { id } = req.params;
      const { 
        channel_id, 
        campaign_id, 
        start_date, 
        end_date 
      } = req.query;

      const timeData = await UserFunnelProgression.getConversionTimeAnalysis(id, {
        channelId: channel_id,
        campaignId: campaign_id,
        startDate: start_date,
        endDate: end_date
      });

      res.json({
        success: true,
        data: timeData
      });
    } catch (error) {
      console.error('Error getting conversion time analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get conversion time analysis'
      });
    }
  }

  async getAnomalies(req, res) {
    try {
      const { id } = req.params;
      const { 
        channel_id,
        severity,
        status = 'open',
        start_date,
        end_date 
      } = req.query;

      const anomalies = await this.funnelService.detectAnomalies({
        funnelConfigId: id,
        channelId: channel_id,
        severity,
        status,
        startDate: start_date,
        endDate: end_date
      });

      res.json({
        success: true,
        data: anomalies
      });
    } catch (error) {
      console.error('Error fetching anomalies:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch anomalies'
      });
    }
  }

  async getTrendAnalysis(req, res) {
    try {
      const { id } = req.params;
      const { 
        channel_id,
        trend_period = 'daily',
        start_date,
        end_date 
      } = req.query;

      const trends = await this.funnelService.getTrendAnalysis({
        funnelConfigId: id,
        channelId: channel_id,
        trendPeriod: trend_period,
        startDate: start_date,
        endDate: end_date
      });

      res.json({
        success: true,
        data: trends
      });
    } catch (error) {
      console.error('Error getting trend analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get trend analysis'
      });
    }
  }
}

module.exports = FunnelController;