import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Select, message, Space, Tag, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { campaignAPI, marketingChannelsAPI } from '../services/api';
import { Campaign, MarketingChannel, CampaignStatus } from '../types';
import dayjs from 'dayjs';

const { Search } = Input;
const { Option } = Select;

const Campaigns: React.FC = () => {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [channels, setChannels] = useState<MarketingChannel[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    channel_id: undefined as number | undefined,
    status: undefined as string | undefined,
    search: '',
  });

  useEffect(() => {
    fetchCampaigns();
    fetchChannels();
  }, [filters]);

  const fetchCampaigns = async () => {
    try {
      setLoading(true);
      const response = await campaignAPI.getAll(filters);
      if (response.success && response.data) {
        setCampaigns(response.data);
      }
    } catch (error: any) {
      message.error(error.error || 'Failed to fetch campaigns');
    } finally {
      setLoading(false);
    }
  };

  const fetchChannels = async () => {
    try {
      const response = await marketingChannelsAPI.getAll(true);
      if (response.success && response.data) {
        setChannels(response.data);
      }
    } catch (error: any) {
      message.error(error.error || 'Failed to fetch channels');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await campaignAPI.delete(id);
      message.success('Campaign deleted successfully');
      fetchCampaigns();
    } catch (error: any) {
      message.error(error.error || 'Failed to delete campaign');
    }
  };

  const getStatusColor = (status: CampaignStatus): string => {
    switch (status) {
      case 'active': return 'green';
      case 'paused': return 'orange';
      case 'completed': return 'blue';
      case 'cancelled': return 'red';
      default: return 'default';
    }
  };

  const formatCurrency = (value?: number) => {
    if (!value) return '$0.00';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const columns = [
    {
      title: 'Campaign Name',
      dataIndex: 'campaign_name',
      key: 'campaign_name',
    },
    {
      title: 'Channel',
      dataIndex: 'channel_name',
      key: 'channel_name',
    },
    {
      title: 'Budget',
      dataIndex: 'budget',
      key: 'budget',
      render: (budget: number) => formatCurrency(budget),
    },
    {
      title: 'Spent',
      dataIndex: 'actual_ad_spend',
      key: 'actual_ad_spend',
      render: (spent: number) => formatCurrency(spent),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: CampaignStatus) => (
        <Tag color={getStatusColor(status)}>{status.toUpperCase()}</Tag>
      ),
    },
    {
      title: 'Start Date',
      dataIndex: 'start_date',
      key: 'start_date',
      render: (date: string) => date ? dayjs(date).format('MMM DD, YYYY') : '-',
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: Campaign) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => navigate(`/campaigns/edit/${record.id}`)}
          />
          <Popconfirm
            title="Are you sure you want to delete this campaign?"
            onConfirm={() => handleDelete(record.id)}
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1>Marketing Campaigns</h1>
            <p>Manage and track your marketing campaigns</p>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/campaigns/new')}
          >
            New Campaign
          </Button>
        </div>
      </div>

      <div style={{ background: 'white', padding: '16px', marginBottom: '16px', borderRadius: '6px' }}>
        <Space style={{ width: '100%' }} size="middle">
          <Search
            placeholder="Search campaigns..."
            prefix={<SearchOutlined />}
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            style={{ width: 300 }}
          />
          <Select
            placeholder="Filter by channel"
            value={filters.channel_id}
            onChange={(value) => setFilters({ ...filters, channel_id: value })}
            style={{ width: 200 }}
            allowClear
          >
            {channels.map(channel => (
              <Option key={channel.id} value={channel.id}>
                {channel.name}
              </Option>
            ))}
          </Select>
          <Select
            placeholder="Filter by status"
            value={filters.status}
            onChange={(value) => setFilters({ ...filters, status: value })}
            style={{ width: 150 }}
            allowClear
          >
            <Option value="draft">Draft</Option>
            <Option value="active">Active</Option>
            <Option value="paused">Paused</Option>
            <Option value="completed">Completed</Option>
            <Option value="cancelled">Cancelled</Option>
          </Select>
        </Space>
      </div>

      <div className="campaign-table">
        <Table
          columns={columns}
          dataSource={campaigns}
          rowKey="id"
          loading={loading}
          pagination={{
            total: campaigns.length,
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} campaigns`,
          }}
        />
      </div>
    </div>
  );
};

export default Campaigns;