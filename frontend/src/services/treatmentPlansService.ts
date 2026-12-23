import api from '../api';

export const treatmentPlansService = {
  list: (params?: { include_retired?: boolean }) =>
    api.get<any[]>('/plans', { params }),
  create: (data: Record<string, any>) =>
    api.post<any>('/plans', data),
  update: (pid: string | number, data: Record<string, any>) =>
    api.put<any>(`/plans/${pid}`, data),
};

export default treatmentPlansService;
