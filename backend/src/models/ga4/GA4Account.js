const db = require('../../config/database');

class GA4Account {
  // Get all GA4 accounts
  static async findAll() {
    const query = `
      SELECT id, account_name, account_id, property_id, measurement_id,
             data_stream_id, is_active, last_sync_at, sync_status, 
             sync_error_message, created_at, updated_at
      FROM ga4_accounts 
      ORDER BY account_name ASC
    `;
    const result = await db.query(query);
    return result.rows;
  }

  // Get active GA4 accounts only
  static async findActive() {
    const query = `
      SELECT id, account_name, account_id, property_id, measurement_id,
             data_stream_id, is_active, last_sync_at, sync_status,
             sync_error_message, created_at, updated_at
      FROM ga4_accounts 
      WHERE is_active = true
      ORDER BY account_name ASC
    `;
    const result = await db.query(query);
    return result.rows;
  }

  // Find GA4 account by ID
  static async findById(id) {
    const query = `
      SELECT id, account_name, account_id, property_id, measurement_id,
             data_stream_id, refresh_token, access_token, token_expires_at,
             is_active, last_sync_at, sync_status, sync_error_message,
             created_at, updated_at
      FROM ga4_accounts 
      WHERE id = $1
    `;
    const result = await db.query(query, [id]);
    return result.rows[0];
  }

  // Create new GA4 account
  static async create(data) {
    const query = `
      INSERT INTO ga4_accounts (
        account_name, account_id, property_id, measurement_id, data_stream_id,
        refresh_token, access_token, token_expires_at, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id, account_name, account_id, property_id, measurement_id,
                data_stream_id, is_active, created_at, updated_at
    `;
    
    const values = [
      data.account_name,
      data.account_id,
      data.property_id,
      data.measurement_id,
      data.data_stream_id,
      data.refresh_token,
      data.access_token,
      data.token_expires_at,
      data.is_active !== undefined ? data.is_active : true
    ];
    
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Update GA4 account
  static async update(id, data) {
    const query = `
      UPDATE ga4_accounts 
      SET account_name = $2, account_id = $3, property_id = $4, 
          measurement_id = $5, data_stream_id = $6, is_active = $7
      WHERE id = $1
      RETURNING id, account_name, account_id, property_id, measurement_id,
                data_stream_id, is_active, created_at, updated_at
    `;
    
    const values = [
      id,
      data.account_name,
      data.account_id,
      data.property_id,
      data.measurement_id,
      data.data_stream_id,
      data.is_active
    ];
    
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Update OAuth tokens
  static async updateTokens(id, tokens) {
    const query = `
      UPDATE ga4_accounts 
      SET access_token = $2, refresh_token = $3, token_expires_at = $4
      WHERE id = $1
      RETURNING id, account_name, account_id
    `;
    
    const expiresAt = tokens.expiry_date ? new Date(tokens.expiry_date) : null;
    const values = [
      id,
      tokens.access_token,
      tokens.refresh_token || null,
      expiresAt
    ];
    
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Update sync status
  static async updateSyncStatus(id, status, errorMessage = null) {
    const query = `
      UPDATE ga4_accounts 
      SET sync_status = $2, sync_error_message = $3, 
          last_sync_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, account_name, sync_status, last_sync_at
    `;
    
    const values = [id, status, errorMessage];
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Delete GA4 account (soft delete by setting is_active = false)
  static async delete(id) {
    const query = `
      UPDATE ga4_accounts 
      SET is_active = false
      WHERE id = $1
      RETURNING id, account_name, is_active
    `;
    const result = await db.query(query, [id]);
    return result.rows[0];
  }

  // Get account by Google account ID
  static async findByAccountId(accountId) {
    const query = `
      SELECT id, account_name, account_id, property_id, measurement_id,
             data_stream_id, is_active, last_sync_at, sync_status,
             created_at, updated_at
      FROM ga4_accounts 
      WHERE account_id = $1
    `;
    const result = await db.query(query, [accountId]);
    return result.rows[0];
  }

  // Get accounts that need sync (active accounts with stale data)
  static async findAccountsForSync() {
    const query = `
      SELECT id, account_name, account_id, property_id, measurement_id,
             last_sync_at
      FROM ga4_accounts 
      WHERE is_active = true 
      AND (
        last_sync_at IS NULL 
        OR last_sync_at < NOW() - INTERVAL '1 hour'
      )
      ORDER BY last_sync_at ASC NULLS FIRST
    `;
    const result = await db.query(query);
    return result.rows;
  }

  // Get sync statistics
  static async getSyncStats() {
    const query = `
      SELECT 
        COUNT(*) as total_accounts,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_accounts,
        COUNT(CASE WHEN sync_status = 'success' THEN 1 END) as sync_success,
        COUNT(CASE WHEN sync_status = 'error' THEN 1 END) as sync_error,
        COUNT(CASE WHEN last_sync_at > NOW() - INTERVAL '24 hours' THEN 1 END) as synced_today
      FROM ga4_accounts
    `;
    const result = await db.query(query);
    return result.rows[0];
  }
}

module.exports = GA4Account;