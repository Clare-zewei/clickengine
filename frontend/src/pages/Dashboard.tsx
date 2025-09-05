import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Alert, Spin } from 'antd';
import {
  CampaignOutlined,
  DollarOutlined,
  RiseOutlined,
  PlayCircleOutlined
} from '@ant-design/icons';
import { campaignAPI } from '../services/api';
import { CampaignStats } from '../types';

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<CampaignStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const response = await campaignAPI.getStats();
      if (response.success && response.data) {
        setStats(response.data);
      }
    } catch (err: any) {
      setError(err.error || 'Failed to fetch statistics');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        message="Error"
        description={error}
        type="error"
        showIcon
        style={{ marginBottom: 24 }}
      />
    );
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value || 0);
  };

  return (
    <div>
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Overview of your marketing campaigns and performance metrics</p>
      </div>

      <Row gutter={[16, 16]} className="mb-24">
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Total Campaigns"
              value={stats?.total_campaigns || 0}
              prefix={<CampaignOutlined />}
              valueStyle={{ color: '#3f8600' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Active Campaigns"
              value={stats?.active_campaigns || 0}
              prefix={<PlayCircleOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Total Budget"
              value={formatCurrency(stats?.total_budget || 0)}
              prefix={<DollarOutlined />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Total Spent"
              value={formatCurrency(stats?.total_spent || 0)}
              prefix={<RiseOutlined />}
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col xs={24} lg={12}>
          <Card title="Phase 1 Complete" style={{ marginBottom: 16 }}>
            <p>✅ Docker Compose environment setup</p>
            <p>✅ PostgreSQL database with core tables</p>
            <p>✅ RESTful API framework with Node.js</p>
            <p>✅ React + TypeScript frontend</p>
            <p>✅ Basic navigation and layout</p>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Coming in Phase 2">
            <p>🚧 Marketing campaign management</p>
            <p>🚧 Campaign creation and editing forms</p>
            <p>🚧 Channel management functionality</p>
            <p>🚧 Data validation and filtering</p>
            <p>🚧 Campaign analytics and reporting</p>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;