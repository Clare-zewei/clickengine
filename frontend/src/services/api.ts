import axios from 'axios';
import { ApiResponse, MarketingChannel, Campaign, CampaignFormData, CampaignStats } from '../types';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error.response?.data || error);
  }
);

// Marketing Channels API
export const marketingChannelsAPI = {
  getAll: (activeOnly = false): Promise<ApiResponse<MarketingChannel[]>> =>
    api.get(`/marketing-channels?active=${activeOnly}`),
  
  getById: (id: number): Promise<ApiResponse<MarketingChannel>> =>
    api.get(`/marketing-channels/${id}`),
  
  create: (data: Partial<MarketingChannel>): Promise<ApiResponse<MarketingChannel>> =>
    api.post('/marketing-channels', data),
  
  update: (id: number, data: Partial<MarketingChannel>): Promise<ApiResponse<MarketingChannel>> =>
    api.put(`/marketing-channels/${id}`, data),
  
  delete: (id: number): Promise<ApiResponse<{}>> =>
    api.delete(`/marketing-channels/${id}`),
};

// Campaigns API
export const campaignAPI = {
  getAll: (params?: { channel_id?: number; status?: string; search?: string }): Promise<ApiResponse<Campaign[]>> =>
    api.get('/campaigns', { params }),
  
  getById: (id: number): Promise<ApiResponse<Campaign>> =>
    api.get(`/campaigns/${id}`),
  
  create: (data: CampaignFormData): Promise<ApiResponse<Campaign>> =>
    api.post('/campaigns', data),
  
  update: (id: number, data: Partial<CampaignFormData>): Promise<ApiResponse<Campaign>> =>
    api.put(`/campaigns/${id}`, data),
  
  delete: (id: number): Promise<ApiResponse<{}>> =>
    api.delete(`/campaigns/${id}`),
  
  getStats: (): Promise<ApiResponse<CampaignStats>> =>
    api.get('/campaigns/stats'),
};

export default api;