import React, { useState, useEffect, useCallback } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import DynamicPage from '../components/DynamicPage';
import { generatePageSpecs } from '../utils/pageSpecGenerator';
import { useAppTheme } from '../hooks/useAppTheme';
import { apiGet } from '../apiWithMock';
import { useToast } from '../components/ToastProvider';

const StaffScheduling: React.FC = () => {
  const theme = useAppTheme();
  const navigate = useNavigate();
  const showToast = useToast();
  const [items, setItems] = useState<any>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet('/api/staff_scheduling')
      .then((r: any) => setItems(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleNavigate = useCallback((pageId: string) => {
    navigate('/' + pageId.replace(/_/g, '-'));
  }, [navigate]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress />
      </Box>
    );
  }

  const specs = generatePageSpecs(['staff_scheduling']);
  const spec = specs[0] || { pageId: 'staff_scheduling', title: 'Staff Scheduling', sections: [] };

  return (
    <DynamicPage
      spec={spec}
      config={{ theme, appName: '', navigation: [], pages: [], complianceBadges: [],
               designStyle: '', layoutType: 'classic_sidebar', userRole: '',
               userDisplayName: '', isMobile: false, archetype: null } as any}
      seed="staff_scheduling"
      data={{ items }}
      onNavigate={handleNavigate}
      onToast={showToast}
    />
  );
};

export default StaffScheduling;
