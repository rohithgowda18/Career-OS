import restClient from '../restClient';

export interface PlacementListParams {
  page?: number;
  size?: number;
  sort?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
}

export const placementsApi = {
  list: async (params?: PlacementListParams) => {
    const queryParams = {
      page: params?.page ?? 0,
      size: params?.size ?? 20,
      sort: params?.sort ?? 'id,desc',
      status: params?.status,
      startDate: params?.startDate,
      endDate: params?.endDate,
    };
    const response = (await restClient.get('/api/placements', { params: queryParams })).data;
    
    return {
      content: response?.content || [],
      totalElements: response?.totalElements || 0,
      totalPages: response?.totalPages || 0,
      currentPage: response?.number || 0,
      size: response?.size || 20,
    };
  },
  create: async (data: any) => (await restClient.post('/api/placements', data)).data,
  update: async ({ id, ...data }: { id: string | number; [key: string]: any }) => (await restClient.put(`/api/placements/${id}`, data)).data,
  delete: async (id: string | number) => (await restClient.delete(`/api/placements/${id}`)).data,
  getByStatus: async (status: string) => (await restClient.get('/api/placements', { params: { status } })).data,
  getAnalytics: async () => {
    const response = await restClient.get('/api/analytics/placements');
    return response.data;
  },
  getTrends: async () => (await restClient.get('/api/analytics/placements/trends')).data,
  extract: async (emailContent: string) => (await restClient.post('/api/placements/extract', { emailContent })).data,
  analyzeJobFit: async (data: {
    placementId?: number | string;
    companyName?: string;
    role?: string;
    jobDescription?: string;
  }) => (await restClient.post('/api/placements/job-fit', data)).data,
  generateMockInterview: async (data: {
    placementId?: number | string;
    companyName?: string;
    role?: string;
    roundType?: string;
    jobDescription?: string;
  }) => (await restClient.post('/api/placements/mock-interview', data)).data,
  generateOutreach: async (data: {
    placementId?: number | string;
    companyName?: string;
    role?: string;
    recipientType?: string;
    tone?: string;
    jobDescription?: string;
  }) => (await restClient.post('/api/placements/outreach', data)).data,
};
