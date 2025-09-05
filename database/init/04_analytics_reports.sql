-- Analysis Reports and Decision Support Schema Extension
-- Phase 5: Analytics Reports and Decision Support Module

-- Daily KPI aggregations table for performance tracking
CREATE TABLE daily_kpis (
    id SERIAL PRIMARY KEY,
    analysis_date DATE NOT NULL,
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_id INTEGER REFERENCES campaigns(id),
    total_ad_spend DECIMAL(10,2) DEFAULT 0,
    total_registrations INTEGER DEFAULT 0,
    total_paid_conversions INTEGER DEFAULT 0,
    total_revenue DECIMAL(10,2) DEFAULT 0,
    customer_acquisition_cost DECIMAL(10,2) DEFAULT 0,
    registration_rate DECIMAL(5,4) DEFAULT 0,
    payment_conversion_rate DECIMAL(5,4) DEFAULT 0,
    roi DECIMAL(8,4) DEFAULT 0,
    quality_score DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Monthly KPI aggregations for trend analysis
CREATE TABLE monthly_kpis (
    id SERIAL PRIMARY KEY,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_id INTEGER REFERENCES campaigns(id),
    total_ad_spend DECIMAL(10,2) DEFAULT 0,
    total_registrations INTEGER DEFAULT 0,
    total_paid_conversions INTEGER DEFAULT 0,
    total_revenue DECIMAL(10,2) DEFAULT 0,
    customer_acquisition_cost DECIMAL(10,2) DEFAULT 0,
    registration_rate DECIMAL(5,4) DEFAULT 0,
    payment_conversion_rate DECIMAL(5,4) DEFAULT 0,
    roi DECIMAL(8,4) DEFAULT 0,
    month_over_month_growth JSONB,
    quality_score DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Channel performance rankings and recommendations
CREATE TABLE channel_rankings (
    id SERIAL PRIMARY KEY,
    analysis_date DATE NOT NULL,
    channel_id INTEGER REFERENCES marketing_channels(id),
    ranking_position INTEGER NOT NULL,
    roi DECIMAL(8,4) NOT NULL,
    customer_acquisition_cost DECIMAL(10,2) NOT NULL,
    total_conversions INTEGER NOT NULL,
    performance_score DECIMAL(5,2) NOT NULL,
    recommendation_type VARCHAR(50), -- 'increase_investment', 'maintain', 'optimize', 'decrease_investment'
    recommendation_percentage DECIMAL(5,2),
    recommendation_reason TEXT,
    confidence_level VARCHAR(20) DEFAULT 'medium', -- 'low', 'medium', 'high'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Performance baselines for anomaly detection
CREATE TABLE performance_baselines (
    id SERIAL PRIMARY KEY,
    metric_name VARCHAR(100) NOT NULL, -- 'conversion_rate', 'cac', 'roi', 'registration_rate'
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_id INTEGER REFERENCES campaigns(id),
    baseline_value DECIMAL(10,4) NOT NULL,
    lower_threshold DECIMAL(10,4) NOT NULL,
    upper_threshold DECIMAL(10,4) NOT NULL,
    calculation_period VARCHAR(20) NOT NULL, -- 'daily', 'weekly', 'monthly'
    last_calculated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data_points_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Alert configurations
CREATE TABLE alert_configs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    metric_name VARCHAR(100) NOT NULL,
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_id INTEGER REFERENCES campaigns(id),
    alert_type VARCHAR(50) NOT NULL, -- 'threshold', 'anomaly', 'trend_change', 'budget_overrun'
    threshold_value DECIMAL(10,4),
    percentage_change DECIMAL(5,2),
    time_window INTEGER DEFAULT 24, -- hours
    is_enabled BOOLEAN DEFAULT true,
    alert_frequency VARCHAR(20) DEFAULT 'realtime', -- 'realtime', 'hourly', 'daily'
    notification_channels JSONB, -- email, slack, webhook
    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Alert history and notifications
CREATE TABLE alert_notifications (
    id SERIAL PRIMARY KEY,
    alert_config_id INTEGER REFERENCES alert_configs(id),
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_id INTEGER REFERENCES campaigns(id),
    alert_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high', 'critical'
    metric_name VARCHAR(100) NOT NULL,
    current_value DECIMAL(10,4),
    threshold_value DECIMAL(10,4),
    percentage_change DECIMAL(5,2),
    message TEXT NOT NULL,
    recommendation TEXT,
    estimated_impact JSONB,
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'acknowledged', 'resolved', 'dismissed'
    acknowledged_by VARCHAR(100),
    acknowledged_at TIMESTAMP,
    resolved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Recommendation engine results
CREATE TABLE optimization_recommendations (
    id SERIAL PRIMARY KEY,
    recommendation_type VARCHAR(50) NOT NULL, -- 'budget_reallocation', 'creative_optimization', 'targeting_adjustment'
    priority VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high', 'critical'
    confidence VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high'
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    recommendation_action TEXT NOT NULL,
    estimated_impact JSONB, -- expected ROI improvement, additional conversions, etc.
    affected_channels JSONB,
    affected_campaigns JSONB,
    implementation_effort VARCHAR(20) DEFAULT 'medium', -- 'low', 'medium', 'high'
    data_points_used INTEGER DEFAULT 0,
    calculation_confidence DECIMAL(3,2) DEFAULT 0.5,
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'accepted', 'rejected', 'implemented'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Report generation metadata
CREATE TABLE report_exports (
    id SERIAL PRIMARY KEY,
    report_type VARCHAR(50) NOT NULL, -- 'monthly_performance', 'channel_comparison', 'kpi_dashboard'
    format VARCHAR(10) NOT NULL, -- 'pdf', 'excel', 'csv'
    date_range JSONB NOT NULL, -- start_date, end_date
    filters JSONB, -- channel_ids, campaign_ids, etc.
    file_path VARCHAR(500),
    file_size INTEGER,
    generation_time_seconds DECIMAL(5,2),
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'generating', 'completed', 'failed'
    error_message TEXT,
    created_by VARCHAR(100),
    downloaded_count INTEGER DEFAULT 0,
    last_downloaded_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User churn prediction and tracking
CREATE TABLE churn_predictions (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(100) NOT NULL,
    channel_id INTEGER REFERENCES marketing_channels(id),
    campaign_id INTEGER REFERENCES campaigns(id),
    churn_probability DECIMAL(4,3) NOT NULL, -- 0.000 to 1.000
    churn_risk_level VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high', 'critical'
    days_since_registration INTEGER NOT NULL,
    last_activity_days_ago INTEGER NOT NULL,
    usage_score DECIMAL(3,2) DEFAULT 0,
    engagement_score DECIMAL(3,2) DEFAULT 0,
    predicted_factors JSONB, -- factors contributing to churn risk
    intervention_recommended BOOLEAN DEFAULT false,
    intervention_type VARCHAR(50), -- 'email_campaign', 'discount_offer', 'phone_call', 'onboarding_help'
    intervention_status VARCHAR(20) DEFAULT 'none', -- 'none', 'pending', 'sent', 'completed'
    model_version VARCHAR(20) DEFAULT 'v1.0',
    prediction_confidence DECIMAL(3,2) DEFAULT 0.5,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Business intelligence insights cache
CREATE TABLE bi_insights (
    id SERIAL PRIMARY KEY,
    insight_type VARCHAR(50) NOT NULL, -- 'trend_analysis', 'seasonality', 'performance_pattern'
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    insight_data JSONB NOT NULL,
    confidence_score DECIMAL(3,2) NOT NULL,
    business_impact VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high', 'critical'
    affected_metrics JSONB,
    date_range JSONB,
    channels_analyzed JSONB,
    data_quality_score DECIMAL(3,2) DEFAULT 1.0,
    is_actionable BOOLEAN DEFAULT true,
    recommended_actions JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP
);

-- Create indexes for performance optimization
CREATE INDEX idx_daily_kpis_date_channel ON daily_kpis(analysis_date, channel_id);
CREATE INDEX idx_daily_kpis_campaign ON daily_kpis(campaign_id, analysis_date);
CREATE INDEX idx_monthly_kpis_period ON monthly_kpis(year, month, channel_id);
CREATE INDEX idx_channel_rankings_date ON channel_rankings(analysis_date, ranking_position);
CREATE INDEX idx_performance_baselines_metric ON performance_baselines(metric_name, channel_id);
CREATE INDEX idx_alert_notifications_status ON alert_notifications(status, created_at);
CREATE INDEX idx_alert_notifications_severity ON alert_notifications(severity, created_at);
CREATE INDEX idx_optimization_recommendations_priority ON optimization_recommendations(priority, status);
CREATE INDEX idx_churn_predictions_risk ON churn_predictions(churn_risk_level, user_id);
CREATE INDEX idx_churn_predictions_channel ON churn_predictions(channel_id, churn_probability);
CREATE INDEX idx_bi_insights_type ON bi_insights(insight_type, business_impact);

-- Create updated_at triggers
CREATE TRIGGER update_daily_kpis_updated_at BEFORE UPDATE ON daily_kpis FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_monthly_kpis_updated_at BEFORE UPDATE ON monthly_kpis FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_performance_baselines_updated_at BEFORE UPDATE ON performance_baselines FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_alert_configs_updated_at BEFORE UPDATE ON alert_configs FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_optimization_recommendations_updated_at BEFORE UPDATE ON optimization_recommendations FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_churn_predictions_updated_at BEFORE UPDATE ON churn_predictions FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Create useful views for common analytics queries
CREATE VIEW monthly_performance_summary AS
SELECT 
    mk.year,
    mk.month,
    mc.name as channel_name,
    SUM(mk.total_ad_spend) as total_spend,
    SUM(mk.total_registrations) as total_registrations,
    SUM(mk.total_paid_conversions) as total_conversions,
    SUM(mk.total_revenue) as total_revenue,
    AVG(mk.customer_acquisition_cost) as avg_cac,
    AVG(mk.roi) as avg_roi,
    AVG(mk.registration_rate) as avg_registration_rate,
    AVG(mk.payment_conversion_rate) as avg_payment_rate
FROM monthly_kpis mk
JOIN marketing_channels mc ON mk.channel_id = mc.id
WHERE mc.is_active = true
GROUP BY mk.year, mk.month, mc.id, mc.name
ORDER BY mk.year DESC, mk.month DESC, avg_roi DESC;

CREATE VIEW current_channel_performance AS
SELECT 
    mc.name as channel_name,
    cr.ranking_position,
    cr.roi,
    cr.customer_acquisition_cost,
    cr.total_conversions,
    cr.performance_score,
    cr.recommendation_type,
    cr.recommendation_reason,
    cr.confidence_level
FROM channel_rankings cr
JOIN marketing_channels mc ON cr.channel_id = mc.id
WHERE cr.analysis_date = (SELECT MAX(analysis_date) FROM channel_rankings)
ORDER BY cr.ranking_position;

CREATE VIEW active_alerts_summary AS
SELECT 
    an.severity,
    an.alert_type,
    COUNT(*) as alert_count,
    AVG(an.percentage_change) as avg_change,
    STRING_AGG(DISTINCT mc.name, ', ') as affected_channels
FROM alert_notifications an
LEFT JOIN marketing_channels mc ON an.channel_id = mc.id
WHERE an.status = 'active' 
    AND an.created_at >= NOW() - INTERVAL '7 days'
GROUP BY an.severity, an.alert_type
ORDER BY 
    CASE an.severity 
        WHEN 'critical' THEN 1 
        WHEN 'high' THEN 2 
        WHEN 'medium' THEN 3 
        ELSE 4 
    END,
    alert_count DESC;

CREATE VIEW high_value_recommendations AS
SELECT 
    or_table.title,
    or_table.priority,
    or_table.confidence,
    or_table.description,
    or_table.estimated_impact,
    or_table.implementation_effort,
    or_table.created_at
FROM optimization_recommendations or_table
WHERE or_table.status = 'pending' 
    AND or_table.priority IN ('high', 'critical')
    AND or_table.confidence IN ('medium', 'high')
ORDER BY 
    CASE or_table.priority WHEN 'critical' THEN 1 ELSE 2 END,
    or_table.calculation_confidence DESC,
    or_table.created_at DESC
LIMIT 10;

-- Insert default alert configurations
INSERT INTO alert_configs (name, metric_name, alert_type, threshold_value, percentage_change, notification_channels) VALUES
('Conversion Rate Drop Alert', 'conversion_rate', 'threshold', 0.02, -30, '{"email": true, "dashboard": true}'),
('CAC Increase Warning', 'customer_acquisition_cost', 'percentage_change', NULL, 25, '{"email": true, "dashboard": true}'),
('ROI Performance Alert', 'roi', 'threshold', 1.0, NULL, '{"email": true, "dashboard": true}'),
('Budget Overrun Warning', 'ad_spend', 'percentage_change', NULL, 15, '{"email": true, "dashboard": true}'),
('Registration Rate Anomaly', 'registration_rate', 'anomaly', NULL, -20, '{"email": true, "dashboard": true}');

-- Insert sample performance baselines (will be updated by the analytics service)
INSERT INTO performance_baselines (metric_name, baseline_value, lower_threshold, upper_threshold, calculation_period) VALUES
('conversion_rate', 0.08, 0.05, 0.15, 'weekly'),
('customer_acquisition_cost', 75.00, 40.00, 120.00, 'weekly'),
('roi', 2.50, 1.20, 4.00, 'weekly'),
('registration_rate', 0.12, 0.08, 0.20, 'weekly'),
('payment_conversion_rate', 0.094, 0.06, 0.15, 'weekly');

-- Function to calculate performance scores
CREATE OR REPLACE FUNCTION calculate_performance_score(
    roi_value DECIMAL,
    cac_value DECIMAL,
    conversion_count INTEGER
) RETURNS DECIMAL AS $$
BEGIN
    -- Weighted scoring: ROI (50%), CAC (30%), Volume (20%)
    RETURN (
        GREATEST(0, LEAST(100, roi_value * 10)) * 0.5 +
        GREATEST(0, LEAST(100, (200 - cac_value) / 2)) * 0.3 +
        GREATEST(0, LEAST(100, conversion_count)) * 0.2
    );
END;
$$ LANGUAGE plpgsql;

-- Function to update performance baselines
CREATE OR REPLACE FUNCTION update_performance_baselines()
RETURNS VOID AS $$
BEGIN
    -- Update conversion rate baselines
    UPDATE performance_baselines 
    SET baseline_value = subq.avg_value,
        lower_threshold = subq.avg_value * 0.7,
        upper_threshold = subq.avg_value * 1.5,
        last_calculated = CURRENT_TIMESTAMP,
        data_points_count = subq.data_count
    FROM (
        SELECT 
            AVG(payment_conversion_rate) as avg_value,
            COUNT(*) as data_count
        FROM daily_kpis 
        WHERE analysis_date >= CURRENT_DATE - INTERVAL '30 days'
            AND payment_conversion_rate > 0
    ) subq
    WHERE metric_name = 'conversion_rate';
    
    -- Update CAC baselines
    UPDATE performance_baselines 
    SET baseline_value = subq.avg_value,
        lower_threshold = subq.avg_value * 0.6,
        upper_threshold = subq.avg_value * 1.8,
        last_calculated = CURRENT_TIMESTAMP,
        data_points_count = subq.data_count
    FROM (
        SELECT 
            AVG(customer_acquisition_cost) as avg_value,
            COUNT(*) as data_count
        FROM daily_kpis 
        WHERE analysis_date >= CURRENT_DATE - INTERVAL '30 days'
            AND customer_acquisition_cost > 0
    ) subq
    WHERE metric_name = 'customer_acquisition_cost';
    
    -- Update ROI baselines
    UPDATE performance_baselines 
    SET baseline_value = subq.avg_value,
        lower_threshold = subq.avg_value * 0.8,
        upper_threshold = subq.avg_value * 2.0,
        last_calculated = CURRENT_TIMESTAMP,
        data_points_count = subq.data_count
    FROM (
        SELECT 
            AVG(roi) as avg_value,
            COUNT(*) as data_count
        FROM daily_kpis 
        WHERE analysis_date >= CURRENT_DATE - INTERVAL '30 days'
            AND roi > 0
    ) subq
    WHERE metric_name = 'roi';
END;
$$ LANGUAGE plpgsql;

-- Function to detect and create anomaly alerts
CREATE OR REPLACE FUNCTION detect_performance_anomalies()
RETURNS INTEGER AS $$
DECLARE
    anomaly_count INTEGER := 0;
    rec RECORD;
BEGIN
    -- Check for conversion rate anomalies
    FOR rec IN 
        SELECT 
            dk.channel_id,
            dk.campaign_id,
            dk.analysis_date,
            dk.payment_conversion_rate,
            pb.baseline_value,
            pb.lower_threshold,
            pb.upper_threshold
        FROM daily_kpis dk
        JOIN performance_baselines pb ON pb.metric_name = 'conversion_rate'
        WHERE dk.analysis_date = CURRENT_DATE - INTERVAL '1 day'
            AND (dk.payment_conversion_rate < pb.lower_threshold 
                 OR dk.payment_conversion_rate > pb.upper_threshold)
    LOOP
        INSERT INTO alert_notifications (
            channel_id, 
            campaign_id, 
            alert_type, 
            severity, 
            metric_name,
            current_value,
            threshold_value,
            message,
            recommendation
        ) VALUES (
            rec.channel_id,
            rec.campaign_id,
            'anomaly',
            CASE 
                WHEN rec.payment_conversion_rate < rec.lower_threshold * 0.5 THEN 'critical'
                WHEN rec.payment_conversion_rate < rec.lower_threshold * 0.8 THEN 'high'
                ELSE 'medium'
            END,
            'conversion_rate',
            rec.payment_conversion_rate,
            rec.baseline_value,
            'Conversion rate anomaly detected: ' || ROUND(rec.payment_conversion_rate * 100, 2) || '% vs baseline ' || ROUND(rec.baseline_value * 100, 2) || '%',
            'Review campaign settings, check ad creatives, and analyze recent changes'
        );
        
        anomaly_count := anomaly_count + 1;
    END LOOP;
    
    RETURN anomaly_count;
END;
$$ LANGUAGE plpgsql;