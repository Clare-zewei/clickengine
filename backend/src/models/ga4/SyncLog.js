const db = require('../../config/database');

class SyncLog {
  // Create new sync log
  static async create(data) {
    const query = `
      INSERT INTO sync_logs (
        ga4_account_id, sync_type, sync_status, start_time,
        sync_parameters
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    
    const values = [
      data.ga4_account_id,
      data.sync_type,
      data.sync_status,
      data.start_time,
      data.sync_parameters ? JSON.stringify(data.sync_parameters) : null
    ];
    
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Update sync log status
  static async updateStatus(id, status, updateData = {}) {
    const query = `
      UPDATE sync_logs 
      SET sync_status = $2, 
          end_time = $3,
          records_processed = $4,
          records_success = $5,
          records_error = $6,
          error_details = $7
      WHERE id = $1
      RETURNING *
    `;
    
    const values = [
      id,
      status,
      updateData.end_time || new Date(),
      updateData.records_processed || 0,
      updateData.records_success || 0,
      updateData.records_error || 0,
      updateData.error_details ? JSON.stringify(updateData.error_details) : null
    ];
    
    const result = await db.query(query, values);
    return result.rows[0];
  }

  // Get sync logs for an account
  static async findByAccount(ga4AccountId, limit = 50) {
    const query = `
      SELECT * FROM sync_logs
      WHERE ga4_account_id = $1
      ORDER BY start_time DESC
      LIMIT $2
    `;
    const result = await db.query(query, [ga4AccountId, limit]);
    return result.rows;
  }

  // Get recent sync logs
  static async getRecent(hours = 24, limit = 100) {
    const query = `
      SELECT sl.*, ga.account_name
      FROM sync_logs sl
      JOIN ga4_accounts ga ON sl.ga4_account_id = ga.id
      WHERE sl.start_time >= NOW() - INTERVAL '${hours} hours'
      ORDER BY sl.start_time DESC
      LIMIT $1
    `;
    const result = await db.query(query, [limit]);
    return result.rows;
  }

  // Get sync statistics
  static async getSyncStats(days = 7) {
    const query = `
      SELECT 
        sync_type,
        sync_status,
        COUNT(*) as sync_count,
        AVG(EXTRACT(EPOCH FROM (end_time - start_time))) as avg_duration_seconds,
        SUM(records_processed) as total_records_processed,
        SUM(records_success) as total_records_success,
        SUM(records_error) as total_records_error
      FROM sync_logs
      WHERE start_time >= NOW() - INTERVAL '${days} days'
      GROUP BY sync_type, sync_status
      ORDER BY sync_type, sync_status
    `;
    const result = await db.query(query);
    return result.rows;
  }

  // Get failed syncs
  static async getFailedSyncs(days = 7) {
    const query = `
      SELECT sl.*, ga.account_name
      FROM sync_logs sl
      JOIN ga4_accounts ga ON sl.ga4_account_id = ga.id
      WHERE sl.sync_status = 'error'
      AND sl.start_time >= NOW() - INTERVAL '${days} days'
      ORDER BY sl.start_time DESC
    `;
    const result = await db.query(query);
    return result.rows;
  }

  // Clean up old logs
  static async deleteOldLogs(days = 30) {
    const query = `
      DELETE FROM sync_logs
      WHERE start_time < NOW() - INTERVAL '${days} days'
    `;
    const result = await db.query(query);
    return result.rowCount;
  }
}

module.exports = SyncLog;