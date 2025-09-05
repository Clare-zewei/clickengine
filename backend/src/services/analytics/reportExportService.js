const logger = require('../../utils/logger');
const db = require('../../config/database');
const fs = require('fs').promises;
const path = require('path');
const moment = require('moment');

class ReportExportService {
  constructor() {
    this.reportsDir = path.join(__dirname, '../../exports/reports');
    this.supportedFormats = ['csv', 'json']; // Can be extended to include 'pdf', 'excel'
    this.reportTypes = {
      MONTHLY_PERFORMANCE: 'monthly_performance',
      CHANNEL_COMPARISON: 'channel_comparison',
      KPI_DASHBOARD: 'kpi_dashboard',
      FUNNEL_ANALYSIS: 'funnel_analysis',
      CAMPAIGN_SUMMARY: 'campaign_summary',
      ALERT_SUMMARY: 'alert_summary'
    };
  }

  // Initialize export directory
  async init() {
    try {
      await fs.mkdir(this.reportsDir, { recursive: true });
      logger.info(`Report export directory initialized: ${this.reportsDir}`);
    } catch (error) {
      logger.error('Error initializing report export service:', error);
      throw error;
    }
  }

  // Generate and export report
  async generateReport(reportType, format, options = {}) {
    const {
      dateRange = this.getDefaultDateRange(),
      filters = {},
      createdBy = 'system'
    } = options;

    logger.info(`Generating ${reportType} report in ${format} format`);

    try {
      // Validate inputs
      if (!this.reportTypes[reportType.toUpperCase()]) {
        throw new Error(`Unsupported report type: ${reportType}`);
      }

      if (!this.supportedFormats.includes(format.toLowerCase())) {
        throw new Error(`Unsupported format: ${format}`);
      }

      // Create report metadata
      const reportMetadata = {
        report_type: reportType,
        format: format.toLowerCase(),
        date_range: dateRange,
        filters: filters,
        created_by: createdBy,
        status: 'generating',
        generation_start: new Date()
      };

      // Save report metadata to database
      const reportRecord = await this.createReportRecord(reportMetadata);
      const reportId = reportRecord.id;

      try {
        // Generate report data
        const reportData = await this.generateReportData(reportType, dateRange, filters);
        
        // Export to specified format
        const exportResult = await this.exportData(reportData, format, reportType, reportId);
        
        // Update report record with completion status
        await this.updateReportRecord(reportId, {
          status: 'completed',
          file_path: exportResult.filePath,
          file_size: exportResult.fileSize,
          generation_time_seconds: (Date.now() - reportMetadata.generation_start.getTime()) / 1000
        });

        logger.info(`Report generated successfully: ${exportResult.filePath}`);

        return {
          reportId,
          filePath: exportResult.filePath,
          fileName: exportResult.fileName,
          fileSize: exportResult.fileSize,
          downloadUrl: `/api/v1/reports/download/${reportId}`,
          reportType,
          format,
          dateRange,
          generatedAt: new Date().toISOString()
        };

      } catch (error) {
        // Update report record with error status
        await this.updateReportRecord(reportId, {
          status: 'failed',
          error_message: error.message
        });
        throw error;
      }

    } catch (error) {
      logger.error('Error generating report:', error);
      throw error;
    }
  }

  // Generate report data based on type
  async generateReportData(reportType, dateRange, filters) {
    switch (reportType) {
      case this.reportTypes.MONTHLY_PERFORMANCE:
        return await this.generateMonthlyPerformanceData(dateRange, filters);
      
      case this.reportTypes.CHANNEL_COMPARISON:
        return await this.generateChannelComparisonData(dateRange, filters);
      
      case this.reportTypes.KPI_DASHBOARD:
        return await this.generateKPIDashboardData(dateRange, filters);
      
      case this.reportTypes.FUNNEL_ANALYSIS:
        return await this.generateFunnelAnalysisData(dateRange, filters);
      
      case this.reportTypes.CAMPAIGN_SUMMARY:
        return await this.generateCampaignSummaryData(dateRange, filters);
      
      case this.reportTypes.ALERT_SUMMARY:
        return await this.generateAlertSummaryData(dateRange, filters);
      
      default:
        throw new Error(`Report data generation not implemented for: ${reportType}`);
    }
  }

  // Generate monthly performance report data
  async generateMonthlyPerformanceData(dateRange, filters) {
    try {
      const { startDate, endDate } = dateRange;
      
      let whereClause = `mk.year * 100 + mk.month >= $1 AND mk.year * 100 + mk.month <= $2`;
      const params = [
        moment(startDate).year() * 100 + moment(startDate).month() + 1,
        moment(endDate).year() * 100 + moment(endDate).month() + 1
      ];
      let paramIndex = 3;

      if (filters.channelIds && filters.channelIds.length > 0) {
        whereClause += ` AND mk.channel_id = ANY($${paramIndex}::int[])`;
        params.push(filters.channelIds);
        paramIndex++;
      }

      const query = `
        SELECT 
          mk.year,
          mk.month,
          mc.name as channel_name,
          mc.type as channel_type,
          mk.total_ad_spend,
          mk.total_registrations,
          mk.total_paid_conversions,
          mk.total_revenue,
          mk.customer_acquisition_cost,
          mk.registration_rate,
          mk.payment_conversion_rate,
          mk.roi,
          mk.month_over_month_growth,
          mk.quality_score
        FROM monthly_kpis mk
        JOIN marketing_channels mc ON mk.channel_id = mc.id
        WHERE ${whereClause}
        ORDER BY mk.year DESC, mk.month DESC, mc.name
      `;

      const result = await db.query(query, params);
      
      return {
        reportTitle: 'Monthly Performance Analysis',
        generatedAt: new Date().toISOString(),
        period: dateRange,
        filters: filters,
        summary: await this.calculateMonthlySummary(result.rows),
        data: result.rows.map(row => ({
          period: `${row.year}-${row.month.toString().padStart(2, '0')}`,
          channelName: row.channel_name,
          channelType: row.channel_type,
          totalSpend: parseFloat(row.total_ad_spend) || 0,
          registrations: parseInt(row.total_registrations) || 0,
          conversions: parseInt(row.total_paid_conversions) || 0,
          revenue: parseFloat(row.total_revenue) || 0,
          cac: parseFloat(row.customer_acquisition_cost) || 0,
          registrationRate: `${(parseFloat(row.registration_rate) * 100 || 0).toFixed(2)}%`,
          conversionRate: `${(parseFloat(row.payment_conversion_rate) * 100 || 0).toFixed(2)}%`,
          roi: `${(parseFloat(row.roi) * 100 || 0).toFixed(1)}%`,
          momGrowth: row.month_over_month_growth,
          qualityScore: parseFloat(row.quality_score) || 1.0
        }))
      };

    } catch (error) {
      logger.error('Error generating monthly performance data:', error);
      throw error;
    }
  }

  // Generate channel comparison report data
  async generateChannelComparisonData(dateRange, filters) {
    try {
      const { startDate, endDate } = dateRange;
      
      let whereClause = `dk.analysis_date >= $1 AND dk.analysis_date <= $2`;
      const params = [startDate, endDate];
      let paramIndex = 3;

      if (filters.channelIds && filters.channelIds.length > 0) {
        whereClause += ` AND dk.channel_id = ANY($${paramIndex}::int[])`;
        params.push(filters.channelIds);
        paramIndex++;
      }

      const query = `
        SELECT 
          mc.name as channel_name,
          mc.type as channel_type,
          AVG(dk.roi) as avg_roi,
          AVG(dk.customer_acquisition_cost) as avg_cac,
          SUM(dk.total_ad_spend) as total_spend,
          SUM(dk.total_registrations) as total_registrations,
          SUM(dk.total_paid_conversions) as total_conversions,
          SUM(dk.total_revenue) as total_revenue,
          AVG(dk.registration_rate) as avg_registration_rate,
          AVG(dk.payment_conversion_rate) as avg_conversion_rate,
          COUNT(DISTINCT dk.analysis_date) as active_days,
          STDDEV(dk.roi) as roi_consistency
        FROM daily_kpis dk
        JOIN marketing_channels mc ON dk.channel_id = mc.id
        WHERE ${whereClause}
        GROUP BY mc.id, mc.name, mc.type
        ORDER BY AVG(dk.roi) DESC
      `;

      const result = await db.query(query, params);
      
      return {
        reportTitle: 'Channel Performance Comparison',
        generatedAt: new Date().toISOString(),
        period: dateRange,
        filters: filters,
        summary: await this.calculateChannelComparisonSummary(result.rows),
        data: result.rows.map((row, index) => ({
          ranking: index + 1,
          channelName: row.channel_name,
          channelType: row.channel_type,
          avgROI: `${(parseFloat(row.avg_roi) * 100 || 0).toFixed(1)}%`,
          avgCAC: `$${parseFloat(row.avg_cac).toFixed(2)}`,
          totalSpend: `$${parseFloat(row.total_spend).toLocaleString()}`,
          registrations: parseInt(row.total_registrations) || 0,
          conversions: parseInt(row.total_conversions) || 0,
          revenue: `$${parseFloat(row.total_revenue).toLocaleString()}`,
          registrationRate: `${(parseFloat(row.avg_registration_rate) * 100 || 0).toFixed(2)}%`,
          conversionRate: `${(parseFloat(row.avg_conversion_rate) * 100 || 0).toFixed(2)}%`,
          activeDays: parseInt(row.active_days) || 0,
          consistency: parseFloat(row.roi_consistency) < 0.3 ? 'High' : 
                      parseFloat(row.roi_consistency) < 0.6 ? 'Medium' : 'Low'
        }))
      };

    } catch (error) {
      logger.error('Error generating channel comparison data:', error);
      throw error;
    }
  }

  // Generate KPI dashboard report data
  async generateKPIDashboardData(dateRange, filters) {
    try {
      const { startDate, endDate } = dateRange;
      
      // Get overall KPIs
      const kpiQuery = `
        SELECT 
          SUM(total_ad_spend) as total_investment,
          SUM(total_registrations) as total_registrations,
          SUM(total_paid_conversions) as total_conversions,
          SUM(total_revenue) as total_revenue,
          AVG(customer_acquisition_cost) as avg_cac,
          AVG(roi) as avg_roi,
          AVG(registration_rate) as avg_registration_rate,
          AVG(payment_conversion_rate) as avg_conversion_rate,
          COUNT(DISTINCT analysis_date) as reporting_days
        FROM daily_kpis
        WHERE analysis_date >= $1 AND analysis_date <= $2
      `;

      const kpiResult = await db.query(kpiQuery, [startDate, endDate]);
      const overallKPIs = kpiResult.rows[0];

      // Get daily trends
      const trendQuery = `
        SELECT 
          analysis_date,
          SUM(total_ad_spend) as daily_spend,
          SUM(total_registrations) as daily_registrations,
          SUM(total_paid_conversions) as daily_conversions,
          AVG(roi) as daily_roi
        FROM daily_kpis
        WHERE analysis_date >= $1 AND analysis_date <= $2
        GROUP BY analysis_date
        ORDER BY analysis_date
      `;

      const trendResult = await db.query(trendQuery, [startDate, endDate]);

      return {
        reportTitle: 'Marketing KPI Dashboard',
        generatedAt: new Date().toISOString(),
        period: dateRange,
        filters: filters,
        overallMetrics: {
          totalInvestment: `$${parseFloat(overallKPIs.total_investment || 0).toLocaleString()}`,
          totalRegistrations: parseInt(overallKPIs.total_registrations) || 0,
          totalConversions: parseInt(overallKPIs.total_conversions) || 0,
          totalRevenue: `$${parseFloat(overallKPIs.total_revenue || 0).toLocaleString()}`,
          averageCAC: `$${parseFloat(overallKPIs.avg_cac || 0).toFixed(2)}`,
          averageROI: `${(parseFloat(overallKPIs.avg_roi) * 100 || 0).toFixed(1)}%`,
          registrationRate: `${(parseFloat(overallKPIs.avg_registration_rate) * 100 || 0).toFixed(2)}%`,
          conversionRate: `${(parseFloat(overallKPIs.avg_conversion_rate) * 100 || 0).toFixed(2)}%`,
          reportingDays: parseInt(overallKPIs.reporting_days) || 0
        },
        dailyTrends: trendResult.rows.map(row => ({
          date: row.analysis_date,
          spend: parseFloat(row.daily_spend) || 0,
          registrations: parseInt(row.daily_registrations) || 0,
          conversions: parseInt(row.daily_conversions) || 0,
          roi: `${(parseFloat(row.daily_roi) * 100 || 0).toFixed(1)}%`
        }))
      };

    } catch (error) {
      logger.error('Error generating KPI dashboard data:', error);
      throw error;
    }
  }

  // Generate alert summary data
  async generateAlertSummaryData(dateRange, filters) {
    try {
      const { startDate, endDate } = dateRange;
      
      const query = `
        SELECT 
          an.*,
          mc.name as channel_name,
          c.name as campaign_name
        FROM alert_notifications an
        LEFT JOIN marketing_channels mc ON an.channel_id = mc.id
        LEFT JOIN campaigns c ON an.campaign_id = c.id
        WHERE an.created_at >= $1 AND an.created_at <= $2
        ORDER BY an.created_at DESC
      `;

      const result = await db.query(query, [startDate, endDate]);
      
      return {
        reportTitle: 'Alert Summary Report',
        generatedAt: new Date().toISOString(),
        period: dateRange,
        filters: filters,
        summary: this.calculateAlertSummary(result.rows),
        alerts: result.rows.map(row => ({
          id: row.id,
          channelName: row.channel_name || 'Unknown',
          campaignName: row.campaign_name || 'N/A',
          alertType: row.alert_type,
          severity: row.severity,
          metricName: row.metric_name,
          message: row.message,
          recommendation: row.recommendation,
          status: row.status,
          createdAt: moment(row.created_at).format('YYYY-MM-DD HH:mm:ss'),
          acknowledgedAt: row.acknowledged_at ? 
            moment(row.acknowledged_at).format('YYYY-MM-DD HH:mm:ss') : null
        }))
      };

    } catch (error) {
      logger.error('Error generating alert summary data:', error);
      throw error;
    }
  }

  // Export data to specified format
  async exportData(data, format, reportType, reportId) {
    const timestamp = moment().format('YYYY-MM-DD_HH-mm-ss');
    const fileName = `${reportType}_${timestamp}.${format}`;
    const filePath = path.join(this.reportsDir, fileName);

    try {
      switch (format.toLowerCase()) {
        case 'csv':
          await this.exportToCSV(data, filePath);
          break;
        
        case 'json':
          await this.exportToJSON(data, filePath);
          break;
        
        // Future implementations
        // case 'pdf':
        //   await this.exportToPDF(data, filePath);
        //   break;
        
        // case 'excel':
        //   await this.exportToExcel(data, filePath);
        //   break;
        
        default:
          throw new Error(`Export format not implemented: ${format}`);
      }

      const stats = await fs.stat(filePath);
      
      return {
        filePath,
        fileName,
        fileSize: stats.size
      };

    } catch (error) {
      logger.error('Error exporting data:', error);
      throw error;
    }
  }

  // Export to CSV format
  async exportToCSV(data, filePath) {
    try {
      let csvContent = '';
      
      // Add report header information
      csvContent += `Report Title: ${data.reportTitle}\n`;
      csvContent += `Generated At: ${data.generatedAt}\n`;
      csvContent += `Period: ${data.period.startDate} to ${data.period.endDate}\n`;
      csvContent += '\n';

      // Add summary if available
      if (data.summary) {
        csvContent += 'SUMMARY\n';
        Object.entries(data.summary).forEach(([key, value]) => {
          csvContent += `${key}: ${value}\n`;
        });
        csvContent += '\n';
      }

      // Add main data
      if (data.data && data.data.length > 0) {
        csvContent += 'DETAILED DATA\n';
        
        // Headers
        const headers = Object.keys(data.data[0]);
        csvContent += headers.join(',') + '\n';
        
        // Data rows
        data.data.forEach(row => {
          const values = headers.map(header => {
            const value = row[header];
            // Escape commas and quotes in CSV
            if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
              return `"${value.replace(/"/g, '""')}"`;
            }
            return value;
          });
          csvContent += values.join(',') + '\n';
        });
      }

      await fs.writeFile(filePath, csvContent, 'utf8');
      logger.info(`CSV export completed: ${filePath}`);

    } catch (error) {
      logger.error('Error exporting to CSV:', error);
      throw error;
    }
  }

  // Export to JSON format
  async exportToJSON(data, filePath) {
    try {
      const jsonContent = JSON.stringify(data, null, 2);
      await fs.writeFile(filePath, jsonContent, 'utf8');
      logger.info(`JSON export completed: ${filePath}`);
    } catch (error) {
      logger.error('Error exporting to JSON:', error);
      throw error;
    }
  }

  // Helper methods for calculations
  calculateMonthlySummary(data) {
    if (!data || data.length === 0) return {};

    const totalSpend = data.reduce((sum, row) => sum + (parseFloat(row.total_ad_spend) || 0), 0);
    const totalRevenue = data.reduce((sum, row) => sum + (parseFloat(row.total_revenue) || 0), 0);
    const totalRegistrations = data.reduce((sum, row) => sum + (parseInt(row.total_registrations) || 0), 0);
    const totalConversions = data.reduce((sum, row) => sum + (parseInt(row.total_paid_conversions) || 0), 0);

    return {
      totalSpend: `$${totalSpend.toLocaleString()}`,
      totalRevenue: `$${totalRevenue.toLocaleString()}`,
      totalRegistrations: totalRegistrations,
      totalConversions: totalConversions,
      overallROI: totalSpend > 0 ? `${((totalRevenue - totalSpend) / totalSpend * 100).toFixed(1)}%` : '0%',
      averageCAC: totalRegistrations > 0 ? `$${(totalSpend / totalRegistrations).toFixed(2)}` : '$0',
      conversionRate: totalRegistrations > 0 ? `${(totalConversions / totalRegistrations * 100).toFixed(2)}%` : '0%'
    };
  }

  calculateChannelComparisonSummary(data) {
    if (!data || data.length === 0) return {};

    const bestROI = data[0]; // Already sorted by ROI desc
    const totalChannels = data.length;
    const avgROI = data.reduce((sum, row) => sum + (parseFloat(row.avg_roi) || 0), 0) / totalChannels;

    return {
      totalChannelsAnalyzed: totalChannels,
      bestPerformingChannel: bestROI.channel_name,
      bestROI: `${(parseFloat(bestROI.avg_roi) * 100).toFixed(1)}%`,
      averageROI: `${(avgROI * 100).toFixed(1)}%`,
      recommendedAction: parseFloat(bestROI.avg_roi) > avgROI * 1.5 ? 
        `Consider increasing investment in ${bestROI.channel_name}` : 
        'Performance is relatively balanced across channels'
    };
  }

  calculateAlertSummary(alerts) {
    const total = alerts.length;
    const bySeverity = alerts.reduce((acc, alert) => {
      acc[alert.severity] = (acc[alert.severity] || 0) + 1;
      return acc;
    }, {});

    const active = alerts.filter(a => a.status === 'active').length;
    
    return {
      totalAlerts: total,
      activeAlerts: active,
      criticalAlerts: bySeverity.critical || 0,
      highPriorityAlerts: bySeverity.high || 0,
      mediumPriorityAlerts: bySeverity.medium || 0,
      lowPriorityAlerts: bySeverity.low || 0,
      acknowledgedAlerts: alerts.filter(a => a.status === 'acknowledged').length,
      resolvedAlerts: alerts.filter(a => a.status === 'resolved').length
    };
  }

  // Database operations
  async createReportRecord(metadata) {
    try {
      const query = `
        INSERT INTO report_exports (
          report_type, format, date_range, filters, status, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;

      const result = await db.query(query, [
        metadata.report_type,
        metadata.format,
        JSON.stringify(metadata.date_range),
        JSON.stringify(metadata.filters),
        metadata.status,
        metadata.created_by
      ]);

      return result.rows[0];

    } catch (error) {
      logger.error('Error creating report record:', error);
      throw error;
    }
  }

  async updateReportRecord(reportId, updates) {
    try {
      const setClause = Object.keys(updates).map((key, index) => `${key} = $${index + 2}`).join(', ');
      const values = [reportId, ...Object.values(updates)];

      const query = `UPDATE report_exports SET ${setClause} WHERE id = $1 RETURNING *`;
      const result = await db.query(query, values);

      return result.rows[0];

    } catch (error) {
      logger.error('Error updating report record:', error);
      throw error;
    }
  }

  // Get report download info
  async getReportDownloadInfo(reportId) {
    try {
      const query = `SELECT * FROM report_exports WHERE id = $1`;
      const result = await db.query(query, [reportId]);

      if (result.rows.length === 0) {
        throw new Error('Report not found');
      }

      const report = result.rows[0];
      
      if (report.status !== 'completed') {
        throw new Error(`Report is not ready for download. Status: ${report.status}`);
      }

      // Update download count
      await db.query(
        'UPDATE report_exports SET downloaded_count = downloaded_count + 1, last_downloaded_at = CURRENT_TIMESTAMP WHERE id = $1',
        [reportId]
      );

      return {
        filePath: report.file_path,
        fileName: path.basename(report.file_path),
        fileSize: report.file_size,
        reportType: report.report_type,
        format: report.format,
        generatedAt: report.created_at
      };

    } catch (error) {
      logger.error('Error getting report download info:', error);
      throw error;
    }
  }

  // Get default date range (last 30 days)
  getDefaultDateRange() {
    const endDate = moment();
    const startDate = moment().subtract(30, 'days');
    
    return {
      startDate: startDate.format('YYYY-MM-DD'),
      endDate: endDate.format('YYYY-MM-DD')
    };
  }

  // Cleanup old reports
  async cleanupOldReports(days = 30) {
    try {
      // Get old report files
      const query = `
        SELECT file_path 
        FROM report_exports 
        WHERE created_at < NOW() - INTERVAL '${days} days' 
          AND status = 'completed'
          AND file_path IS NOT NULL
      `;

      const result = await db.query(query);
      
      // Delete files
      let deletedCount = 0;
      for (const row of result.rows) {
        try {
          await fs.unlink(row.file_path);
          deletedCount++;
        } catch (error) {
          logger.warn(`Could not delete report file: ${row.file_path}`, error);
        }
      }

      // Delete database records
      const deleteQuery = `
        DELETE FROM report_exports 
        WHERE created_at < NOW() - INTERVAL '${days} days'
      `;
      const deleteResult = await db.query(deleteQuery);

      logger.info(`Cleaned up ${deletedCount} report files and ${deleteResult.rowCount} database records older than ${days} days`);

      return {
        filesDeleted: deletedCount,
        recordsDeleted: deleteResult.rowCount
      };

    } catch (error) {
      logger.error('Error during report cleanup:', error);
      throw error;
    }
  }

  // Generate campaign summary data (placeholder for future implementation)
  async generateCampaignSummaryData(dateRange, filters) {
    // Implementation would be similar to other report types
    return {
      reportTitle: 'Campaign Summary Report',
      generatedAt: new Date().toISOString(),
      period: dateRange,
      data: []
    };
  }

  // Generate funnel analysis data (placeholder for future implementation)
  async generateFunnelAnalysisData(dateRange, filters) {
    // Implementation would integrate with existing funnel analysis service
    return {
      reportTitle: 'Funnel Analysis Report',
      generatedAt: new Date().toISOString(),
      period: dateRange,
      data: []
    };
  }
}

module.exports = ReportExportService;