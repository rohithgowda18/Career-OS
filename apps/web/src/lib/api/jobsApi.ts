import restClient from '../restClient';

export interface SavedJob {
  id: number;
  userId?: number;
  company: string;
  title: string;
  location?: string;
  jobType?: string;
  salaryRange?: string;
  source?: string;
  applyUrl?: string;
  tags?: string;
  status: 'DISCOVERED' | 'SAVED' | 'APPLIED' | 'ARCHIVED' | string;
  description?: string;
  createdAt?: string;
}

export interface JobFeedItem {
  externalId?: string;
  company: string;
  title: string;
  location?: string;
  jobType?: string;
  salaryRange?: string;
  applyUrl?: string;
  source?: string;
  tags?: string;
}

export const jobsApi = {
  list: async (status?: string) =>
    (await restClient.get<SavedJob[]>('/api/jobs', { params: status ? { status } : undefined })).data,
  save: async (data: Partial<SavedJob>) => (await restClient.post<SavedJob>('/api/jobs', data)).data,
  update: async (id: number, data: Partial<SavedJob>) =>
    (await restClient.put<SavedJob>(`/api/jobs/${id}`, data)).data,
  delete: async (id: number) => (await restClient.delete(`/api/jobs/${id}`)).data,
  feed: async (query = 'software engineer') =>
    (await restClient.get<JobFeedItem[]>('/api/jobs/feed', { params: { query } })).data,
};
