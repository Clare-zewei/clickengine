import React from 'react';
import { Card, Alert } from 'antd';

const Analytics: React.FC = () => {
  return (
    <div>
      <div className="page-header">
        <h1>Analytics</h1>
        <p>Campaign performance analytics and insights</p>
      </div>

      <Alert
        message="Analytics Dashboard Coming Soon"
        description="The analytics dashboard will be available in Phase 2, featuring detailed campaign performance metrics, conversion tracking, and ROI analysis."
        type="info"
        showIcon
        style={{ marginBottom: 24 }}
      />

      <Card title="Planned Analytics Features">
        <ul>
          <li>Campaign performance tracking</li>
          <li>User conversion path analysis</li>
          <li>ROI calculations and optimization suggestions</li>
          <li>Channel comparison and attribution</li>
          <li>Real-time campaign monitoring</li>
          <li>Custom date range filtering</li>
          <li>Export reports in various formats</li>
        </ul>
      </Card>
    </div>
  );
};

export default Analytics;