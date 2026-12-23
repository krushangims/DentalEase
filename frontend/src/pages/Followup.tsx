import { statusLabel } from '../i18n';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, FormGroup, MenuItem, Stack, Step, StepLabel, Stepper, Switch, TextField, Typography,
  useMediaQuery, useTheme,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import DynamicPage from '../components/DynamicPage';
import { generatePageSpecs, PAGE_SECTION_RULES } from '../utils/pageSpecGenerator';
import { useAppTheme } from '../hooks/useAppTheme';
import { apiGet, apiPost } from '../apiWithMock';
import api from '../api';
import { loadSession, isStaff as roleIsStaff } from '../auth/session';
import { useToast } from '../components/ToastProvider';

const asList = (raw: any): any[] =>
  Array.isArray(raw) ? raw : (raw?.items || raw?.results || raw?.data || []);

// the states a follow-up can be in (the Follow-Ups list's own)
const FOLLOWUP_STATES = ['Scheduled', 'Reminder sent', 'Due', 'Completed', 'Missed', 'Cancelled'];
const PAGE_SIZE = 25;

const fmtDay = (v: any): string => {
  if (v === null || v === undefined || v === '') return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v)
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

const patientName = (p: any): string => {
  const full = [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim();
  return full || String(p?.name || '').trim() || `Patient #${p?.id}`;
};

const channelWord = (c: string) => (c === 'sms' ? 'text' : c === 'in-app' ? 'in the app' : c);

const errText = (e: any, fallback: string): string => {
  const d = e?.response?.data?.detail;
  if (typeof d === 'string' && d.length < 160) return d;
  return fallback;
};

const STEPS = ['Patient', 'Due date and reason', 'Reminder'];

const Followup: React.FC = () => {
  const theme = useAppTheme();
  const muiTheme = useTheme();
  const isSmall = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const navigate = useNavigate();
  const showToast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [staff, setStaff] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [patientsError, setPatientsError] = useState('');
  const [channels, setChannels] = useState<string[] | null>(null);
  const [version, setVersion] = useState(0);
  // the list's query, sent to the server
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [listBusy, setListBusy] = useState(false);

  // New follow-up stepper (staff only)
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [patientId, setPatientId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reason, setReason] = useState('');
  const [wantReminder, setWantReminder] = useState(false);
  const [remindAt, setRemindAt] = useState('');
  const [remindLabel, setRemindLabel] = useState('Follow-up visit at DentalEase');
  const [remindChannels, setRemindChannels] = useState<string[]>(['in-app']);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  // The follow-ups themselves: status filter and paging go to the server.
  const loadList = useCallback(async () => {
    setListBusy(true);
    const params: Record<string, any> = { page, limit: PAGE_SIZE };
    if (statusFilter) params.status = statusFilter;
    try {
      const r = await api.get('/api/follow-ups', { params });
      setItems(asList(r.data));
      setTotal(typeof r.data?.total === 'number' ? r.data.total : null);
      setLoadError('');
    } catch {
      setItems([]);
      setTotal(null);
      setLoadError('The request failed: the follow-ups could not be loaded. Try again later.');
    } finally {
      setListBusy(false);
      setVersion(v => v + 1);
    }
  }, [page, statusFilter]);

  const load = loadList;

  // Who is signed in, how reminders go out, and (for staff) the patients to choose from.
  useEffect(() => {
    loadSession().then(session => {
      const isStaffUser = roleIsStaff(session.role);
      setStaff(isStaffUser);
      if (isStaffUser) {
        api.get('/api/patients', { params: { limit: 100 } })
          .then(r => { setPatients(asList(r.data)); setPatientsError(''); })
          .catch(() => setPatientsError('The patient list could not be loaded, so a new follow-up cannot be added here.'));
      }
    });
    apiGet('/api/notify/channels')
      .then(r => setChannels(Array.isArray(r.data?.channels) ? r.data.channels : ['in-app']))
      .catch(() => setChannels(null));
  }, []);

  useEffect(() => {
    loadList().finally(() => setLoading(false));
  }, [loadList]);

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
    const pid = 'followup';
    const pidH = 'followup';
    if (!specs.find(s => s.pageId === pid || s.pageId === pidH)) {
      // Fallback: use PAGE_SECTION_RULES (imported at top) or a basic spec
      const fallbackSections = PAGE_SECTION_RULES[pid] || PAGE_SECTION_RULES[pidH];
      if (fallbackSections) specs.push({ pageId: pid, sections: fallbackSections });
      else specs.push({ pageId: pid, sections: [{ type: 'progress_tracker' as any, title: 'Progress', order: 1, gridSpan: 12, config: {} }, { type: 'data_table' as any, title: 'Follow-ups & Reminders', order: 2, gridSpan: 12, config: { columns: ['ID', 'Name', 'Date', 'Status', 'Actions'], rows: [] } }] });
    }
    return specs;
  }, []);

  const patientById = useMemo(() => {
    const m: Record<string, any> = {};
    patients.forEach(p => { m[String(p.id)] = p; });
    return m;
  }, [patients]);

  const spec = useMemo(() => {
    const base = pageSpecs.find(s => s.pageId === 'followup' || s.pageId === 'followup');
    if (!base) return undefined;
    // The first cell is the record's id: the row actions act on it.
    const columns = ['ID', 'Reference', 'Patient', 'Due', 'Reason', 'Reminder sent', 'Status'];
    const rows = items.map((r: any) => {
      const p = patientById[String(r?.patient_id ?? '')];
      const who = p ? patientName(p)
        : (r?.patient_name || (r?.patient_id != null && r.patient_id !== '' ? `Patient #${r.patient_id}` : '—'));
      return [
        String(r?.id ?? ''),
        String(r?.followup_id || '—'),
        String(who),
        fmtDay(r?.scheduled_date),
        String(r?.notes || '—'),
        r?.reminder_sent == null ? '—' : r.reminder_sent ? 'Yes' : 'No',
        r?.status ? statusLabel(r.status) : '—',
      ];
    });
    return {
      ...base,
      sections: base.sections.map((sec: any) =>
        sec.type === 'data_table'
          ? { ...sec, config: { ...sec.config, columns, rows } }
          : sec),
    };
  }, [pageSpecs, items, patientById]);

  const rowById = useCallback((id: string) => items.find((r: any) => String(r?.id) === String(id)), [items]);

  const cancelReminders = useCallback(async (ids: string[]) => {
    let cancelled = 0;
    for (const id of ids) {
      try { await apiPost(`/api/reminders/${encodeURIComponent(id)}/cancel`, {}); cancelled += 1; } catch { /* already gone or stopped */ }
    }
    return cancelled;
  }, []);

  const rowActions = useMemo(() => staff ? [
    {
      label: 'Completed',
      onClick: async (id: string) => {
        const row = rowById(id);
        if (!row) return;
        try {
          await api.put('/api/follow-ups/' + encodeURIComponent(id), { ...row, status: 'Completed' });
          showToast('Follow-up marked as completed.', 'success');
        } catch (e: any) {
          showToast(errText(e, 'The follow-up could not be updated.'), 'error');
        }
        await load();
      },
    },
    {
      label: 'Missed',
      onClick: async (id: string) => {
        const row = rowById(id);
        if (!row) return;
        try {
          await api.put('/api/follow-ups/' + encodeURIComponent(id), { ...row, status: 'Missed' });
          showToast('Follow-up marked as missed.', 'success');
        } catch (e: any) {
          showToast(errText(e, 'The follow-up could not be updated.'), 'error');
        }
        await load();
      },
    },
    { label: 'Delete', onClick: (id: string) => setConfirmDelete(id) },
  ] : undefined, [staff, showToast, load, rowById]);

  const doDelete = async () => {
    const id = confirmDelete;
    setConfirmDelete(null);
    if (!id) return;
    try {
      await api.delete('/api/follow-ups/' + encodeURIComponent(id));
      showToast('Follow-up deleted.', 'success');
    } catch (e: any) {
      showToast(errText(e, 'The follow-up could not be deleted.'), 'error');
    }
    await load();
  };

  // ── New follow-up ──
  const selectedPatient = patientById[patientId];
  const patientAccount = selectedPatient?.user_id != null && selectedPatient?.user_id !== '' ? String(selectedPatient.user_id) : '';
  const configured = channels || ['in-app'];
  const onlyInApp = channels !== null && !channels.some(c => c !== 'in-app');

  const resetForm = () => {
    setStep(0); setPatientId(''); setDueDate(''); setReason(''); setWantReminder(false);
    setRemindAt(''); setRemindLabel('Follow-up visit at DentalEase'); setRemindChannels(['in-app']); setFormError('');
  };

  const canNext = step === 0 ? !!patientId
    : step === 1 ? !!dueDate && !!reason.trim()
    : !wantReminder || (!!remindAt && !!remindLabel.trim() && remindChannels.length > 0);

  const save = async () => {
    setSaving(true);
    setFormError('');
    let reminderIds: string[] = [];
    try {
      if (wantReminder && patientAccount) {
        const r = await apiPost('/api/reminders', {
          user_id: patientAccount, due: remindAt, channels: remindChannels, label: remindLabel.trim(),
        });
        reminderIds = asList(r.data).map((x: any) => String(x.id));
      }
    } catch (e: any) {
      setFormError(errText(e, 'The reminder could not be scheduled. Nothing was saved.'));
      setSaving(false);
      return;
    }
    try {
      await api.post('/api/follow-ups', {
        // the follow-up's own reference, made when it is created
        followup_id: 'FU-' + Date.now().toString(36).toUpperCase(),
        patient_id: patientId,
        scheduled_date: dueDate,
        notes: reason.trim(),
        // a scheduled reminder has not gone out yet
        reminder_sent: false,
        status: 'Scheduled',
      });
    } catch (e: any) {
      if (reminderIds.length) await cancelReminders(reminderIds);
      setFormError(errText(e, 'The follow-up could not be saved.') + (reminderIds.length ? ' Its reminder was cancelled.' : ''));
      setSaving(false);
      return;
    }
    setSaving(false);
    setOpen(false);
    resetForm();
    showToast(reminderIds.length
      ? 'Follow-up saved. The reminder is scheduled and has not been sent yet.'
      : 'Follow-up saved. No reminder was set.', 'success');
    await load();
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!spec) return <Box sx={{ p: 3 }}>No page spec found for Follow-ups & Reminders.</Box>;

  const deliveryLine = channels === null
    ? 'Could not check how reminders are delivered. Nothing is marked sent unless it was.'
    : onlyInApp
      ? 'No email or text will be sent; the patient sees it when they sign in.'
      : `Reminders can go out by ${configured.map(channelWord).join(', ')}. A reminder shows "Sent" only once it has gone.`;

  return (
    <Box>
      <Stack spacing={1.5} sx={{ mb: 2 }}>
        <Alert severity={onlyInApp || channels === null ? 'info' : 'success'}>{deliveryLine}</Alert>
        {loadError && <Alert severity="error">{loadError}</Alert>}
        {staff && patientsError && <Alert severity="warning">{patientsError}</Alert>}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between">
          <Typography variant="body2" color="text.secondary">
            {items.length === 0 && !loadError && !statusFilter
              ? (staff ? 'No follow-ups yet. Use "New follow-up" to add the first one.' : 'No follow-ups yet.')
              : (staff ? '' : 'Your follow-ups, as your dental team scheduled them.')}
          </Typography>
          {staff && (
            <Button variant="contained" disabled={!!patientsError} onClick={() => { resetForm(); setOpen(true); }}
              sx={{ textTransform: 'none' }}>
              New follow-up
            </Button>
          )}
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
          <TextField select size="small" label="Status" value={statusFilter} sx={{ minWidth: 200 }}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
            <MenuItem value="">All</MenuItem>
            {FOLLOWUP_STATES.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </TextField>
          {listBusy && <CircularProgress size={20} aria-label="Loading" />}
          {statusFilter && !listBusy && !loadError && items.length === 0 && (
            <Typography variant="body2" color="text.secondary">No follow-ups with this status.</Typography>
          )}
        </Stack>
      </Stack>

      <DynamicPage key={version} spec={{ ...spec, title: "Follow-ups & Reminders" }} config={config} seed="followup"
        onNavigate={handleNavigate} onToast={showToast} rowActions={rowActions} />

      {/* Paging, only when the server reports more than one page. */}
      {total !== null && total > PAGE_SIZE && (
        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Showing {(page - 1) * PAGE_SIZE + 1}&ndash;{Math.min(page * PAGE_SIZE, total)} of {total}
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" disabled={page <= 1 || listBusy}
              onClick={() => setPage(p => Math.max(1, p - 1))}>Previous</Button>
            <Button size="small" variant="outlined" disabled={page * PAGE_SIZE >= total || listBusy}
              onClick={() => setPage(p => p + 1)}>Next</Button>
          </Stack>
        </Stack>
      )}

      {staff && (
        <Dialog open={open} onClose={() => !saving && setOpen(false)} fullWidth maxWidth="sm" fullScreen={isSmall}>
          <DialogTitle>New follow-up</DialogTitle>
          <DialogContent>
            <Stepper activeStep={step} alternativeLabel={!isSmall} orientation={isSmall ? 'vertical' : 'horizontal'} sx={{ my: 2 }}>
              {STEPS.map(s => <Step key={s}><StepLabel>{s}</StepLabel></Step>)}
            </Stepper>

            {step === 0 && (
              <Stack spacing={2}>
                {patients.length === 0 ? (
                  <Alert severity="info">No patients yet. Register a patient first.</Alert>
                ) : (
                  <TextField select fullWidth label="Patient" value={patientId} onChange={e => setPatientId(e.target.value)}>
                    {patients.map(p => <MenuItem key={p.id} value={String(p.id)}>{patientName(p)}</MenuItem>)}
                  </TextField>
                )}
                {patientId && !patientAccount && (
                  <Alert severity="warning">
                    This patient has no sign-in account, so they will not see this follow-up and no reminder can be sent to them.
                  </Alert>
                )}
              </Stack>
            )}

            {step === 1 && (
              <Stack spacing={2}>
                <TextField type="date" fullWidth label="Due date" value={dueDate}
                  onChange={e => setDueDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                <TextField fullWidth multiline minRows={3} label="Reason" value={reason}
                  onChange={e => setReason(e.target.value)} />
              </Stack>
            )}

            {step === 2 && (
              <Stack spacing={2}>
                {!patientAccount ? (
                  <Alert severity="info">No reminder can be set: this patient has no sign-in account.</Alert>
                ) : (
                  <>
                    <FormControlLabel control={<Switch checked={wantReminder} onChange={e => setWantReminder(e.target.checked)} />}
                      label="Schedule a reminder (optional)" />
                    {wantReminder && (
                      <>
                        <TextField type="datetime-local" fullWidth label="Remind at (clinic time)" value={remindAt}
                          onChange={e => setRemindAt(e.target.value)} InputLabelProps={{ shrink: true }} />
                        <TextField fullWidth label="Reminder text" value={remindLabel} inputProps={{ maxLength: 160 }}
                          onChange={e => setRemindLabel(e.target.value)}
                          helperText="Keep clinical details out: this text may go out by email or text." />
                        <FormGroup>
                          {configured.map(c => (
                            <FormControlLabel key={c} label={c === 'in-app' ? 'In the app' : c === 'sms' ? 'Text message' : 'Email'}
                              control={<Checkbox checked={remindChannels.includes(c)}
                                onChange={e => setRemindChannels(prev => e.target.checked ? [...prev, c] : prev.filter(x => x !== c))} />} />
                          ))}
                        </FormGroup>
                        {onlyInApp && <Alert severity="info">No email or text will be sent; the patient sees it when they sign in.</Alert>}
                      </>
                    )}
                  </>
                )}
              </Stack>
            )}

            {formError && <Alert severity="error" sx={{ mt: 2 }}>{formError}</Alert>}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
            <Button onClick={() => setOpen(false)} disabled={saving} sx={{ textTransform: 'none' }}>Cancel</Button>
            {step > 0 && <Button onClick={() => setStep(s => s - 1)} disabled={saving} sx={{ textTransform: 'none' }}>Back</Button>}
            {step < STEPS.length - 1
              ? <Button variant="contained" disabled={!canNext} onClick={() => setStep(s => s + 1)} sx={{ textTransform: 'none' }}>Next</Button>
              : <Button variant="contained" disabled={!canNext || saving} onClick={save} sx={{ textTransform: 'none' }}>
                  {saving ? 'Saving…' : 'Save follow-up'}
                </Button>}
          </DialogActions>
        </Dialog>
      )}

      <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} fullWidth maxWidth="xs">
        <DialogTitle>Delete this follow-up?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">A reminder still waiting to go out for it is cancelled too. This cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)} sx={{ textTransform: 'none' }}>Keep it</Button>
          <Button color="error" variant="contained" onClick={doDelete} sx={{ textTransform: 'none' }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Followup;
