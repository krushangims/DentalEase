import { statusLabel, tx } from '../i18n';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, CircularProgress, Alert, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  Stepper, Step, StepLabel, TextField, MenuItem, Typography, Stack, useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import DynamicPage from '../components/DynamicPage';
import { generatePageSpecs, PAGE_SECTION_RULES } from '../utils/pageSpecGenerator';
import { useAppTheme } from '../hooks/useAppTheme';
import { apiGet, apiPost } from '../apiWithMock';
import api from '../api';
import { useToast } from '../components/ToastProvider';

const STEPS = ['Patient', 'Prescription', 'Charges', 'Payment', 'Done'];
// the states a prescription can be in (the Prescriptions list's own)
const RX_STATES = ['Draft', 'Issued', 'Sent to pharmacy', 'Expired', 'Cancelled'];
const PAGE_SIZE = 25;
const todayIso = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** The server's own words for a failed request, never a guess. */
function serverError(err: any, fallback: string): string {
  const d = err?.response?.data?.detail;
  if (typeof d === 'string' && d) return d;
  if (Array.isArray(d) && d.length) return d.map((x: any) => x?.msg || String(x)).join('; ');
  if (!err?.response) return 'The server could not be reached. Nothing was saved.';
  return fallback;
}

function listOf(raw: any): any[] {
  return Array.isArray(raw) ? raw : (raw?.items || raw?.results || raw?.data || []);
}

function patientLabel(p: any): string {
  const n = `${p?.first_name || ''} ${p?.last_name || ''}`.trim() || p?.name || '';
  return n || `Patient #${p?.id}`;
}

const PrescriptionWorkflow: React.FC = () => {
  const theme = useAppTheme();
  const muiTheme = useTheme();
  const isSmall = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const navigate = useNavigate();
  const showToast = useToast();
  const [items, setItems] = useState<any>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [version, setVersion] = useState(0);

  // Start dialog
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [stepError, setStepError] = useState('');
  const [patients, setPatients] = useState<any[]>([]);
  const [patientsError, setPatientsError] = useState('');
  const [patientId, setPatientId] = useState('');
  const [medications, setMedications] = useState('');
  const [rxNotes, setRxNotes] = useState('');
  const [prescription, setPrescription] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [chargeDesc, setChargeDesc] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [invoice, setInvoice] = useState<any>(null);
  const [skippedInvoice, setSkippedInvoice] = useState(false);
  const [gateway, setGateway] = useState<any>(null);
  const [gatewayError, setGatewayError] = useState('');
  const [saved, setSaved] = useState(false);
  // the list's query, sent to the server
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [myId, setMyId] = useState('');

  // The prescriptions themselves; status filter and paging go to the server.
  const load = useCallback(() => {
    setLoading(true);
    setLoadError('');
    const params: Record<string, any> = { page, limit: PAGE_SIZE };
    if (statusFilter) params.status = statusFilter;
    return api.get('/api/prescriptions', { params })
      .then(r => { setItems(r.data); setTotal(typeof r.data?.total === 'number' ? r.data.total : null); })
      .catch(err => { setItems([]); setTotal(null); setLoadError(serverError(err, 'The request failed: prescriptions could not be loaded.')); })
      .finally(() => { setLoading(false); setVersion(v => v + 1); });
  }, [page, statusFilter]);

  useEffect(() => { load(); }, [load]);

  // the prescriber (the signed-in user) and the patients, to name rows
  useEffect(() => {
    apiGet('/api/auth/me').then(r => {
      const u: any = r.data?.user ?? r.data;
      if (u?.id != null) setMyId(String(u.id));
    }).catch(() => setMyId(''));
    api.get('/api/patients', { params: { limit: 100 } })
      .then(r => setPatients(listOf(r.data)))
      .catch(() => {});
  }, []);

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
    const pid = 'prescription_workflow';
    const pidH = 'prescription-workflow';
    if (!specs.find(s => s.pageId === pid || s.pageId === pidH)) {
      // Fallback: use PAGE_SECTION_RULES (imported at top) or a basic spec
      const fallbackSections = PAGE_SECTION_RULES[pid] || PAGE_SECTION_RULES[pidH];
      if (fallbackSections) specs.push({ pageId: pid, sections: fallbackSections });
      else specs.push({ pageId: pid, sections: [{ type: 'progress_tracker' as any, title: 'Progress', order: 1, gridSpan: 12, config: {} }, { type: 'data_table' as any, title: 'Prescription & Billing', order: 2, gridSpan: 12, config: { columns: ['ID', 'Name', 'Date', 'Status', 'Actions'], rows: [] } }] });
    }
    return specs;
  }, []);

  const rows: any[] = useMemo(() => listOf(items), [items]);

  // The rows this page fetched, in the table this page renders. The first
  // column is the record id, which is what the row actions act on.
  const spec = useMemo(() => {
    const base = pageSpecs.find(s => s.pageId === 'prescription_workflow' || s.pageId === 'prescription-workflow');
    if (!base) return undefined;
    const cell = (v: any) =>
      v === null || v === undefined || v === '' ? '—'
        : typeof v === 'object' ? JSON.stringify(v) : String(v);
    const columns = ['ID', 'Patient', 'Medications', 'Issued', 'Status', 'Actions'].map(c => tx(c));
    const nameFor = (r: any) => {
      const p = patients.find(x => String(x?.id) === String(r?.patient_id));
      return p ? patientLabel(p) : (r?.patient_name || (r?.patient_id != null && r.patient_id !== '' ? `Patient #${r.patient_id}` : ''));
    };
    return {
      ...base,
      sections: base.sections.map((sec: any) =>
        sec.type === 'data_table'
          ? { ...sec, title: tx('Prescriptions'), config: {
                ...sec.config,
                columns,
                // the first cell is the prescription's id: the row actions act on it
                rows: rows.map((r: any) => [
                  cell(r?.id), cell(nameFor(r)), cell(r?.medications), cell(r?.date_issued),
                  r?.status ? statusLabel(r.status) : '—', '',
                ]),
              } }
          : sec),
    };
  }, [pageSpecs, rows, patients]);

  const rowActions = useMemo(() => [
    {
      label: 'Open invoices',
      onClick: () => navigate('/invoices'),
    },
    {
      label: 'Cancel prescription',
      onClick: (id: string) => {
        const r = rows.find((x: any) => String(x?.id) === String(id));
        if (!r) return;
        if (r.status === 'Cancelled') { showToast('This prescription is already cancelled.', 'info'); return; }
        if (!window.confirm('Cancel this prescription? Its invoice, if any, is not changed.')) return;
        api.put('/api/prescriptions/' + encodeURIComponent(id), { ...r, status: 'Cancelled' })
          .then(() => showToast('Prescription cancelled.', 'success'))
          .catch(err => showToast(serverError(err, 'The prescription could not be cancelled.'), 'error'))
          .finally(() => load());
      },
    },
  ], [navigate, showToast, load, rows]);

  // ----- Start dialog -----
  const resetFlow = () => {
    setStep(0); setStepError(''); setBusy(false);
    setPatientId(''); setMedications(''); setRxNotes(''); setPrescription(null);
    setAmount(''); setChargeDesc(''); setDueDate(''); setInvoice(null); setSkippedInvoice(false);
    setGateway(null); setGatewayError(''); setSaved(false);
  };

  const openStart = () => {
    resetFlow();
    setOpen(true);
    setPatientsError('');
    api.get('/api/patients', { params: { limit: 100 } })
      .then(r => setPatients(listOf(r.data)))
      .catch(err => { setPatients([]); setPatientsError(serverError(err, 'Patients could not be loaded.')); });
  };

  const closeStart = () => {
    if (busy) return;
    setOpen(false);
    if (prescription || invoice) load();
  };

  const selectedPatient = useMemo(
    () => patients.find(p => String(p.id) === String(patientId)),
    [patients, patientId],
  );
  const payerId = selectedPatient?.user_id != null && selectedPatient?.user_id !== '' ? String(selectedPatient.user_id) : '';

  const loadGateway = () => {
    setGatewayError('');
    apiGet('/api/billing/gateway')
      .then(r => setGateway(r.data || {}))
      .catch(err => { setGateway(null); setGatewayError(serverError(err, 'The payment setup could not be read.')); });
  };

  const savePrescription = async () => {
    if (prescription) { setStep(2); return; }
    if (!medications.trim()) { setStepError('Enter the medications.'); return; }
    if (!myId) { setStepError('Your account could not be read, so the prescriber is unknown. Sign in again and retry.'); return; }
    setBusy(true); setStepError('');
    try {
      const r = await apiPost('/api/prescriptions', {
        patient_id: patientId,
        provider_id: myId,
        date_issued: todayIso(),
        medications: medications.trim(),
        notes: rxNotes.trim(),
        status: 'Issued',
      });
      setPrescription(r.data);
      showToast('Prescription recorded in the clinic. It was not sent to a pharmacy.', 'info');
      setStep(2);
    } catch (err) {
      setStepError(serverError(err, 'The prescription could not be saved.'));
    } finally { setBusy(false); }
  };

  const raiseInvoice = async () => {
    if (invoice) { loadGateway(); setStep(3); return; }
    if (!payerId) { setStepError('This patient has no sign-in account, so an invoice cannot be raised to them here.'); return; }
    if (!amount.trim()) { setStepError('Enter the amount.'); return; }
    if (!chargeDesc.trim()) { setStepError('Say what the charge is for.'); return; }
    setBusy(true); setStepError('');
    try {
      const r = await apiPost('/api/billing/invoices', {
        user_id: payerId,
        // the invoice names its prescription, so the two stay linked
        description: (prescription?.id ? `Prescription #${prescription.id}: ` : '') + chargeDesc.trim(),
        amount: amount.trim(),
        due_date: dueDate || null,
      });
      setInvoice(r.data);
      loadGateway();
      setStep(3);
    } catch (err) {
      setStepError(serverError(err, 'The invoice could not be created.'));
    } finally { setBusy(false); }
  };

  const skipInvoice = () => {
    setSkippedInvoice(true); setStepError('');
    setStep(4);
  };

  // The prescription and its invoice were each saved at their own step;
  // finishing only closes the flow and shows the list again.
  const finish = () => {
    setSaved(true);
    showToast(invoice ? 'Prescription and invoice saved.' : 'Prescription saved. No invoice was created.', 'success');
    setOpen(false);
    load();
  };

  const money = (cents: any, ccy: any) => {
    const n = Number(cents);
    if (!Number.isFinite(n)) return '';
    return `${(n / 100).toFixed(2)} ${ccy || ''}`.trim();
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <Stack spacing={2}>
            {patientsError && <Alert severity="error">{patientsError}</Alert>}
            {!patientsError && patients.length === 0 && (
              <Alert severity="info">There are no patients yet. Register a patient first.</Alert>
            )}
            <TextField select fullWidth label="Patient" value={patientId}
              onChange={e => setPatientId(e.target.value)} disabled={!patients.length}>
              {patients.map(p => (
                <MenuItem key={p.id} value={String(p.id)}>{patientLabel(p)}</MenuItem>
              ))}
            </TextField>
          </Stack>
        );
      case 1:
        return (
          <Stack spacing={2}>
            <Alert severity="info">
              The prescription is recorded in the clinic only. It is NOT sent to a pharmacy, because no
              e-prescribing service is connected.
            </Alert>
            <TextField fullWidth multiline minRows={3} label="Medications" value={medications}
              onChange={e => setMedications(e.target.value)} disabled={!!prescription} required />
            <TextField fullWidth multiline minRows={2} label="Notes" value={rxNotes}
              onChange={e => setRxNotes(e.target.value)} disabled={!!prescription} />
            {prescription && (
              <Alert severity="success">
                Prescription #{prescription.id} recorded in the clinic. It was not sent to a pharmacy.
              </Alert>
            )}
          </Stack>
        );
      case 2:
        return (
          <Stack spacing={2}>
            {!payerId && (
              <Alert severity="warning">
                This patient has no sign-in account, so an invoice cannot be raised to them here.
                You can skip this step; no invoice will be created.
              </Alert>
            )}
            <TextField fullWidth label="Amount" value={amount} inputProps={{ inputMode: 'decimal' }}
              onChange={e => setAmount(e.target.value)} disabled={!!invoice || !payerId} required />
            <TextField fullWidth multiline minRows={2} label="What the charge is for" value={chargeDesc}
              onChange={e => setChargeDesc(e.target.value)} disabled={!!invoice || !payerId} required />
            <TextField fullWidth type="date" label="Due date (optional)" value={dueDate}
              InputLabelProps={{ shrink: true }}
              onChange={e => setDueDate(e.target.value)} disabled={!!invoice || !payerId} />
            {invoice && (
              <Alert severity="success">
                Invoice {invoice.number} created for {money(invoice.amount_cents, invoice.currency)}. It is unpaid.
              </Alert>
            )}
          </Stack>
        );
      case 3:
        return (
          <Stack spacing={2}>
            {gatewayError && <Alert severity="error">{gatewayError}</Alert>}
            {!gateway && !gatewayError && <Box sx={{ display: 'flex', justifyContent: 'center' }}><CircularProgress size={28} /></Box>}
            {gateway && !gateway.enabled && (
              <Alert severity="warning">
                No card payment was taken. Online payment is not set up, so invoice {invoice?.number} stays unpaid.
              </Alert>
            )}
            {gateway && gateway.enabled && (
              <Alert severity="info">
                No card payment was taken from this screen. Online payment is set up
                {gateway.mode === 'test' ? ' in test mode' : ''}: the patient pays invoice {invoice?.number} from
                Billing &amp; Invoices when signed in, and it stays unpaid until then.
              </Alert>
            )}
            {gateway && gateway.enabled && (
              <Button variant="outlined" onClick={() => navigate('/invoices')} sx={{ alignSelf: 'flex-start' }}>
                Open Billing &amp; Invoices
              </Button>
            )}
          </Stack>
        );
      default:
        return (
          <Stack spacing={1.5}>
            <Typography variant="body2">
              Prescription: {prescription?.id ? `#${prescription.id}, recorded in the clinic only (not sent to a pharmacy)` : 'not recorded'}
            </Typography>
            <Typography variant="body2">
              Invoice: {invoice ? `${invoice.number}, unpaid` : (skippedInvoice ? 'none created' : 'not created')}
            </Typography>
            <Typography variant="body2">Payment: no card payment was taken.</Typography>
            {prescription && <Alert severity="success">Everything above is already saved.</Alert>}
          </Stack>
        );
    }
  };

  const renderActions = () => {
    const back = step > 0 && step < 4 && !busy && !(step === 2 && prescription) && !(step === 3 && invoice);
    return (
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 3, pb: 2 }}>
        <Button onClick={closeStart} disabled={busy}>{saved ? 'Close' : 'Cancel'}</Button>
        {back && <Button onClick={() => { setStepError(''); setStep(s => s - 1); }}>Back</Button>}
        {step === 0 && (
          <Button variant="contained" disabled={!patientId} onClick={() => { setStepError(''); setStep(1); }}>Next</Button>
        )}
        {step === 1 && (
          <Button variant="contained" disabled={busy || (!prescription && !medications.trim())} onClick={savePrescription}>
            {prescription ? 'Next' : 'Save prescription'}
          </Button>
        )}
        {step === 2 && !invoice && (
          <Button onClick={skipInvoice} disabled={busy}>Skip charges</Button>
        )}
        {step === 2 && (
          <Button variant="contained" disabled={busy || (!invoice && !payerId)} onClick={raiseInvoice}>
            {invoice ? 'Next' : 'Create invoice'}
          </Button>
        )}
        {step === 3 && (
          <Button variant="contained" disabled={busy} onClick={() => { setStepError(''); setStep(4); }}>Next</Button>
        )}
        {step === 4 && !saved && (
          <Button variant="contained" disabled={busy} onClick={finish}>Finish</Button>
        )}
      </DialogActions>
    );
  };

  if (loading && version === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!spec) return <Box sx={{ p: 3 }}>No page spec found for Prescription & Billing.</Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5,
        alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', px: { xs: 2, sm: 3 }, pt: 2 }}>
        <Typography variant="body2" color="text.secondary">
          Record a prescription, raise its invoice, and keep the two linked.
        </Typography>
        <Button variant="contained" onClick={openStart}>Start</Button>
      </Box>
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', px: { xs: 2, sm: 3 }, pt: 2 }}>
        <TextField select size="small" label="Status" value={statusFilter} sx={{ minWidth: 200 }}
          onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
          <MenuItem value="">All</MenuItem>
          {RX_STATES.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        {loading && <CircularProgress size={20} aria-label="Loading" />}
      </Box>
      {loadError && (
        <Alert severity="error" sx={{ mx: { xs: 2, sm: 3 }, mt: 2 }}
          action={<Button color="inherit" size="small" onClick={() => load()}>Try again</Button>}>
          {loadError}
        </Alert>
      )}
      {!loadError && !loading && rows.length === 0 && (
        <Alert severity="info" sx={{ mx: { xs: 2, sm: 3 }, mt: 2 }}>
          {statusFilter ? 'No prescriptions with this status.' : 'No prescriptions yet. Use Start to record the first one.'}
        </Alert>
      )}
      <DynamicPage key={version} spec={{ ...spec, title: "Prescription & Billing" }} config={config}
        seed="prescription_workflow" onNavigate={handleNavigate} onToast={showToast} rowActions={rowActions} />
      {/* Paging, only when the server reports more than one page. */}
      {total !== null && total > PAGE_SIZE && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', px: { xs: 2, sm: 3 }, py: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Showing {(page - 1) * PAGE_SIZE + 1}&ndash;{Math.min(page * PAGE_SIZE, total)} of {total}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" variant="outlined" disabled={page <= 1 || loading}
              onClick={() => setPage(p => Math.max(1, p - 1))}>Previous</Button>
            <Button size="small" variant="outlined" disabled={page * PAGE_SIZE >= total || loading}
              onClick={() => setPage(p => p + 1)}>Next</Button>
          </Box>
        </Box>
      )}

      <Dialog open={open} onClose={closeStart} fullWidth maxWidth="sm" fullScreen={isSmall}>
        <DialogTitle>Prescription &amp; Billing</DialogTitle>
        <DialogContent>
          <Stepper activeStep={step} orientation={isSmall ? 'vertical' : 'horizontal'}
            alternativeLabel={!isSmall} sx={{ mb: 3, mt: 1 }}>
            {STEPS.map(s => <Step key={s}><StepLabel>{s}</StepLabel></Step>)}
          </Stepper>
          {stepError && <Alert severity="error" sx={{ mb: 2 }}>{stepError}</Alert>}
          {renderStep()}
        </DialogContent>
        {renderActions()}
      </Dialog>
    </Box>
  );
};

export default PrescriptionWorkflow;
