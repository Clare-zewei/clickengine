const db = require('../../config/database');

class ConversionPath {
  // Create new conversion path record
  static async create(data) {
    const query = `
      INSERT INTO conversion_paths (
        user_id, session_id, ga_client_id, campaign_id, path_sequence,
        event_type, event_name, event_timestamp, time_from_previous_event,
        utm_source, utm_medium, utm_campaign, page_path, event_value,
        event_properties, is_conversion, conversion_type
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING *
    `;
    
    const values = [
      data.user_id,
      data.session_id,
      data.ga_client_id,
      data.campaign_id,
      data.path_sequence,
      data.event_type,
      data.event_name,
      data.event_timestamp,
      data.time_from_previous_event,
      data.utm_source,
      data.utm_medium,
      data.utm_campaign,
      data.page_path,
      data.event_value,
      data.event_properties ? JSON.stringify(data.event_properties) : null,
      data.is_conversion || false,
      data.conversion_type
    ];
    
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Get conversion path for a specific user
  static async getUserPath(userId, ga4AccountId = null, days = 30) {
    let query = `
      SELECT cp.*, c.campaign_name, mc.name as channel_name
      FROM conversion_paths cp
      LEFT JOIN campaigns c ON cp.campaign_id = c.id
      LEFT JOIN marketing_channels mc ON c.channel_id = mc.id
      WHERE cp.user_id = $1
      AND cp.event_timestamp >= NOW() - INTERVAL '${days} days'
    `;
    
    const queryParams = [userId];
    
    if (ga4AccountId) {
      query += ` AND cp.campaign_id IN (
        SELECT DISTINCT campaign_id FROM utm_campaign_mapping ucm
        JOIN ga4_events ge ON ge.utm_campaign = ucm.utm_campaign
        WHERE ge.ga4_account_id = $2
      )`;
      queryParams.push(ga4AccountId);
    }
    
    query += ` ORDER BY cp.event_timestamp ASC, cp.path_sequence ASC`;
    
    const result = await db.query(query, queryParams);
    return result.rows;
  }

  // Get conversion paths by campaign
  static async getByCampaign(campaignId, days = 30) {
    const query = `
      SELECT cp.*, c.campaign_name, mc.name as channel_name
      FROM conversion_paths cp
      LEFT JOIN campaigns c ON cp.campaign_id = c.id
      LEFT JOIN marketing_channels mc ON c.channel_id = mc.id
      WHERE cp.campaign_id = $1
      AND cp.event_timestamp >= NOW() - INTERVAL '${days} days'
      ORDER BY cp.user_id, cp.event_timestamp ASC, cp.path_sequence ASC
    `;
    const result = await db.query(query, [campaignId]);
    return result.rows;
  }

  // Get conversion funnel analysis
  static async getConversionFunnel(campaignId = null, days = 30) {
    let query = `
      SELECT 
        event_name,
        event_type,
        COUNT(DISTINCT user_id) as unique_users,
        COUNT(*) as total_events,
        AVG(path_sequence) as avg_step_in_journey,
        SUM(CASE WHEN is_conversion THEN 1 ELSE 0 END) as conversions
      FROM conversion_paths
      WHERE event_timestamp >= NOW() - INTERVAL '${days} days'
    `;
    
    const queryParams = [];
    if (campaignId) {
      query += ` AND campaign_id = $1`;
      queryParams.push(campaignId);
    }
    
    query += `
      GROUP BY event_name, event_type
      ORDER BY unique_users DESC
    `;
    
    const result = await db.query(query, queryParams);
    return result.rows;
  }

  // Get user journey patterns
  static async getUserJourneyPatterns(campaignId = null, days = 30) {
    let query = `
      WITH user_journeys AS (
        SELECT 
          user_id,
          STRING_AGG(event_name ORDER BY path_sequence) as journey_pattern,
          COUNT(*) as journey_length,
          MAX(CASE WHEN is_conversion THEN 1 ELSE 0 END) as converted,
          MIN(event_timestamp) as journey_start,
          MAX(event_timestamp) as journey_end
        FROM conversion_paths
        WHERE event_timestamp >= NOW() - INTERVAL '${days} days'
    `;
    
    const queryParams = [];
    if (campaignId) {
      query += ` AND campaign_id = $1`;
      queryParams.push(campaignId);
    }
    
    query += `
        GROUP BY user_id
      )
      SELECT 
        journey_pattern,
        COUNT(*) as pattern_frequency,
        AVG(journey_length) as avg_journey_length,
        SUM(converted) as total_conversions,
        ROUND(SUM(converted)::DECIMAL / COUNT(*) * 100, 2) as conversion_rate,
        AVG(EXTRACT(EPOCH FROM (journey_end - journey_start))/3600) as avg_journey_hours
      FROM user_journeys
      GROUP BY journey_pattern
      HAVING COUNT(*) >= 2  -- Only show patterns with at least 2 users
      ORDER BY pattern_frequency DESC, conversion_rate DESC
      LIMIT 20
    `;
    
    const result = await db.query(query, queryParams);
    return result.rows;
  }

  // Get attribution analysis
  static async getAttributionAnalysis(days = 30) {
    const query = `
      WITH first_touch AS (
        SELECT DISTINCT ON (user_id)
          user_id,
          utm_source as first_source,
          utm_medium as first_medium,
          utm_campaign as first_campaign,
          event_timestamp as first_touch_time
        FROM conversion_paths
        WHERE utm_source IS NOT NULL
        AND event_timestamp >= NOW() - INTERVAL '${days} days'
        ORDER BY user_id, event_timestamp ASC
      ),
      last_touch AS (
        SELECT DISTINCT ON (user_id)
          user_id,
          utm_source as last_source,
          utm_medium as last_medium,
          utm_campaign as last_campaign,
          event_timestamp as last_touch_time
        FROM conversion_paths
        WHERE utm_source IS NOT NULL
        AND event_timestamp >= NOW() - INTERVAL '${days} days'
        AND is_conversion = true
        ORDER BY user_id, event_timestamp DESC
      ),
      conversions AS (
        SELECT user_id, conversion_type
        FROM conversion_paths
        WHERE is_conversion = true
        AND event_timestamp >= NOW() - INTERVAL '${days} days'
      )
      SELECT 
        ft.first_source,
        ft.first_campaign,
        lt.last_source,
        lt.last_campaign,
        c.conversion_type,
        COUNT(*) as conversion_count
      FROM conversions c
      JOIN first_touch ft ON c.user_id = ft.user_id
      LEFT JOIN last_touch lt ON c.user_id = lt.user_id
      GROUP BY ft.first_source, ft.first_campaign, lt.last_source, lt.last_campaign, c.conversion_type
      ORDER BY conversion_count DESC
    `;
    
    const result = await db.query(query);
    return result.rows;
  }

  // Get time to conversion analysis
  static async getTimeToConversion(campaignId = null, days = 30) {
    let query = `
      WITH user_conversions AS (
        SELECT 
          user_id,
          MIN(event_timestamp) as first_touch,
          MAX(CASE WHEN is_conversion THEN event_timestamp END) as conversion_time,
          conversion_type
        FROM conversion_paths
        WHERE event_timestamp >= NOW() - INTERVAL '${days} days'
    `;
    
    const queryParams = [];
    if (campaignId) {
      query += ` AND campaign_id = $1`;
      queryParams.push(campaignId);
    }
    
    query += `
        GROUP BY user_id, conversion_type
        HAVING MAX(CASE WHEN is_conversion THEN 1 ELSE 0 END) = 1
      )
      SELECT 
        conversion_type,
        COUNT(*) as total_conversions,
        AVG(EXTRACT(EPOCH FROM (conversion_time - first_touch))/3600) as avg_hours_to_convert,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (conversion_time - first_touch))/3600) as median_hours_to_convert,
        MIN(EXTRACT(EPOCH FROM (conversion_time - first_touch))/3600) as min_hours_to_convert,
        MAX(EXTRACT(EPOCH FROM (conversion_time - first_touch))/3600) as max_hours_to_convert
      FROM user_conversions
      WHERE conversion_time IS NOT NULL
      GROUP BY conversion_type
      ORDER BY total_conversions DESC
    `;
    
    const result = await db.query(query, queryParams);
    return result.rows;
  }

  // Get conversion path touchpoints
  static async getPathTouchpoints(days = 30) {
    const query = `
      SELECT 
        path_sequence,
        event_name,
        event_type,
        COUNT(DISTINCT user_id) as users_at_step,
        COUNT(*) as total_events,
        ROUND(AVG(EXTRACT(EPOCH FROM time_from_previous_event)/60), 2) as avg_minutes_from_previous,
        SUM(CASE WHEN is_conversion THEN 1 ELSE 0 END) as conversions_at_step
      FROM conversion_paths
      WHERE event_timestamp >= NOW() - INTERVAL '${days} days'
      AND path_sequence <= 10  -- Focus on first 10 steps
      GROUP BY path_sequence, event_name, event_type
      ORDER BY path_sequence, users_at_step DESC
    `;
    
    const result = await db.query(query);
    return result.rows;
  }

  // Get most common conversion paths
  static async getCommonConversionPaths(limit = 10, days = 30) {
    const query = `
      WITH conversion_journeys AS (
        SELECT 
          user_id,
          STRING_AGG(
            event_name || ' (' || EXTRACT(EPOCH FROM time_from_previous_event)/60 || 'm)'
            ORDER BY path_sequence
          ) as full_journey
        FROM conversion_paths
        WHERE event_timestamp >= NOW() - INTERVAL '${days} days'
        AND user_id IN (
          SELECT user_id 
          FROM conversion_paths 
          WHERE is_conversion = true 
          AND event_timestamp >= NOW() - INTERVAL '${days} days'
        )
        GROUP BY user_id
      )
      SELECT 
        full_journey,
        COUNT(*) as frequency,
        ROUND(COUNT(*)::DECIMAL / SUM(COUNT(*)) OVER () * 100, 2) as percentage
      FROM conversion_journeys
      GROUP BY full_journey
      ORDER BY frequency DESC
      LIMIT $1
    `;
    
    const result = await db.query(query, [limit]);
    return result.rows;
  }

  // Clean up old conversion paths
  static async deleteOldPaths(days = 90) {
    const query = `
      DELETE FROM conversion_paths
      WHERE event_timestamp < NOW() - INTERVAL '${days} days'
    `;
    const result = await db.query(query);
    return result.rowCount;
  }
}

module.exports = ConversionPath;