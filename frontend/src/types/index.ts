// Marketing Channel Types
export interface MarketingChannel {
  id: number;
  name: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Campaign Types
export interface Campaign {
  id: number;
  channel_id: number;
  channel_name?: string;
  campaign_name: string;
  budget?: number;
  actual_ad_spend?: number;
  external_costs?: number;
  has_human_input?: boolean;
  campaign_count?: number;
  primary_goal?: CampaignGoal;
  start_date?: string;
  end_date?: string;
  status: CampaignStatus;
  created_at: string;
  updated_at: string;
}

export type CampaignGoal = 'registration' | 'purchase' | 'lead' | 'engagement' | 'awareness';
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed' | 'cancelled';

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  count?: number;
  error?: string;
  details?: any[];
}

// Campaign Form Data
export interface CampaignFormData {
  channel_id: number;
  campaign_name: string;
  budget: number;
  actual_ad_spend: number;
  external_costs: number;
  has_human_input: boolean;
  campaign_count: number;
  primary_goal: CampaignGoal;
  start_date: string;
  end_date: string;
  status: CampaignStatus;
}

// Campaign Statistics
export interface CampaignStats {
  total_campaigns: number;
  active_campaigns: number;
  total_budget: number;
  total_spent: number;
  avg_budget: number;
}