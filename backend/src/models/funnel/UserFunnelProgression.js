const db = require('../../config/database');

class UserFunnelProgression {
  static async findByUserId(userId) {
    const query = `
      SELECT ufp.*, fc.funnel_name, mc.name as channel_name
      FROM user_funnel_progression ufp
      JOIN funnel_configs fc ON ufp.funnel_config_id = fc.id
      LEFT JOIN marketing_channels mc ON ufp.channel_id = mc.id
      WHERE ufp.user_id = $1
      ORDER BY ufp.first_step_timestamp DESC
    `;
    const result = await db.query(query, [userId]);
    return result.rows.map(this.formatProgressionData);
  }

  static async findByFunnel(funnelConfigId, options = {}) {
    const { channelId, campaignId, startDate, endDate, isConverted, limit = 1000 } = options;
    
    let whereClause = 'ufp.funnel_config_id = $1';
    const values = [funnelConfigId];
    let valueIndex = 2;

    if (channelId) {
      whereClause += ` AND ufp.channel_id = $${valueIndex}`;
      values.push(channelId);
      valueIndex++;
    }

    if (campaignId) {
      whereClause += ` AND ufp.campaign_id = $${valueIndex}`;
      values.push(campaignId);
      valueIndex++;
    }

    if (startDate) {
      whereClause += ` AND ufp.first_step_timestamp >= $${valueIndex}`;
      values.push(startDate);
      valueIndex++;
    }

    if (endDate) {
      whereClause += ` AND ufp.first_step_timestamp <= $${valueIndex}`;
      values.push(endDate);
      valueIndex++;
    }

    if (isConverted !== undefined) {
      whereClause += ` AND ufp.is_converted = $${valueIndex}`;
      values.push(isConverted);
      valueIndex++;
    }

    const query = `
      SELECT ufp.*, fc.funnel_name, mc.name as channel_name, c.name as campaign_name
      FROM user_funnel_progression ufp
      JOIN funnel_configs fc ON ufp.funnel_config_id = fc.id
      LEFT JOIN marketing_channels mc ON ufp.channel_id = mc.id
      LEFT JOIN campaigns c ON ufp.campaign_id = c.id
      WHERE ${whereClause}
      ORDER BY ufp.first_step_timestamp DESC
      LIMIT $${valueIndex}
    `;
    values.push(limit);

    const result = await db.query(query, values);
    return result.rows.map(this.formatProgressionData);
  }

  static async create(data) {
    const query = `
      INSERT INTO user_funnel_progression 
      (user_id, funnel_config_id, channel_id, campaign_id, progression_data, 
       current_step, max_step_reached, first_step_timestamp, last_activity_timestamp)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      data.user_id,
      data.funnel_config_id,
      data.channel_id || null,
      data.campaign_id || null,
      JSON.stringify(data.progression_data),
      data.current_step,
      data.max_step_reached,
      data.first_step_timestamp,
      data.last_activity_timestamp
    ];

    const result = await db.query(query, values);
    return this.formatProgressionData(result.rows[0]);
  }

  static async update(id, data) {
    const fields = [];
    const values = [];
    let valueIndex = 1;

    if (data.progression_data) {
      fields.push(`progression_data = $${valueIndex}`);
      values.push(JSON.stringify(data.progression_data));
      valueIndex++;
    }

    if (data.current_step !== undefined) {
      fields.push(`current_step = $${valueIndex}`);
      values.push(data.current_step);
      valueIndex++;
    }

    if (data.max_step_reached !== undefined) {
      fields.push(`max_step_reached = $${valueIndex}`);
      values.push(data.max_step_reached);
      valueIndex++;
    }

    if (data.is_converted !== undefined) {
      fields.push(`is_converted = $${valueIndex}`);
      values.push(data.is_converted);
      valueIndex++;
    }

    if (data.conversion_timestamp) {
      fields.push(`conversion_timestamp = $${valueIndex}`);
      values.push(data.conversion_timestamp);
      valueIndex++;
    }

    if (data.last_activity_timestamp) {
      fields.push(`last_activity_timestamp = $${valueIndex}`);
      values.push(data.last_activity_timestamp);
      valueIndex++;
    }

    if (data.time_to_conversion) {
      fields.push(`time_to_conversion = $${valueIndex}`);
      values.push(data.time_to_conversion);
      valueIndex++;
    }

    if (data.drop_off_step !== undefined) {
      fields.push(`drop_off_step = $${valueIndex}`);
      values.push(data.drop_off_step);
      valueIndex++;
    }

    if (fields.length === 0) {
      throw new Error('No fields to update');
    }

    const query = `
      UPDATE user_funnel_progression 
      SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $${valueIndex}
      RETURNING *
    `;
    values.push(id);

    const result = await db.query(query, values);
    return result.rows.length > 0 ? this.formatProgressionData(result.rows[0]) : null;
  }

  static async upsertProgression(userId, funnelConfigId, progressionUpdate) {
    const existingQuery = `
      SELECT * FROM user_funnel_progression 
      WHERE user_id = $1 AND funnel_config_id = $2
      ORDER BY created_at DESC
      LIMIT 1
    `;
    const existingResult = await db.query(existingQuery, [userId, funnelConfigId]);

    if (existingResult.rows.length > 0) {
      const existing = existingResult.rows[0];
      const updatedProgressionData = {
        ...existing.progression_data,
        ...progressionUpdate.progression_data
      };

      return this.update(existing.id, {
        ...progressionUpdate,
        progression_data: updatedProgressionData,
        max_step_reached: Math.max(existing.max_step_reached, progressionUpdate.max_step_reached || 0),
        current_step: progressionUpdate.current_step || existing.current_step
      });
    } else {
      return this.create({
        user_id: userId,
        funnel_config_id: funnelConfigId,
        ...progressionUpdate
      });
    }
  }

  static async getDropOffAnalysis(funnelConfigId, options = {}) {
    const { channelId, campaignId, startDate, endDate } = options;
    
    let whereClause = 'funnel_config_id = $1 AND drop_off_step IS NOT NULL';
    const values = [funnelConfigId];
    let valueIndex = 2;

    if (channelId) {
      whereClause += ` AND channel_id = $${valueIndex}`;
      values.push(channelId);
      valueIndex++;
    }

    if (campaignId) {
      whereClause += ` AND campaign_id = $${valueIndex}`;
      values.push(campaignId);
      valueIndex++;
    }

    if (startDate) {
      whereClause += ` AND first_step_timestamp >= $${valueIndex}`;
      values.push(startDate);
      valueIndex++;
    }

    if (endDate) {
      whereClause += ` AND first_step_timestamp <= $${valueIndex}`;
      values.push(endDate);
      valueIndex++;
    }

    const query = `
      SELECT 
        drop_off_step,
        COUNT(*) as drop_off_count,
        ROUND(COUNT(*)::DECIMAL / SUM(COUNT(*)) OVER() * 100, 2) as drop_off_percentage
      FROM user_funnel_progression
      WHERE ${whereClause}
      GROUP BY drop_off_step
      ORDER BY drop_off_step
    `;

    const result = await db.query(query, values);
    return result.rows.map(row => ({
      ...row,
      drop_off_count: parseInt(row.drop_off_count),
      drop_off_percentage: parseFloat(row.drop_off_percentage)
    }));
  }

  static async getConversionTimeAnalysis(funnelConfigId, options = {}) {
    const { channelId, campaignId, startDate, endDate } = options;
    
    let whereClause = 'funnel_config_id = $1 AND is_converted = true AND time_to_conversion IS NOT NULL';
    const values = [funnelConfigId];
    let valueIndex = 2;

    if (channelId) {
      whereClause += ` AND channel_id = $${valueIndex}`;
      values.push(channelId);
      valueIndex++;
    }

    if (campaignId) {
      whereClause += ` AND campaign_id = $${valueIndex}`;
      values.push(campaignId);
      valueIndex++;
    }

    if (startDate) {
      whereClause += ` AND first_step_timestamp >= $${valueIndex}`;
      values.push(startDate);
      valueIndex++;
    }

    if (endDate) {
      whereClause += ` AND first_step_timestamp <= $${valueIndex}`;
      values.push(endDate);
      valueIndex++;
    }

    const query = `
      SELECT 
        EXTRACT(EPOCH FROM time_to_conversion)/3600 as hours_to_conversion,
        COUNT(*) as user_count
      FROM user_funnel_progression
      WHERE ${whereClause}
      GROUP BY EXTRACT(EPOCH FROM time_to_conversion)/3600
      ORDER BY hours_to_conversion
    `;

    const result = await db.query(query, values);
    return result.rows.map(row => ({
      hours_to_conversion: parseFloat(row.hours_to_conversion),
      user_count: parseInt(row.user_count)
    }));
  }

  static formatProgressionData(row) {
    return {
      ...row,
      progression_data: typeof row.progression_data === 'string' 
        ? JSON.parse(row.progression_data) 
        : row.progression_data
    };
  }
}

module.exports = UserFunnelProgression;