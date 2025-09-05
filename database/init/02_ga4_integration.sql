-- GA4 Integration Schema Extension
-- Phase 3: Google Analytics 4 Integration

-- GA4 accounts configuration table
CREATE TABLE ga4_accounts (
    id SERIAL PRIMARY KEY,
    account_name VARCHAR(200) NOT NULL,
    account_id VARCHAR(100) NOT NULL UNIQUE,
    property_id VARCHAR(100) NOT NULL,
    measurement_id VARCHAR(100),
    data_stream_id VARCHAR(100),
    refresh_token TEXT,
    access_token TEXT,
    token_expires_at TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    last_sync_at TIMESTAMP,
    sync_status VARCHAR(50) DEFAULT 'pending',
    sync_error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Enhanced user events table for GA4 integration
CREATE TABLE ga4_events (
    id SERIAL PRIMARY KEY,
    ga4_account_id INTEGER REFERENCES ga4_accounts(id),
    ga_client_id VARCHAR(200),
    user_id VARCHAR(100),
    session_id VARCHAR(100),
    event_name VARCHAR(100) NOT NULL,
    event_category VARCHAR(100),
    event_action VARCHAR(100),
    event_label VARCHAR(200),
    event_value DECIMAL(10,2),
    event_timestamp TIMESTAMP NOT NULL,
    page_path VARCHAR(500),
    page_title VARCHAR(200),
    utm_source VARCHAR(100),
    utm_medium VARCHAR(100),
    utm_campaign VARCHAR(100),
    utm_content VARCHAR(100),
    utm_term VARCHAR(100),
    device_category VARCHAR(50),
    browser VARCHAR(100),
    operating_system VARCHAR(100),
    country VARCHAR(100),
    city VARCHAR(100),
    custom_parameters JSONB,
    ga4_raw_data JSONB,
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User conversion paths tracking
CREATE TABLE conversion_paths (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(100) NOT NULL,
    session_id VARCHAR(100),
    ga_client_id VARCHAR(200),
    campaign_id INTEGER REFERENCES campaigns(id),
    path_sequence INTEGER NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    event_name VARCHAR(100) NOT NULL,
    event_timestamp TIMESTAMP NOT NULL,
    time_from_previous_event INTERVAL,
    utm_source VARCHAR(100),
    utm_medium VARCHAR(100),
    utm_campaign VARCHAR(100),
    page_path VARCHAR(500),
    event_value DECIMAL(10,2),
    event_properties JSONB,
    is_conversion BOOLEAN DEFAULT false,
    conversion_type VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- UTM campaign mapping table
CREATE TABLE utm_campaign_mapping (
    id SERIAL PRIMARY KEY,
    utm_source VARCHAR(100) NOT NULL,
    utm_medium VARCHAR(100) NOT NULL,
    utm_campaign VARCHAR(100) NOT NULL,
    campaign_id INTEGER REFERENCES campaigns(id),
    mapping_confidence DECIMAL(3,2) DEFAULT 1.0,
    auto_mapped BOOLEAN DEFAULT false,
    manual_override BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(utm_source, utm_medium, utm_campaign)
);

-- Data synchronization logs
CREATE TABLE sync_logs (
    id SERIAL PRIMARY KEY,
    ga4_account_id INTEGER REFERENCES ga4_accounts(id),
    sync_type VARCHAR(50) NOT NULL,
    sync_status VARCHAR(50) NOT NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    records_processed INTEGER DEFAULT 0,
    records_success INTEGER DEFAULT 0,
    records_error INTEGER DEFAULT 0,
    error_details JSONB,
    sync_parameters JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Core event types configuration
CREATE TABLE event_types (
    id SERIAL PRIMARY KEY,
    event_name VARCHAR(100) NOT NULL UNIQUE,
    event_category VARCHAR(50) NOT NULL,
    description TEXT,
    is_conversion_event BOOLEAN DEFAULT false,
    tracking_priority INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default core event types
INSERT INTO event_types (event_name, event_category, description, is_conversion_event, tracking_priority) VALUES
('ad_click', 'acquisition', 'User clicked on advertisement', false, 10),
('page_view', 'engagement', 'User viewed a page', false, 5),
('user_registration', 'conversion', 'User completed registration', true, 20),
('first_login', 'activation', 'User logged in for the first time', true, 18),
('trial_start', 'conversion', 'User started trial', true, 25),
('pricing_page_view', 'engagement', 'User viewed pricing page', false, 8),
('payment_completed', 'conversion', 'User completed payment', true, 30),
('feature_usage', 'engagement', 'User used a feature', false, 6),
('session_start', 'engagement', 'User session started', false, 3),
('session_end', 'engagement', 'User session ended', false, 2);

-- Create indexes for performance
CREATE INDEX idx_ga4_events_user_id ON ga4_events(user_id);
CREATE INDEX idx_ga4_events_session_id ON ga4_events(session_id);
CREATE INDEX idx_ga4_events_event_timestamp ON ga4_events(event_timestamp);
CREATE INDEX idx_ga4_events_utm_campaign ON ga4_events(utm_campaign);
CREATE INDEX idx_ga4_events_event_name ON ga4_events(event_name);

CREATE INDEX idx_conversion_paths_user_id ON conversion_paths(user_id);
CREATE INDEX idx_conversion_paths_session_id ON conversion_paths(session_id);
CREATE INDEX idx_conversion_paths_event_timestamp ON conversion_paths(event_timestamp);
CREATE INDEX idx_conversion_paths_sequence ON conversion_paths(path_sequence);

CREATE INDEX idx_utm_mapping_campaign ON utm_campaign_mapping(utm_source, utm_medium, utm_campaign);
CREATE INDEX idx_sync_logs_account_time ON sync_logs(ga4_account_id, start_time);

-- Add updated_at triggers
CREATE TRIGGER update_ga4_accounts_updated_at BEFORE UPDATE ON ga4_accounts FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_utm_campaign_mapping_updated_at BEFORE UPDATE ON utm_campaign_mapping FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();