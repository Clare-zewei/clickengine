const db = require('../../config/database');

class GA4Event {
  // Create new GA4 event
  static async create(data) {
    const query = `
      INSERT INTO ga4_events (
        ga4_account_id, ga_client_id, user_id, session_id, event_name,
        event_category, event_action, event_label, event_value, event_timestamp,
        page_path, page_title, utm_source, utm_medium, utm_campaign,
        utm_content, utm_term, device_category, browser, operating_system,
        country, city, custom_parameters, ga4_raw_data
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
      RETURNING *
    `;
    
    const values = [
      data.ga4_account_id,
      data.ga_client_id,
      data.user_id,
      data.session_id,
      data.event_name,
      data.event_category,
      data.event_action,
      data.event_label,
      data.event_value,
      data.event_timestamp,
      data.page_path,
      data.page_title,
      data.utm_source,
      data.utm_medium,
      data.utm_campaign,
      data.utm_content,
      data.utm_term,
      data.device_category,
      data.browser,
      data.operating_system,
      data.country,
      data.city,
      data.custom_parameters ? JSON.stringify(data.custom_parameters) : null,
      data.ga4_raw_data ? JSON.stringify(data.ga4_raw_data) : null
    ];
    
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Get events for a specific GA4 account
  static async findByAccount(ga4AccountId, limit = 1000, offset = 0) {
    const query = `
      SELECT * FROM ga4_events
      WHERE ga4_account_id = $1
      ORDER BY event_timestamp DESC
      LIMIT $2 OFFSET $3
    `;
    const result = await db.query(query, [ga4AccountId, limit, offset]);
    return result.rows;
  }

  // Get events by user ID
  static async findByUser(userId, ga4AccountId, days = 30) {
    const query = `
      SELECT * FROM ga4_events
      WHERE user_id = $1 AND ga4_account_id = $2
      AND event_timestamp >= NOW() - INTERVAL '${days} days'
      ORDER BY event_timestamp ASC
    `;
    const result = await db.query(query, [userId, ga4AccountId]);
    return result.rows;
  }

  // Get events by session
  static async findBySession(sessionId, ga4AccountId) {
    const query = `
      SELECT * FROM ga4_events
      WHERE session_id = $1 AND ga4_account_id = $2
      ORDER BY event_timestamp ASC
    `;
    const result = await db.query(query, [sessionId, ga4AccountId]);
    return result.rows;
  }

  // Get events for conversion path building
  static async getEventsForPathBuilding(ga4AccountId, startDate, endDate) {
    const query = `
      SELECT ga_client_id as user_id, event_name, event_timestamp, session_id,
             utm_source, utm_medium, utm_campaign, page_path, event_value,
             device_category, browser, country, city
      FROM ga4_events
      WHERE ga4_account_id = $1
      AND event_timestamp::date BETWEEN $2 AND $3
      AND ga_client_id IS NOT NULL
      ORDER BY ga_client_id, event_timestamp ASC
    `;
    
    const result = await db.query(query, [ga4AccountId, startDate, endDate]);
    
    // Group events by user
    const userEvents = {};
    result.rows.forEach(event => {
      if (!userEvents[event.user_id]) {
        userEvents[event.user_id] = [];
      }
      userEvents[event.user_id].push(event);
    });
    
    return userEvents;
  }

  // Get events by UTM campaign
  static async findByUTMCampaign(utmCampaign, ga4AccountId, days = 30) {
    const query = `
      SELECT * FROM ga4_events
      WHERE utm_campaign = $1 AND ga4_account_id = $2
      AND event_timestamp >= NOW() - INTERVAL '${days} days'
      ORDER BY event_timestamp DESC
    `;
    const result = await db.query(query, [utmCampaign, ga4AccountId]);
    return result.rows;
  }

  // Get event statistics
  static async getEventStats(ga4AccountId, days = 7) {
    const query = `
      SELECT 
        event_name,
        COUNT(*) as event_count,
        COUNT(DISTINCT ga_client_id) as unique_users,
        COUNT(DISTINCT session_id) as unique_sessions,
        AVG(event_value) as avg_event_value,
        SUM(event_value) as total_event_value
      FROM ga4_events
      WHERE ga4_account_id = $1
      AND event_timestamp >= NOW() - INTERVAL '${days} days'
      GROUP BY event_name
      ORDER BY event_count DESC
    `;
    const result = await db.query(query, [ga4AccountId]);
    return result.rows;
  }

  // Get top pages by events
  static async getTopPages(ga4AccountId, days = 7, limit = 10) {
    const query = `
      SELECT 
        page_path,
        page_title,
        COUNT(*) as event_count,
        COUNT(DISTINCT ga_client_id) as unique_users
      FROM ga4_events
      WHERE ga4_account_id = $1
      AND page_path IS NOT NULL
      AND event_timestamp >= NOW() - INTERVAL '${days} days'
      GROUP BY page_path, page_title
      ORDER BY event_count DESC
      LIMIT $2
    `;
    const result = await db.query(query, [ga4AccountId, limit]);
    return result.rows;
  }

  // Get traffic sources
  static async getTrafficSources(ga4AccountId, days = 7) {
    const query = `
      SELECT 
        utm_source,
        utm_medium,
        COUNT(*) as event_count,
        COUNT(DISTINCT ga_client_id) as unique_users,
        COUNT(DISTINCT utm_campaign) as campaigns
      FROM ga4_events
      WHERE ga4_account_id = $1
      AND utm_source IS NOT NULL
      AND event_timestamp >= NOW() - INTERVAL '${days} days'
      GROUP BY utm_source, utm_medium
      ORDER BY event_count DESC
    `;
    const result = await db.query(query, [ga4AccountId]);
    return result.rows;
  }

  // Get conversion events
  static async getConversionEvents(ga4AccountId, days = 30) {
    const conversionEvents = [
      'user_registration', 'first_login', 'trial_start', 'payment_completed'
    ];
    
    const query = `
      SELECT * FROM ga4_events
      WHERE ga4_account_id = $1
      AND event_name = ANY($2)
      AND event_timestamp >= NOW() - INTERVAL '${days} days'
      ORDER BY event_timestamp DESC
    `;
    const result = await db.query(query, [ga4AccountId, conversionEvents]);
    return result.rows;
  }

  // Delete events older than specified days
  static async deleteOldEvents(days = 90) {
    const query = `
      DELETE FROM ga4_events
      WHERE event_timestamp < NOW() - INTERVAL '${days} days'
    `;
    const result = await db.query(query);
    return result.rowCount;
  }

  // Get daily event counts for a date range
  static async getDailyEventCounts(ga4AccountId, startDate, endDate) {
    const query = `
      SELECT 
        DATE(event_timestamp) as event_date,
        COUNT(*) as total_events,
        COUNT(DISTINCT ga_client_id) as unique_users,
        COUNT(DISTINCT session_id) as unique_sessions
      FROM ga4_events
      WHERE ga4_account_id = $1
      AND event_timestamp::date BETWEEN $2 AND $3
      GROUP BY DATE(event_timestamp)
      ORDER BY event_date
    `;
    const result = await db.query(query, [ga4AccountId, startDate, endDate]);
    return result.rows;
  }

  // Find duplicate events (for data quality checks)
  static async findDuplicateEvents(ga4AccountId) {
    const query = `
      SELECT ga_client_id, session_id, event_name, event_timestamp, COUNT(*)
      FROM ga4_events
      WHERE ga4_account_id = $1
      GROUP BY ga_client_id, session_id, event_name, event_timestamp
      HAVING COUNT(*) > 1
      ORDER BY COUNT(*) DESC
    `;
    const result = await db.query(query, [ga4AccountId]);
    return result.rows;
  }
}

module.exports = GA4Event;