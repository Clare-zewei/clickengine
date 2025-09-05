-- Click Engine Database Schema
-- Phase 1: Core Tables

-- Marketing channels table
CREATE TABLE marketing_channels (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Marketing campaigns table (simplified version for Phase 1)
CREATE TABLE campaigns (
    id SERIAL PRIMARY KEY,
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_name VARCHAR(200) NOT NULL,
    budget DECIMAL(10,2),
    actual_ad_spend DECIMAL(10,2) DEFAULT 0,
    external_costs DECIMAL(10,2) DEFAULT 0,
    has_human_input BOOLEAN DEFAULT false,
    campaign_count INTEGER DEFAULT 1,
    primary_goal VARCHAR(50),
    start_date DATE,
    end_date DATE,
    status VARCHAR(20) DEFAULT 'draft',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User events tracking table
CREATE TABLE user_events (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(100),
    session_id VARCHAR(100),
    event_type VARCHAR(50) NOT NULL,
    event_name VARCHAR(100) NOT NULL,
    properties JSONB,
    utm_source VARCHAR(100),
    utm_medium VARCHAR(100),
    utm_campaign VARCHAR(100),
    utm_content VARCHAR(100),
    utm_term VARCHAR(100),
    page_url TEXT,
    referrer_url TEXT,
    user_agent TEXT,
    ip_address INET,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Conversion funnels data table
CREATE TABLE conversion_funnels (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(100),
    session_id VARCHAR(100),
    campaign_id INTEGER REFERENCES campaigns(id),
    funnel_step VARCHAR(50) NOT NULL,
    step_order INTEGER NOT NULL,
    completed_at TIMESTAMP,
    conversion_value DECIMAL(10,2),
    properties JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default marketing channels
INSERT INTO marketing_channels (name, description) VALUES
('Google Ads', 'Google advertising platform'),
('LinkedIn Ads', 'LinkedIn advertising platform'),
('Facebook Ads', 'Facebook advertising platform'),
('Medium Content Marketing', 'Medium content marketing'),
('Other', 'Other custom marketing channels');

-- Create indexes for better performance
CREATE INDEX idx_user_events_user_id ON user_events(user_id);
CREATE INDEX idx_user_events_session_id ON user_events(session_id);
CREATE INDEX idx_user_events_timestamp ON user_events(timestamp);
CREATE INDEX idx_user_events_utm_campaign ON user_events(utm_campaign);
CREATE INDEX idx_conversion_funnels_user_id ON conversion_funnels(user_id);
CREATE INDEX idx_conversion_funnels_campaign_id ON conversion_funnels(campaign_id);
CREATE INDEX idx_campaigns_channel_id ON campaigns(channel_id);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_marketing_channels_updated_at BEFORE UPDATE ON marketing_channels FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();