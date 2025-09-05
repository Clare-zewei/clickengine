const db = require('../../config/database');

class FunnelConfig {
  // Get all funnel configurations
  static async findAll() {
    const query = `
      SELECT id, funnel_name, description, steps, is_active, 
             created_by, created_at, updated_at
      FROM funnel_configs 
      WHERE is_active = true
      ORDER BY funnel_name ASC
    `;
    const result = await db.query(query);
    return result.rows.map(row => ({
      ...row,
      steps: typeof row.steps === 'string' ? JSON.parse(row.steps) : row.steps
    }));
  }

  // Get funnel config by ID
  static async findById(id) {
    const query = `
      SELECT id, funnel_name, description, steps, is_active,
             created_by, created_at, updated_at
      FROM funnel_configs 
      WHERE id = $1
    `;
    const result = await db.query(query, [id]);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      steps: typeof row.steps === 'string' ? JSON.parse(row.steps) : row.steps
    };
  }

  // Create new funnel configuration
  static async create(data) {
    const query = `
      INSERT INTO funnel_configs (funnel_name, description, steps, created_by)
      VALUES ($1, $2, $3, $4)
      RETURNING id, funnel_name, description, steps, is_active, created_at, updated_at
    `;
    
    const values = [
      data.funnel_name,
      data.description,
      JSON.stringify(data.steps),
      data.created_by || 'system'
    ];
    
    const result = await db.query(query, values);
    const row = result.rows[0];
    return {
      ...row,
      steps: typeof row.steps === 'string' ? JSON.parse(row.steps) : row.steps
    };
  }

  // Update funnel configuration
  static async update(id, data) {
    const query = `
      UPDATE funnel_configs 
      SET funnel_name = $2, description = $3, steps = $4, is_active = $5
      WHERE id = $1
      RETURNING id, funnel_name, description, steps, is_active, created_at, updated_at
    `;
    
    const values = [
      id,
      data.funnel_name,
      data.description,
      JSON.stringify(data.steps),
      data.is_active !== undefined ? data.is_active : true
    ];
    
    const result = await db.query(query, values);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      steps: typeof row.steps === 'string' ? JSON.parse(row.steps) : row.steps
    };
  }

  // Delete funnel configuration (soft delete)
  static async delete(id) {
    const query = `
      UPDATE funnel_configs 
      SET is_active = false
      WHERE id = $1
      RETURNING id, funnel_name
    `;
    const result = await db.query(query, [id]);
    return result.rows[0];
  }

  // Get funnel summary statistics
  static async getSummary(id) {
    const query = `
      SELECT 
        fc.funnel_name,
        fc.id as funnel_id,
        COUNT(DISTINCT ufp.user_id) as total_users,
        COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END) as converted_users,
        ROUND(
          COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END)::DECIMAL / 
          NULLIF(COUNT(DISTINCT ufp.user_id), 0) * 100, 2
        ) as overall_conversion_rate,
        AVG(EXTRACT(EPOCH FROM ufp.time_to_conversion)/3600)::DECIMAL(8,2) as avg_hours_to_conversion
      FROM funnel_configs fc
      LEFT JOIN user_funnel_progression ufp ON fc.id = ufp.funnel_config_id
        AND ufp.first_step_timestamp >= CURRENT_DATE - INTERVAL '30 days'
      WHERE fc.id = $1 AND fc.is_active = true
      GROUP BY fc.id, fc.funnel_name
    `;
    
    const result = await db.query(query, [id]);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      total_users: parseInt(row.total_users) || 0,
      converted_users: parseInt(row.converted_users) || 0,
      overall_conversion_rate: parseFloat(row.overall_conversion_rate) || 0,
      avg_hours_to_conversion: parseFloat(row.avg_hours_to_conversion) || null
    };
  }

  // Get all funnel summaries
  static async getAllSummaries() {
    const query = `
      SELECT 
        fc.funnel_name,
        fc.id as funnel_id,
        fc.description,
        COUNT(DISTINCT ufp.user_id) as total_users,
        COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END) as converted_users,
        ROUND(
          COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END)::DECIMAL / 
          NULLIF(COUNT(DISTINCT ufp.user_id), 0) * 100, 2
        ) as overall_conversion_rate
      FROM funnel_configs fc
      LEFT JOIN user_funnel_progression ufp ON fc.id = ufp.funnel_config_id
        AND ufp.first_step_timestamp >= CURRENT_DATE - INTERVAL '30 days'
      WHERE fc.is_active = true
      GROUP BY fc.id, fc.funnel_name, fc.description
      ORDER BY overall_conversion_rate DESC
    `;
    
    const result = await db.query(query);
    return result.rows.map(row => ({
      ...row,
      total_users: parseInt(row.total_users) || 0,
      converted_users: parseInt(row.converted_users) || 0,
      overall_conversion_rate: parseFloat(row.overall_conversion_rate) || 0
    }));
  }

  // Validate funnel steps structure
  static validateSteps(steps) {
    if (!Array.isArray(steps) || steps.length === 0) {
      throw new Error('Funnel steps must be a non-empty array');
    }

    const requiredFields = ['step', 'name', 'eventNames'];
    
    for (let i = 0; i < steps.length; i++) {
      const stepData = steps[i];
      
      // Check required fields
      for (const field of requiredFields) {
        if (!(field in stepData)) {
          throw new Error(`Step ${i + 1} is missing required field: ${field}`);
        }
      }
      
      // Validate step number
      if (typeof stepData.step !== 'number' || stepData.step <= 0) {
        throw new Error(`Step ${i + 1} must have a positive numeric step value`);
      }
      
      // Validate name
      if (typeof stepData.name !== 'string' || stepData.name.trim().length === 0) {
        throw new Error(`Step ${i + 1} must have a non-empty name`);
      }
      
      // Validate event names
      if (!Array.isArray(stepData.eventNames) || stepData.eventNames.length === 0) {
        throw new Error(`Step ${i + 1} must have at least one event name`);
      }
      
      // Check for valid event names
      for (const eventName of stepData.eventNames) {
        if (typeof eventName !== 'string' || eventName.trim().length === 0) {
          throw new Error(`Step ${i + 1} contains invalid event name: ${eventName}`);
        }
      }
    }
    
    // Check for duplicate step numbers
    const stepNumbers = steps.map(s => s.step);
    const uniqueStepNumbers = [...new Set(stepNumbers)];
    if (stepNumbers.length !== uniqueStepNumbers.length) {
      throw new Error('Duplicate step numbers found');
    }
    
    // Steps should be sequential starting from 1
    stepNumbers.sort((a, b) => a - b);
    for (let i = 0; i < stepNumbers.length; i++) {
      if (stepNumbers[i] !== i + 1) {
        throw new Error('Step numbers must be sequential starting from 1');
      }
    }
    
    return true;
  }
}

module.exports = FunnelConfig;