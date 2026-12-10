import restClient from '../restClient';

export interface CodingSubmission {
  id: number;
  userId?: number;
  problemTitle: string;
  problemUrl?: string;
  platform: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | string;
  topic: string;
  status: 'SOLVED' | 'ATTEMPTED' | 'REVIEW' | string;
  notes?: string;
  solvedAt?: string;
}

export interface CodingProfile {
  id?: number;
  userId?: number;
  leetcodeUsername?: string;
  githubUsername?: string;
  codeforcesHandle?: string;
  dailyTarget?: number;
}

export interface CodingStats {
  totalProblems: number;
  totalSolved: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  byTopic: Record<string, number>;
  dailyTarget: number;
  profile?: CodingProfile | null;
}

export const codingApi = {
  listProblems: async () => (await restClient.get<CodingSubmission[]>('/api/coding/problems')).data,
  createProblem: async (data: Partial<CodingSubmission>) =>
    (await restClient.post<CodingSubmission>('/api/coding/problems', data)).data,
  updateProblem: async (id: number, data: Partial<CodingSubmission>) =>
    (await restClient.put<CodingSubmission>(`/api/coding/problems/${id}`, data)).data,
  deleteProblem: async (id: number) => (await restClient.delete(`/api/coding/problems/${id}`)).data,
  getStats: async () => (await restClient.get<CodingStats>('/api/coding/stats')).data,
  getProfile: async () => (await restClient.get<CodingProfile>('/api/coding/profile')).data,
  updateProfile: async (data: CodingProfile) =>
    (await restClient.put<CodingProfile>('/api/coding/profile', data)).data,
  syncExternal: async (data?: { leetcodeUsername?: string; githubUsername?: string }) =>
    (await restClient.post<{ leetcodeRecentCount: number; githubEventsToday: number; syncedAt: string }>('/api/coding/sync', data || {})).data,
};
