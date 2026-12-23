import { statusLabel } from '../i18n';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Box, CircularProgress, Button, Stack, Typography, Alert } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import DynamicPage, { RowAction } from '../components/DynamicPage';
import { generatePageSpecs, PAGE_SECTION_RULES } from '../utils/pageSpecGenerator';
import { useAppTheme } from '../hooks/useAppTheme';
import { apiGet, apiPost } from '../apiWithMock';
import { useToast } from '../components/ToastProvider';
import { loadSession, isStaff } from '../auth/session';

/** The server's own short message when it gave one, otherwise ours. */
const errText = (e: any, fallback: string) => {
  const d = e?.response?.data?.detail;
  return typeof d === 'string' && d.length < 120 ? d : fallback;
};

const AppointmentWorkflow: React.FC = () => {
  const theme = useAppTheme();
  const navigate = useNavigate();
  const showToast = useToast();
  const [bookings, setBookings] = useState<any[]>([]);
  const [staff, setStaff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [version, setVersion] = useState(0);

  // The real bookings: the API limits a patient to their own.
  const load = useCallback(() => {
    return apiGet('/api/scheduling/bookings')
      .then(r => {
        const d: any = r.data;
        setBookings(Array.isArray(d) ? d : (d?.items || []));
        setLoadError('');
      })
      .catch(() => setLoadError('Appointments could not be loaded. Try again later.'))
      .finally(() => setVersion(v => v + 1));
  }, []);

  useEffect(() => {
    Promise.all([
      load(),
      loadSession().then(s => setStaff(isStaff(s.role))).catch(() => setStaff(false)),
      // kept: the page's original call, so nothing that used it is removed
      apiGet('/api/appointment_workflow').catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [load]);

  const handleNavigate = useCallback((pageId: string) => {
    const route = '/' + pageId.replace(/_/g, '-');
    navigate(route);
    showToast('Navigating to ' + pageId.replace(/_/g, ' '), 'info');
  }, [navigate, showToast]);

  const config = useMemo(() => ({
    theme,
    appName: 'DentalEase',
    navigation: [],
    pages: [],
    complianceBadges: [],
    designStyle: 'clinical',
    layoutType: 'classic_sidebar',
    userRole: '',
    userDisplayName: '',
    isMobile: false,
    archetype: null,
  }), [theme]);

  const pageSpecs = useMemo(() => {
    const specs = generatePageSpecs(["patient_management", "ehr", "appointment_scheduling", "billing", "prescription_management", "user_management", "session_notes", "treatment_plans", "health_monitoring", "medical_imaging", "discharge_planning", "staff_scheduling", "dental_charting", "dental_imaging", "health_goals", "subscription_billing", "patient_portal", "telemedicine"]);
    // Ensure this page always has a spec even if no feature maps to it
    const pid = 'appointment_workflow';
    const pidH = 'appointment-workflow';
    if (!specs.find(s => s.pageId === pid || s.pageId === pidH)) {
      // Fallback: use PAGE_SECTION_RULES (imported at top) or a basic spec
      const fallbackSections = PAGE_SECTION_RULES[pid] || PAGE_SECTION_RULES[pidH];
      if (fallbackSections) specs.push({ pageId: pid, sections: fallbackSections });
      else specs.push({ pageId: pid, sections: [{ type: 'progress_tracker' as any, title: 'Progress', order: 1, gridSpan: 12, config: {} }, { type: 'data_table' as any, title: 'Appointment Booking', order: 2, gridSpan: 12, config: { columns: ['ID', 'Name', 'Date', 'Status', 'Actions'], rows: [] } }] });
    }
    return specs;
  }, []);

  // One row per booking. The first cell is the booking's reference, so a
  // row action knows which booking it acts on; Patient only for the staff.
  const spec = useMemo(() => {
    const base = pageSpecs.find(s => s.pageId === 'appointment_workflow' || s.pageId === 'appointment-workflow');
    if (!base) return undefined;
    const columns = ['Ref', 'Date and time', 'Service', 'With', ...(staff ? ['Patient'] : []), 'Status', 'Actions'];
    const cell = (v: any) => (v === null || v === undefined || v === '' ? '—' : String(v));
    const rows = bookings.map((b: any) => [
      cell(b?.number || (b?.id != null ? `#${b.id}` : '')),
      cell(b?.start || [b?.date, b?.time].filter(Boolean).join(' ')),
      cell(b?.service_name),
      cell(b?.staff_name),
      ...(staff ? [cell(b?.customer_name)] : []),
      b?.status ? statusLabel(b.status) : '—',
      '',
    ]);
    return {
      ...base,
      sections: base.sections.map((sec: any) =>
        sec.type === 'data_table'
          ? { ...sec, title: 'Appointments', config: { ...sec.config, columns, rows } }
          : sec),
    };
  }, [pageSpecs, bookings, staff]);

  const bookingFor = useCallback((ref: string) => {
    const r = String(ref || '').trim();
    return bookings.find((b: any) => (b?.number && b.number === r) || `#${b?.id}` === r);
  }, [bookings]);

  const act = useCallback(async (fn: () => Promise<any>, ok: string, fail: string) => {
    try {
      await fn();
      showToast(ok, 'success');
    } catch (e: any) {
      showToast(errText(e, fail), 'error');
    } finally {
      await load();
    }
  }, [load, showToast]);

  const rowActions: RowAction[] = useMemo(() => {
    const list: RowAction[] = [
      {
        label: 'Cancel',
        onClick: (id: string) => {
          const b = bookingFor(id);
          if (!b) return;
          if (b.status !== 'booked') { showToast('This appointment can no longer be changed.', 'info'); return; }
          if (!window.confirm('Cancel this appointment?')) return;
          act(() => apiPost(`/api/scheduling/bookings/${b.id}/cancel`, { reason: '' }),
            'Appointment cancelled.', 'The appointment could not be cancelled.');
        },
      },
    ];
    if (staff) {
      // The API records the outcome of a visit as completed or no-show.
      list.push(
        {
          label: 'Completed',
          onClick: (id: string) => {
            const b = bookingFor(id);
            if (!b) return;
            act(() => apiPost(`/api/scheduling/bookings/${b.id}/status`, { status: 'completed' }),
              'Appointment marked completed.', 'The appointment could not be updated.');
          },
        },
        {
          label: 'No-show',
          onClick: (id: string) => {
            const b = bookingFor(id);
            if (!b) return;
            act(() => apiPost(`/api/scheduling/bookings/${b.id}/status`, { status: 'no_show' }),
              'Appointment marked as no-show.', 'The appointment could not be updated.');
          },
        },
      );
    }
    return list;
  }, [bookingFor, act, staff, showToast]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!spec) return <Box sx={{ p: 3 }}>No page spec found for Appointment Booking.</Box>;

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2, alignItems: { xs: 'stretch', sm: 'center' } }}>
        <Button variant="contained" onClick={() => navigate(staff ? '/schedule-board' : '/book-visit')}
          sx={{ textTransform: 'none', fontWeight: 600, borderRadius: `${theme.borderRadius}px` }}>
          Book an appointment
        </Button>
        {bookings.length === 0 && !loadError && (
          <Typography sx={{ color: theme.textSecondary }}>No appointments yet.</Typography>
        )}
      </Stack>
      {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}

      <DynamicPage key={version} spec={{ ...spec, title: "Appointment Booking" }} config={config}
        seed="appointment_workflow" onNavigate={handleNavigate} onToast={showToast} rowActions={rowActions} />
    </Box>
  );
};

export default AppointmentWorkflow;
