import { statusLabel, tx } from '../i18n';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, CircularProgress, Paper, Typography, Button, Stepper, Step, StepLabel, TextField, MenuItem,
  Chip, Alert, useMediaQuery, useTheme,
} from '@mui/material';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import { useNavigate } from 'react-router-dom';
import DynamicPage from '../components/DynamicPage';
import { generatePageSpecs, PAGE_SECTION_RULES } from '../utils/pageSpecGenerator';
import { useAppTheme } from '../hooks/useAppTheme';
import { apiGet, apiPost } from '../apiWithMock';
import api from '../api';
import { useToast } from '../components/ToastProvider';

const STEPS = ['Patient', 'Shorthand', 'Draft', 'Save'];
// a clinical note lives on a dental record (its clinical notes); the record's states
const NOTE_STATES = ['Draft', 'Pending review', 'Signed', 'Amended'];
const PAGE_SIZE = 25;
const todayIso = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const listOf = (d: any): any[] => Array.isArray(d) ? d : (d?.items || d?.results || d?.data || []);
const nameOf = (r: any) => r?.full_name || r?.name || [r?.first_name, r?.last_name].filter(Boolean).join(' ') || ('#' + r?.id);
const errorOf = (e: any, fallback: string) => e?.response?.data?.detail ? tx(String(e.response.data.detail)) : fallback;

const Documentation: React.FC = () => {
  const theme = useAppTheme();
  const muiTheme = useTheme();
  const narrow = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const navigate = useNavigate();
  const showToast = useToast();
  const [items, setItems] = useState<any>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [version, setVersion] = useState(0);

  // the "New note" flow
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [patients, setPatients] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [patientId, setPatientId] = useState('');
  const [recordId, setRecordId] = useState('');
  const [complaint, setComplaint] = useState('');
  const [findings, setFindings] = useState('');
  const [procedure, setProcedure] = useState('');
  const [draft, setDraft] = useState<{ model: string; is_mock: boolean; note: string } | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  // the list's query, sent to the server
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [listBusy, setListBusy] = useState(false);

  // The notes are the dental records' clinical notes; status and paging go to the server.
  const load = useCallback(() => {
    setListBusy(true);
    const params: Record<string, any> = { page, limit: PAGE_SIZE };
    if (statusFilter) params.status = statusFilter;
    return api.get('/api/dental-records', { params })
      .then(r => { setItems(r.data); setTotal(typeof r.data?.total === 'number' ? r.data.total : null); setLoadError(''); })
      .catch(() => { setItems([]); setTotal(null); setLoadError(tx('The request failed: the notes could not be loaded.')); })
      .finally(() => { setLoading(false); setListBusy(false); setVersion(v => v + 1); });
  }, [page, statusFilter]);

  useEffect(() => { load(); }, [load]);

  // a chosen patient's own records, asked of the server, for the "add to a visit" choice
  useEffect(() => {
    if (!open || !patientId) { setRecords([]); return; }
    api.get('/api/dental-records', { params: { patient_id: patientId, limit: 100 } })
      .then(r => setRecords(listOf(r.data))).catch(() => setRecords([]));
  }, [open, patientId]);

  const reset = () => {
    setStep(0); setPatientId(''); setRecordId(''); setComplaint(''); setFindings(''); setProcedure('');
    setDraft(null); setBody(''); setError(''); setBusy('');
  };

  // the server was asked for this patient's records; the check keeps a server
  // that ignored the filter from offering another patient's visit
  const patientRecords = useMemo(
    () => records.filter(r => String(r?.patient_id ?? '') === patientId), [records, patientId]);

  const runDraft = async () => {
    setBusy('draft'); setError('');
    try {
      // Only the clinician's own shorthand is sent: no name or other identifier.
      const question = [
        'Rewrite this dental visit shorthand as a short clinical note with the headings Complaint, Findings and Procedure.',
        'Use only what is written here. Add no diagnosis, no treatment and no detail that is not given.',
        complaint.trim() && 'Complaint: ' + complaint.trim(),
        findings.trim() && 'Findings: ' + findings.trim(),
        procedure.trim() && 'Procedure: ' + procedure.trim(),
      ].filter(Boolean).join('\n');
      const r = await api.post('/api/assist/ask', { question });
      setDraft({ model: r.data?.model, is_mock: !!r.data?.is_mock, note: r.data?.note || '' });
      if (!r.data?.is_mock && r.data?.text) setBody(r.data.text);
      setStep(2);
    } catch (e) {
      setError(errorOf(e, tx('The draft could not be made.')));
    } finally { setBusy(''); }
  };

  const save = async (status: 'Draft' | 'Signed') => {
    setBusy('save-' + status); setError('');
    // where the words came from stays with the note
    const provenance = draft && !draft.is_mock ? `\n\n— AI-drafted by ${draft.model}, checked by the clinician.` : '';
    const notes = body.trim() + provenance;
    try {
      const rec = patientRecords.find(r => String(r.id) === recordId);
      if (rec) {
        await api.put('/api/dental-records/' + encodeURIComponent(String(rec.id)), {
          ...rec,
          clinical_notes: rec.clinical_notes ? String(rec.clinical_notes) + '\n\n' + notes : notes,
          status,
        });
      } else {
        await api.post('/api/dental-records', {
          patient_id: patientId,
          visit_date: todayIso(),
          chief_complaint: complaint.trim(),
          clinical_notes: notes,
          status,
        });
      }
      showToast(status === 'Signed' ? tx('Note saved and signed') : tx('Note saved as a draft'), 'success');
      setOpen(false); reset(); load();
    } catch (e) {
      setError(errorOf(e, tx('The note was not saved.')));
    } finally { setBusy(''); }
  };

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
    const pid = 'documentation';
    const pidH = 'documentation';
    if (!specs.find(s => s.pageId === pid || s.pageId === pidH)) {
      // Fallback: use PAGE_SECTION_RULES (imported at top) or a basic spec
      const fallbackSections = PAGE_SECTION_RULES[pid] || PAGE_SECTION_RULES[pidH];
      if (fallbackSections) specs.push({ pageId: pid, sections: fallbackSections });
      else specs.push({ pageId: pid, sections: [{ type: 'progress_tracker' as any, title: 'Progress', order: 1, gridSpan: 12, config: {} }, { type: 'data_table' as any, title: 'AI Clinical Documentation', order: 2, gridSpan: 12, config: { columns: ['ID', 'Name', 'Date', 'Status', 'Actions'], rows: [] } }] });
    }
    return specs;
  }, []);

  const patientName = useMemo(() => {
    const m: Record<string, string> = {};
    patients.forEach(p => { m[String(p.id)] = nameOf(p); });
    return m;
  }, [patients]);

  // The rows this page fetched, in the table this page renders. The first
  // column is the note's id: the row actions use it.
  const rows: any[] = useMemo(() => listOf(items), [items]);
  const spec = useMemo(() => {
    const base = pageSpecs.find(s => s.pageId === 'documentation' || s.pageId === 'documentation');
    if (!base) return undefined;
    const columns = ['ID', 'Note', 'Patient', 'Visit', 'Complaint', 'Status'];
    const cell = (v: any) => v === null || v === undefined || v === '' ? '—' : String(v);
    const tableRows = rows.map((r: any) => {
      const pid = r?.patient_id != null && r.patient_id !== '' ? String(r.patient_id) : '';
      const text = String(r?.clinical_notes || '');
      return [
        String(r.id),
        text ? text.slice(0, 80) + (text.length > 80 ? '…' : '') : tx('No note written'),
        pid ? (patientName[pid] || r?.patient_name || '#' + pid) : '—',
        cell(r?.visit_date ? String(r.visit_date).slice(0, 10) : ''),
        cell(r?.chief_complaint),
        r.status ? statusLabel(r.status) : '—',
      ];
    });
    return {
      ...base,
      sections: base.sections.map((sec: any) =>
        sec.type === 'data_table'
          ? { ...sec, config: { ...sec.config, columns: columns.map(c => tx(c)), rows: tableRows } }
          : sec),
    };
  }, [pageSpecs, rows, patientName]);

  // patients: names for the table and the choice in "New note", when this user may list them
  useEffect(() => {
    if (patients.length || (!rows.length && !open)) return;
    api.get('/api/patients', { params: { limit: 100 } }).then(r => setPatients(listOf(r.data))).catch(() => {});
  }, [rows.length, patients.length, open]);

  const rowActions = useMemo(() => [
    {
      label: tx('Sign'),
      onClick: async (id: string) => {
        const rec = rows.find((r: any) => String(r?.id) === String(id));
        if (!rec) return;
        if (rec.status === 'Signed') { showToast(tx('This note is already signed.'), 'info'); return; }
        if (!String(rec.clinical_notes || '').trim()) { showToast(tx('There is no note on this record to sign.'), 'info'); return; }
        try {
          await api.put('/api/dental-records/' + encodeURIComponent(id), { ...rec, status: 'Signed' });
          showToast(tx('Note signed'), 'success');
        } catch (e) { showToast(errorOf(e, tx('The note was not signed.')), 'error'); }
        load();
      },
    },
  ], [load, showToast, rows]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!spec) return <Box sx={{ p: 3 }}>No page spec found for AI Clinical Documentation.</Box>;

  const shorthandEmpty = !complaint.trim() && !findings.trim() && !procedure.trim();

  return (
    <Box>
      <Box sx={{ px: { xs: 2, md: 3 }, pt: { xs: 2, md: 3 } }}>
        {!open ? (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<AutoAwesomeOutlined />} onClick={() => { reset(); setOpen(true); }}
              sx={{ textTransform: 'none', width: { xs: '100%', sm: 'auto' } }}>New note</Button>
            {!rows.length && !loadError && (
              <Typography variant="body2" color="text.secondary">There are no clinical notes yet.</Typography>
            )}
          </Box>
        ) : (
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>New clinical note</Typography>
            <Stepper activeStep={step} orientation={narrow ? 'vertical' : 'horizontal'} sx={{ mb: 3 }}>
              {STEPS.map(s => <Step key={s}><StepLabel>{tx(s)}</StepLabel></Step>)}
            </Stepper>

            {step === 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {patients.length === 0 && (
                  <Alert severity="info">There are no patients to choose from yet.</Alert>
                )}
                <TextField select fullWidth label="Patient" value={patientId}
                  onChange={e => { setPatientId(e.target.value); setRecordId(''); }}>
                  {patients.map(p => <MenuItem key={p.id} value={String(p.id)}>{nameOf(p)}</MenuItem>)}
                </TextField>
                <TextField select fullWidth label="Dental record (optional)" value={recordId}
                  onChange={e => setRecordId(e.target.value)} disabled={!patientId}
                  helperText={patientId && !patientRecords.length ? tx('This patient has no dental records yet.') : ' '}>
                  <MenuItem value="">None</MenuItem>
                  {patientRecords.map(r => (
                    <MenuItem key={r.id} value={String(r.id)}>
                      {(r.record_id || '#' + r.id) + (r.visit_date ? ' · ' + String(r.visit_date).slice(0, 10) : '')}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
            )}

            {step === 1 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  Write your own shorthand. The assistant only rewrites what you give it; it adds no diagnosis.
                </Typography>
                <TextField fullWidth multiline minRows={2} label="Complaint" value={complaint} onChange={e => setComplaint(e.target.value)} />
                <TextField fullWidth multiline minRows={2} label="Findings" value={findings} onChange={e => setFindings(e.target.value)} />
                <TextField fullWidth multiline minRows={2} label="Procedure" value={procedure} onChange={e => setProcedure(e.target.value)} />
              </Box>
            )}

            {step === 2 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip icon={<AutoAwesomeOutlined />} color={draft && !draft.is_mock ? 'primary' : 'default'}
                    variant={draft && !draft.is_mock ? 'filled' : 'outlined'}
                    sx={{ maxWidth: '100%', height: 'auto', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.25 } }}
                    label={draft && !draft.is_mock ? tx('AI-drafted by {model}: check it', { model: draft.model }) : tx('Not AI-drafted')} />
                </Box>
                {draft?.note && (
                  <Alert severity={draft.is_mock ? 'warning' : 'info'}>{tx(draft.note)}</Alert>
                )}
                <TextField fullWidth multiline minRows={8} label="Note" value={body} onChange={e => setBody(e.target.value)}
                  placeholder={draft?.is_mock ? tx('Write the note yourself.') : ''} />
              </Box>
            )}

            {step === 3 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Typography variant="body2" color="text.secondary">
                  Patient: {patientName[patientId] || '—'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {draft && !draft.is_mock ? tx('AI-drafted by {model}, checked by you', { model: draft.model }) : tx('Not AI-drafted')}
                </Typography>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{body}</Typography>
                </Paper>
                <Typography variant="body2" color="text.secondary">
                  Save as a draft to keep working on it, or sign it when it is final.
                </Typography>
              </Box>
            )}

            {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

            <Box sx={{ display: 'flex', gap: 1, mt: 3, flexWrap: 'wrap', flexDirection: { xs: 'column', sm: 'row' } }}>
              <Button onClick={() => { setOpen(false); reset(); }} sx={{ textTransform: 'none' }}>Cancel</Button>
              <Box sx={{ flex: 1 }} />
              {step > 0 && <Button variant="outlined" disabled={!!busy} onClick={() => { setError(''); setStep(step - 1); }} sx={{ textTransform: 'none' }}>Back</Button>}
              {step === 0 && <Button variant="contained" disabled={!patientId} onClick={() => setStep(1)} sx={{ textTransform: 'none' }}>Next</Button>}
              {step === 1 && (
                <>
                  <Button variant="outlined" disabled={!!busy} onClick={() => { setDraft(null); setStep(2); }} sx={{ textTransform: 'none' }}>Write it myself</Button>
                  <Button variant="contained" disabled={shorthandEmpty || !!busy} onClick={runDraft}
                    startIcon={busy === 'draft' ? <CircularProgress size={14} color="inherit" /> : <AutoAwesomeOutlined />}
                    sx={{ textTransform: 'none' }}>Draft with AI</Button>
                </>
              )}
              {step === 2 && <Button variant="contained" disabled={!body.trim()} onClick={() => setStep(3)} sx={{ textTransform: 'none' }}>Next</Button>}
              {step === 3 && (
                <>
                  <Button variant="outlined" disabled={!!busy || !body.trim()} onClick={() => save('draft')} sx={{ textTransform: 'none' }}>
                    {busy === 'save-draft' ? <CircularProgress size={14} color="inherit" /> : 'Save as draft'}
                  </Button>
                  <Button variant="contained" disabled={!!busy || !body.trim()} onClick={() => save('signed')} sx={{ textTransform: 'none' }}>
                    {busy === 'save-signed' ? <CircularProgress size={14} color="inherit" /> : 'Save and sign'}
                  </Button>
                </>
              )}
            </Box>
          </Paper>
        )}
        {loadError && <Alert severity="error" sx={{ mt: 2 }}>{loadError}</Alert>}
      </Box>
      <DynamicPage key={version} spec={{ ...spec, title: "AI Clinical Documentation" }} config={config} seed="documentation"
        onNavigate={handleNavigate} onToast={showToast} rowActions={rowActions} />
    </Box>
  );
};

export default Documentation;
