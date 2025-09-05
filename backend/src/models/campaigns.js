const db = require('../config/database');

class Campaign {
  // Get all campaigns with channel information
  static async findAll(filters = {}) {
    let query = `
      SELECT c.*, mc.name as channel_name
      FROM campaigns c
      LEFT JOIN marketing_channels mc ON c.channel_id = mc.id
      WHERE 1=1
    `;
    const values = [];
    let paramCount = 0;

    if (filters.channel_id) {
      paramCount++;
      query += ` AND c.channel_id = $${paramCount}`;
      values.push(filters.channel_id);
    }

    if (filters.status) {
      paramCount++;
      query += ` AND c.status = $${paramCount}`;
      values.push(filters.status);
    }

    if (filters.search) {
      paramCount++;
      query += ` AND c.campaign_name ILIKE $${paramCount}`;
      values.push(`%${filters.search}%`);
    }

    query += ` ORDER BY c.created_at DESC`;

    const result = await db.query(query, values);
    return result.rows;
  }

  // Find campaign by ID
  static async findById(id) {
    const query = `
      SELECT c.*, mc.name as channel_name
      FROM campaigns c
      LEFT JOIN marketing_channels mc ON c.channel_id = mc.id
      WHERE c.id = $1
    `;
    const result = await db.query(query, [id]);
    return result.rows[0];
  }

  // Create new campaign
  static async create(data) {
    const query = `
      INSERT INTO campaigns (
        channel_id, campaign_name, budget, actual_ad_spend, external_costs,
        has_human_input, campaign_count, primary_goal, start_date, end_date, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;
    const values = [
      data.channel_id,
      data.campaign_name,
      data.budget,
      data.actual_ad_spend || 0,
      data.external_costs || 0,
      data.has_human_input || false,
      data.campaign_count || 1,
      data.primary_goal,
      data.start_date,
      data.end_date,
      data.status || 'draft'
    ];
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Update campaign
  static async update(id, data) {
    const query = `
      UPDATE campaigns 
      SET channel_id = $2, campaign_name = $3, budget = $4, actual_ad_spend = $5,
          external_costs = $6, has_human_input = $7, campaign_count = $8,
          primary_goal = $9, start_date = $10, end_date = $11, status = $12
      WHERE id = $1
      RETURNING *
    `;
    const values = [
      id,
      data.channel_id,
      data.campaign_name,
      data.budget,
      data.actual_ad_spend,
      data.external_costs,
      data.has_human_input,
      data.campaign_count,
      data.primary_goal,
      data.start_date,
      data.end_date,
      data.status
    ];
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Delete campaign
  static async delete(id) {
    const query = `DELETE FROM campaigns WHERE id = $1 RETURNING *`;
    const result = await db.query(query, [id]);
    return result.rows[0];
  }

  // Get campaign statistics
  static async getStats() {
    const query = `
      SELECT 
        COUNT(*) as total_campaigns,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_campaigns,
        SUM(budget) as total_budget,
        SUM(actual_ad_spend) as total_spent,
        AVG(budget) as avg_budget
      FROM campaigns
    `;
    const result = await db.query(query);
    return result.rows[0];
  }
}

module.exports = Campaign;