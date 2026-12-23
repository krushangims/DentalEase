import api from '../api';
import type { DentalImageSchema } from '../types/api';

export const subscriptionBillingService = {
  list: () =>
    api.get<any[]>('/'),
  getById: (params?: { item_id?: number }) =>
    api.get<any>('/{item_id:int}', { params }),
  create: (data: Record<string, any>) =>
    api.post<any>('/', data),
  update: (data: Record<string, any>) =>
    api.put<any>('/{item_id:int}', data),
  remove: () =>
    api.delete('/{item_id:int}'),
};

export default subscriptionBillingService;
