import api from '../api';

export const healthMonitoringService = {
  list: () =>
    api.get<any[]>('/health'),
};

export default healthMonitoringService;
