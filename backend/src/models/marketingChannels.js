const db = require('../config/database');

class MarketingChannel {
  // Get all marketing channels
  static async findAll() {
    const query = `
      SELECT id, name, description, is_active, created_at, updated_at
      FROM marketing_channels 
      ORDER BY name ASC
    `;
    const result = await db.query(query);
    return result.rows;
  }

  // Get active marketing channels only
  static async findActive() {
    const query = `
      SELECT id, name, description, is_active, created_at, updated_at
      FROM marketing_channels 
      WHERE is_active = true
      ORDER BY name ASC
    `;
    const result = await db.query(query);
    return result.rows;
  }

  // Find channel by ID
  static async findById(id) {
    const query = `
      SELECT id, name, description, is_active, created_at, updated_at
      FROM marketing_channels 
      WHERE id = $1
    `;
    const result = await db.query(query, [id]);
    return result.rows[0];
  }

  // Create new marketing channel
  static async create(data) {
    const query = `
      INSERT INTO marketing_channels (name, description, is_active)
      VALUES ($1, $2, $3)
      RETURNING id, name, description, is_active, created_at, updated_at
    `;
    const values = [data.name, data.description, data.is_active !== undefined ? data.is_active : true];
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Update marketing channel
  static async update(id, data) {
    const query = `
      UPDATE marketing_channels 
      SET name = $2, description = $3, is_active = $4
      WHERE id = $1
      RETURNING id, name, description, is_active, created_at, updated_at
    `;
    const values = [id, data.name, data.description, data.is_active];
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Delete marketing channel (soft delete by setting is_active = false)
  static async delete(id) {
    const query = `
      UPDATE marketing_channels 
      SET is_active = false
      WHERE id = $1
      RETURNING id, name, description, is_active, created_at, updated_at
    `;
    const result = await db.query(query, [id]);
    return result.rows[0];
  }
}

module.exports = MarketingChannel;