-- Conversion Funnel Analysis Schema Extension
-- Phase 4: Conversion Funnel Analysis Module

-- Funnel configuration table
CREATE TABLE funnel_configs (
    id SERIAL PRIMARY KEY,
    funnel_name VARCHAR(100) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL, -- Array of funnel steps with events and order
    is_active BOOLEAN DEFAULT true,
    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Pre-calculated funnel analytics for performance
CREATE TABLE funnel_analytics (
    id SERIAL PRIMARY KEY,
    funnel_config_id INTEGER REFERENCES funnel_configs(id),
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_id INTEGER REFERENCES campaigns(id),
    analysis_date DATE NOT NULL,
    analysis_period VARCHAR(20) NOT NULL, -- 'daily', 'weekly', 'monthly'
    funnel_data JSONB NOT NULL, -- Complete funnel analysis results
    total_users INTEGER NOT NULL,
    converted_users INTEGER NOT NULL,
    overall_conversion_rate DECIMAL(5,4) NOT NULL,
    data_quality_score DECIMAL(3,2) DEFAULT 1.0,
    calculation_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User funnel progression tracking
CREATE TABLE user_funnel_progression (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(100) NOT NULL,
    funnel_config_id INTEGER REFERENCES funnel_configs(id),
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_id INTEGER REFERENCES campaigns(id),
    progression_data JSONB NOT NULL, -- User's step-by-step progression
    current_step INTEGER NOT NULL,
    max_step_reached INTEGER NOT NULL,
    is_converted BOOLEAN DEFAULT false,
    conversion_timestamp TIMESTAMP,
    first_step_timestamp TIMESTAMP NOT NULL,
    last_activity_timestamp TIMESTAMP NOT NULL,
    time_to_conversion INTERVAL,
    drop_off_step INTEGER, -- Step where user dropped off (if not converted)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Channel performance metrics
CREATE TABLE channel_performance (
    id SERIAL PRIMARY KEY,
    channel_id INTEGER REFERENCES marketing_channels(id),
    funnel_config_id INTEGER REFERENCES funnel_configs(id),
    analysis_date DATE NOT NULL,
    analysis_period VARCHAR(20) NOT NULL,
    total_users INTEGER NOT NULL,
    converted_users INTEGER NOT NULL,
    conversion_rate DECIMAL(5,4) NOT NULL,
    avg_time_to_conversion INTERVAL,
    median_time_to_conversion INTERVAL,
    step_conversion_rates JSONB NOT NULL, -- Conversion rates for each step
    quality_score DECIMAL(3,2) DEFAULT 1.0,
    cost_per_conversion DECIMAL(10,2),
    revenue_per_conversion DECIMAL(10,2),
    efficiency_score DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Anomaly detection and alerts
CREATE TABLE funnel_anomalies (
    id SERIAL PRIMARY KEY,
    funnel_config_id INTEGER REFERENCES funnel_configs(id),
    channel_id INTEGER REFERENCES marketing_channels(id),
    anomaly_type VARCHAR(50) NOT NULL, -- 'drop_rate', 'conversion_rate', 'time_trend', etc.
    anomaly_step INTEGER, -- Which funnel step (if applicable)
    detection_date DATE NOT NULL,
    severity VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high', 'critical'
    description TEXT NOT NULL,
    current_value DECIMAL(10,4),
    expected_value DECIMAL(10,4),
    deviation_percentage DECIMAL(5,2),
    impact_assessment JSONB,
    status VARCHAR(20) DEFAULT 'open', -- 'open', 'acknowledged', 'resolved', 'false_positive'
    resolved_at TIMESTAMP,
    resolved_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Time-based trends tracking
CREATE TABLE funnel_trends (
    id SERIAL PRIMARY KEY,
    funnel_config_id INTEGER REFERENCES funnel_configs(id),
    channel_id INTEGER REFERENCES marketing_channels(id),
    trend_period VARCHAR(20) NOT NULL, -- 'hourly', 'daily', 'weekly', 'monthly'
    period_start TIMESTAMP NOT NULL,
    period_end TIMESTAMP NOT NULL,
    metrics JSONB NOT NULL, -- Detailed metrics for this period
    conversion_rate DECIMAL(5,4) NOT NULL,
    user_volume INTEGER NOT NULL,
    trend_score DECIMAL(3,2), -- -1 to 1, indicating trend direction
    seasonality_factor DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default funnel configuration
INSERT INTO funnel_configs (funnel_name, description, steps) VALUES
('Standard Conversion Funnel', 'Default conversion funnel tracking user journey from ad click to payment', 
'[
  {"step": 1, "name": "Ad Click", "event_names": ["ad_click"], "required": true},
  {"step": 2, "name": "Landing Page View", "event_names": ["page_view"], "required": true},
  {"step": 3, "name": "User Registration", "event_names": ["user_registration"], "required": true},
  {"step": 4, "name": "First Login", "event_names": ["first_login"], "required": true},
  {"step": 5, "name": "Trial Activation", "event_names": ["trial_start"], "required": true},
  {"step": 6, "name": "Pricing View", "event_names": ["pricing_page_view"], "required": false},
  {"step": 7, "name": "Payment Conversion", "event_names": ["payment_completed"], "required": true}
]'::jsonb),
('Simple Lead Funnel', 'Simplified funnel for lead generation campaigns',
'[
  {"step": 1, "name": "Ad Click", "event_names": ["ad_click"], "required": true},
  {"step": 2, "name": "Landing Page View", "event_names": ["page_view"], "required": true},
  {"step": 3, "name": "Form Submit", "event_names": ["user_registration", "form_submit"], "required": true},
  {"step": 4, "name": "Lead Qualified", "event_names": ["first_login", "email_verified"], "required": true}
]'::jsonb);

-- Create indexes for performance optimization
CREATE INDEX idx_funnel_analytics_date_channel ON funnel_analytics(analysis_date, channel_id);
CREATE INDEX idx_funnel_analytics_funnel_period ON funnel_analytics(funnel_config_id, analysis_period);
CREATE INDEX idx_user_funnel_progression_user_funnel ON user_funnel_progression(user_id, funnel_config_id);
CREATE INDEX idx_user_funnel_progression_campaign ON user_funnel_progression(campaign_id);
CREATE INDEX idx_user_funnel_progression_converted ON user_funnel_progression(is_converted, conversion_timestamp);
CREATE INDEX idx_channel_performance_date ON channel_performance(analysis_date, channel_id);
CREATE INDEX idx_funnel_anomalies_date_severity ON funnel_anomalies(detection_date, severity);
CREATE INDEX idx_funnel_anomalies_status ON funnel_anomalies(status, detection_date);
CREATE INDEX idx_funnel_trends_period ON funnel_trends(funnel_config_id, trend_period, period_start);

-- Create updated_at triggers
CREATE TRIGGER update_funnel_configs_updated_at BEFORE UPDATE ON funnel_configs FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_user_funnel_progression_updated_at BEFORE UPDATE ON user_funnel_progression FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Create views for common queries
CREATE VIEW funnel_summary AS
SELECT 
    fc.funnel_name,
    fc.id as funnel_id,
    COUNT(DISTINCT ufp.user_id) as total_users,
    COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END) as converted_users,
    ROUND(
        COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END)::DECIMAL / 
        NULLIF(COUNT(DISTINCT ufp.user_id), 0) * 100, 2
    ) as overall_conversion_rate,
    AVG(EXTRACT(EPOCH FROM ufp.time_to_conversion)/3600)::DECIMAL(8,2) as avg_hours_to_conversion,
    fc.created_at
FROM funnel_configs fc
LEFT JOIN user_funnel_progression ufp ON fc.id = ufp.funnel_config_id
WHERE fc.is_active = true
GROUP BY fc.id, fc.funnel_name, fc.created_at;

-- Create view for channel performance comparison
CREATE VIEW channel_conversion_comparison AS
SELECT 
    mc.name as channel_name,
    mc.id as channel_id,
    fc.funnel_name,
    COUNT(DISTINCT ufp.user_id) as total_users,
    COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END) as converted_users,
    ROUND(
        COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END)::DECIMAL / 
        NULLIF(COUNT(DISTINCT ufp.user_id), 0) * 100, 2
    ) as conversion_rate,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM ufp.time_to_conversion)/3600) as median_hours_to_conversion
FROM marketing_channels mc
CROSS JOIN funnel_configs fc
LEFT JOIN user_funnel_progression ufp ON mc.id = ufp.channel_id AND fc.id = ufp.funnel_config_id
WHERE fc.is_active = true AND mc.is_active = true
GROUP BY mc.id, mc.name, fc.id, fc.funnel_name
HAVING COUNT(DISTINCT ufp.user_id) > 0;

-- Create materialized view for daily funnel performance (for faster queries)
CREATE MATERIALIZED VIEW daily_funnel_performance AS
SELECT 
    DATE(ufp.first_step_timestamp) as analysis_date,
    ufp.funnel_config_id,
    fc.funnel_name,
    ufp.channel_id,
    mc.name as channel_name,
    COUNT(DISTINCT ufp.user_id) as total_users,
    COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END) as converted_users,
    ROUND(
        COUNT(DISTINCT CASE WHEN ufp.is_converted THEN ufp.user_id END)::DECIMAL / 
        NULLIF(COUNT(DISTINCT ufp.user_id), 0) * 100, 2
    ) as conversion_rate,
    AVG(EXTRACT(EPOCH FROM ufp.time_to_conversion)/3600)::DECIMAL(8,2) as avg_hours_to_conversion,
    -- Step-by-step conversion rates
    jsonb_agg(
        jsonb_build_object(
            'step', ufp.max_step_reached,
            'users', COUNT(*)
        )
    ) as step_distribution
FROM user_funnel_progression ufp
JOIN funnel_configs fc ON ufp.funnel_config_id = fc.id
LEFT JOIN marketing_channels mc ON ufp.channel_id = mc.id
WHERE ufp.first_step_timestamp >= CURRENT_DATE - INTERVAL '90 days'
GROUP BY DATE(ufp.first_step_timestamp), ufp.funnel_config_id, fc.funnel_name, ufp.channel_id, mc.name
ORDER BY analysis_date DESC;

-- Create index on materialized view
CREATE INDEX idx_daily_funnel_performance_date ON daily_funnel_performance(analysis_date);
CREATE INDEX idx_daily_funnel_performance_funnel ON daily_funnel_performance(funnel_config_id);

-- Function to refresh materialized view (can be called by scheduler)
CREATE OR REPLACE FUNCTION refresh_daily_funnel_performance()
RETURNS VOID AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY daily_funnel_performance;
END;
$$ LANGUAGE plpgsql;