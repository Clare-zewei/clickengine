import React, { useState, useEffect } from 'react';
import { Form, Input, Select, InputNumber, DatePicker, Switch, Button, message, Card } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { campaignAPI, marketingChannelsAPI } from '../services/api';
import { MarketingChannel, CampaignFormData, CampaignGoal, CampaignStatus } from '../types';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

const CampaignForm: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  
  const [form] = Form.useForm();
  const [channels, setChannels] = useState<MarketingChannel[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);

  useEffect(() => {
    fetchChannels();
    if (isEdit) {
      fetchCampaign();
    }
  }, [id]);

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

  const fetchCampaign = async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      const response = await campaignAPI.getById(parseInt(id));
      if (response.success && response.data) {
        const campaign = response.data;
        form.setFieldsValue({
          ...campaign,
          date_range: campaign.start_date && campaign.end_date
            ? [dayjs(campaign.start_date), dayjs(campaign.end_date)]
            : null,
        });
      }
    } catch (error: any) {
      message.error(error.error || 'Failed to fetch campaign');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      setSubmitLoading(true);
      
      const formData: CampaignFormData = {
        ...values,
        start_date: values.date_range?.[0]?.format('YYYY-MM-DD') || '',
        end_date: values.date_range?.[1]?.format('YYYY-MM-DD') || '',
        actual_ad_spend: values.actual_ad_spend || 0,
        external_costs: values.external_costs || 0,
        campaign_count: values.campaign_count || 1,
        has_human_input: values.has_human_input || false,
      };

      delete (formData as any).date_range;

      if (isEdit) {
        await campaignAPI.update(parseInt(id!), formData);
        message.success('Campaign updated successfully');
      } else {
        await campaignAPI.create(formData);
        message.success('Campaign created successfully');
      }
      
      navigate('/campaigns');
    } catch (error: any) {
      message.error(error.error || `Failed to ${isEdit ? 'update' : 'create'} campaign`);
    } finally {
      setSubmitLoading(false);
    }
  };

  const goalOptions: { label: string; value: CampaignGoal }[] = [
    { label: 'User Registration', value: 'registration' },
    { label: 'Purchase', value: 'purchase' },
    { label: 'Lead Generation', value: 'lead' },
    { label: 'Engagement', value: 'engagement' },
    { label: 'Brand Awareness', value: 'awareness' },
  ];

  const statusOptions: { label: string; value: CampaignStatus }[] = [
    { label: 'Draft', value: 'draft' },
    { label: 'Active', value: 'active' },
    { label: 'Paused', value: 'paused' },
    { label: 'Completed', value: 'completed' },
    { label: 'Cancelled', value: 'cancelled' },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>{isEdit ? 'Edit Campaign' : 'Create New Campaign'}</h1>
        <p>Configure your marketing campaign settings and budget</p>
      </div>

      <div className="form-container">
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            status: 'draft',
            has_human_input: false,
            campaign_count: 1,
          }}
        >
          <Card title="Basic Information" style={{ marginBottom: 16 }}>
            <Form.Item
              name="channel_id"
              label="Marketing Channel"
              rules={[{ required: true, message: 'Please select a marketing channel' }]}
            >
              <Select placeholder="Select marketing channel">
                {channels.map(channel => (
                  <Option key={channel.id} value={channel.id}>
                    {channel.name}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              name="campaign_name"
              label="Campaign Name"
              rules={[
                { required: true, message: 'Please enter campaign name' },
                { max: 200, message: 'Campaign name cannot exceed 200 characters' },
              ]}
            >
              <Input placeholder="e.g., Q4 New User Acquisition" />
            </Form.Item>

            <Form.Item
              name="primary_goal"
              label="Primary Goal"
            >
              <Select placeholder="Select campaign goal">
                {goalOptions.map(goal => (
                  <Option key={goal.value} value={goal.value}>
                    {goal.label}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              name="date_range"
              label="Campaign Duration"
            >
              <RangePicker style={{ width: '100%' }} />
            </Form.Item>

            <Form.Item
              name="status"
              label="Status"
            >
              <Select>
                {statusOptions.map(status => (
                  <Option key={status.value} value={status.value}>
                    {status.label}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Card>

          <Card title="Budget & Costs" style={{ marginBottom: 16 }}>
            <Form.Item
              name="budget"
              label="Total Budget ($)"
              rules={[{ type: 'number', min: 0, message: 'Budget must be a positive number' }]}
            >
              <InputNumber
                style={{ width: '100%' }}
                placeholder="5000"
                precision={2}
                min={0}
              />
            </Form.Item>

            <Form.Item
              name="actual_ad_spend"
              label="Actual Ad Spend ($)"
            >
              <InputNumber
                style={{ width: '100%' }}
                placeholder="4200"
                precision={2}
                min={0}
              />
            </Form.Item>

            <Form.Item
              name="external_costs"
              label="External Design Costs ($)"
            >
              <InputNumber
                style={{ width: '100%' }}
                placeholder="800"
                precision={2}
                min={0}
              />
            </Form.Item>
          </Card>

          <Card title="Additional Settings" style={{ marginBottom: 24 }}>
            <Form.Item
              name="campaign_count"
              label="Number of Ad Groups/Campaigns"
            >
              <InputNumber
                style={{ width: '100%' }}
                placeholder="3"
                min={1}
              />
            </Form.Item>

            <Form.Item
              name="has_human_input"
              label="Has Human Input"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          </Card>

          <div style={{ textAlign: 'center' }}>
            <Button
              onClick={() => navigate('/campaigns')}
              style={{ marginRight: 8 }}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitLoading}
            >
              {isEdit ? 'Update Campaign' : 'Create Campaign'}
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default CampaignForm;