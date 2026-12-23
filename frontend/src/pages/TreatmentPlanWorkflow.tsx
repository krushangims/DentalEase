import { statusLabel } from '../i18n';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, CircularProgress, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  Stepper, Step, StepLabel, TextField, MenuItem, Typography, IconButton, Stack, Alert,
  useMediaQuery, useTheme as useMuiTheme,
} from '@mui/material';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { useNavigate } from 'react-router-dom';
import DynamicPage, { RowAction } from '../components/DynamicPage';
import { generatePageSpecs, PAGE_SECTION_RULES } from '../utils/pageSpecGenerator';
import { useAppTheme } from '../hooks/useAppTheme';
import { apiGet, apiPost } from '../apiWithMock';
import api from '../api';
import { useToast } from '../components/ToastProvider';

interface Finding { tooth: string; condition: string }
interface Procedure { tooth: string; procedure: string; phase: string; fee: string }

const STEPS = ['Patient', 'Findings', 'Procedures and phases', 'Review'];

// A plan is kept as care-plan goals, one goal per phase; a goal is open, met or stopped.
const GOAL_STATUS: Record<string, string> = { open: 'In progress', met: 'Done', stopped: 'Stopped' };

const patientName = (p: any): string => {
  const full = [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim();
  return full || p?.name || `Patient #${p?.id}`;
};

/** The phases of a plan, in the order they were first entered. */
const phasesOf = (procs: Procedure[]): string[] => {
  const out: string[] = [];
  procs.forEach(p => { const ph = p.phase.trim(); if (ph && !out.includes(ph)) out.push(ph); });
  return out;
};

const errText = (e: any, fallback: string) => {
  const d = e?.response?.data?.detail;
  return typeof d === 'string' && d.length < 160 ? d : fallback;
};

const TreatmentPlanWorkflow: React.FC = () => {
  const theme = useAppTheme();
  const muiTheme = useMuiTheme();
  const fullScreen = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const navigate = useNavigate();
  const showToast = useToast();
  const [items, setItems] = useState<any>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [version, setVersion] = useState(0);

  // the guided "New treatment plan" flow
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [planName, setPlanName] = useState('');
  const [patientId, setPatientId] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [findings, setFindings] = useState<Finding[]>([{ tooth: '', condition: '' }]);
  const [procedures, setProcedures] = useState<Procedure[]>([{ tooth: '', procedure: '', phase: 'Phase 1', fee: '' }]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  // the list's filter, sent to the server
  const [personFilter, setPersonFilter] = useState('');
  const [listBusy, setListBusy] = useState(false);
  const [peopleError, setPeopleError] = useState('');

  const load = useCallback(() => {
    setListBusy(true);
    return api.get('/api/careplan/goals', { params: { person_id: personFilter || undefined } })
      .then(r => { setItems(r.data); setLoadError(''); })
      .catch(() => { setItems([]); setLoadError('The request failed: treatment plans could not be loaded. Try again later.'); })
      .finally(() => { setListBusy(false); setVersion(v => v + 1); });
  }, [personFilter]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  // the people a plan can be made for
  useEffect(() => {
    apiGet('/api/careplan/people').then(r => {
      const d: any = r.data;
      setPatients(Array.isArray(d) ? d : (d?.items || d?.results || d?.data || []));
      setPeopleError('');
    }).catch(() => { setPatients([]); setPeopleError('The patient list could not be loaded, so a new plan cannot be made here.'); });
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
    const pid = 'treatment_plan_workflow';
    const pidH = 'Dental Treatment-plan-workflow';
    if (!specs.find(s => s.pageId === pid || s.pageId === pidH)) {
      // Fallback: use PAGE_SECTION_RULES (imported at top) or a basic spec
      const fallbackSections = PAGE_SECTION_RULES[pid] || PAGE_SECTION_RULES[pidH];
      if (fallbackSections) specs.push({ pageId: pid, sections: fallbackSections });
      else specs.push({ pageId: pid, sections: [{ type: 'progress_tracker' as any, title: 'Progress', order: 1, gridSpan: 12, config: {} }, { type: 'data_table' as any, title: 'Dental Treatment Planning', order: 2, gridSpan: 12, config: { columns: ['ID', 'Name', 'Date', 'Status', 'Actions'], rows: [] } }] });
    }
    return specs;
  }, []);

  const records: any[] = useMemo(() => {
    const raw: any = items;
    return Array.isArray(raw) ? raw : (raw?.items || raw?.results || raw?.data || []);
  }, [items]);

  const patientById = useMemo(() => {
    const m: Record<string, string> = {};
    patients.forEach(p => { m[String(p.id)] = patientName(p); });
    return m;
  }, [patients]);

  // The table: one row per plan phase. The first cell carries the goal's id
  // ("#12 · name") so a row action knows which phase it acts on.
  const spec = useMemo(() => {
    const base = pageSpecs.find(s => s.pageId === 'treatment_plan_workflow' || s.pageId === 'Dental Treatment-plan-workflow');
    if (!base) return undefined;
    const columns = ['Plan phase', 'Patient', 'Procedures', 'Target date', 'Status'];
    const rows = records.map((r: any) => {
      const pid = String(r?.person_id ?? '');
      const details = String(r?.details || '');
      return [
        `#${r?.id} · ${r?.title || 'Treatment plan'}`,
        pid ? (patientById[pid] || r?.person_name || pid) : '—',
        details ? (details.length > 90 ? details.slice(0, 90) + '…' : details) : '—',
        r?.target_date ? String(r.target_date).slice(0, 10) : '—',
        r?.status ? (GOAL_STATUS[r.status] || statusLabel(r.status)) : '—',
      ];
    });
    return {
      ...base,
      sections: base.sections.map((sec: any) =>
        sec.type === 'data_table'
          ? { ...sec, title: 'Treatment plans', config: { ...sec.config, columns, rows } }
          : sec),
    };
  }, [pageSpecs, records, patientById]);

  const recordFor = useCallback((id: string) => {
    const m = /^#(\d+)/.exec(String(id || '').trim());
    return m ? records.find((r: any) => String(r?.id) === m[1]) : undefined;
  }, [records]);

  const write = useCallback(async (fn: () => Promise<any>, ok: string, fail: string) => {
    try {
      await fn();
      await load();
      showToast(ok, 'success');
    } catch (e: any) {
      showToast(errText(e, fail), 'error');
    }
  }, [load, showToast]);

  const rowActions: RowAction[] = useMemo(() => [
    {
      label: 'Mark done',
      onClick: (id: string) => {
        const r = recordFor(id);
        if (!r) return;
        if (r.status === 'met') { showToast('This phase is already done.', 'info'); return; }
        write(() => api.post(`/api/careplan/goals/${r.id}/status`, { status: 'met' }),
          'Phase marked done.', 'The phase could not be updated.');
      },
    },
    {
      label: 'Stop',
      onClick: (id: string) => {
        const r = recordFor(id);
        if (!r) return;
        if (r.status === 'stopped') { showToast('This phase is already stopped.', 'info'); return; }
        if (!window.confirm('Stop this phase of the plan?')) return;
        write(() => api.post(`/api/careplan/goals/${r.id}/status`, { status: 'stopped' }),
          'Phase stopped.', 'The phase could not be updated.');
      },
    },
    {
      label: 'Reopen',
      onClick: (id: string) => {
        const r = recordFor(id);
        if (!r) return;
        if (r.status === 'open') { showToast('This phase is already in progress.', 'info'); return; }
        write(() => api.post(`/api/careplan/goals/${r.id}/status`, { status: 'open' }),
          'Phase reopened.', 'The phase could not be updated.');
      },
    },
  ], [recordFor, write, showToast]);

  const resetFlow = () => {
    setActive(0); setPlanName(''); setPatientId(''); setTargetDate('');
    setFindings([{ tooth: '', condition: '' }]);
    setProcedures([{ tooth: '', procedure: '', phase: 'Phase 1', fee: '' }]);
    setFormError('');
  };

  const cleanFindings = findings.filter(f => f.tooth.trim() || f.condition.trim());
  const cleanProcedures = procedures.filter(p => p.procedure.trim());
  const phases = phasesOf(cleanProcedures);

  const stepError = (step: number): string => {
    if (step === 0 && !patientId) return 'Choose a patient.';
    if (step === 0 && !planName.trim()) return 'Give the plan a name.';
    if (step === 0 && !targetDate) return 'Choose the date the plan should be finished by.';
    if (step === 2 && cleanProcedures.length === 0) return 'Add at least one procedure.';
    if (step === 2 && cleanProcedures.some(p => !p.phase.trim())) return 'Every procedure needs a phase.';
    if (step === 2 && cleanProcedures.some(p => p.fee.trim() && isNaN(Number(p.fee)))) return 'A fee must be a number, or left empty.';
    return '';
  };

  const next = () => {
    const e = stepError(active);
    setFormError(e);
    if (!e) setActive(a => Math.min(a + 1, STEPS.length - 1));
  };

  const save = async () => {
    const e = stepError(0) || stepError(2);
    if (e) { setFormError(e); return; }
    setSaving(true);
    setFormError('');
    // One goal per phase, each holding the findings and that phase's procedures.
    const findingsText = cleanFindings.length
      ? 'Findings: ' + cleanFindings.map(f => [f.tooth.trim() && `Tooth ${f.tooth.trim()}`, f.condition.trim()].filter(Boolean).join(': ')).join('; ')
      : '';
    let made = 0;
    let failure: any = null;
    for (const ph of phases) {
      const procText = cleanProcedures.filter(p => p.phase.trim() === ph)
        .map(p => [p.tooth.trim() && `Tooth ${p.tooth.trim()}`, p.procedure.trim(), p.fee.trim() && `Fee ${p.fee.trim()}`].filter(Boolean).join(' · '))
        .join('\n');
      try {
        await apiPost('/api/careplan/goals', {
          person_id: patientId,
          title: `${planName.trim()} · ${ph}`,
          details: [procText, findingsText].filter(Boolean).join('\n\n'),
          target_date: targetDate,
          measure_key: '',
          target_value: null,
        });
        made += 1;
      } catch (err: any) {
        failure = err;
        break;
      }
    }
    setSaving(false);
    await load();
    if (failure) {
      setFormError(errText(failure, 'The plan was not fully saved.')
        + (made ? ` ${made} of ${phases.length} phases were saved; the rest were not.` : ' Nothing was saved.'));
      return;
    }
    setOpen(false);
    resetFlow();
    showToast(`Treatment plan saved: ${made} ${made === 1 ? 'phase' : 'phases'}, all in progress.`, 'success');
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!spec) return <Box sx={{ p: 3 }}>No page spec found for Dental Treatment Planning.</Box>;

  const patientLabel = patientById[patientId] || '';

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2, alignItems: { xs: 'stretch', sm: 'center' } }}>
        <Button variant="contained" onClick={() => { resetFlow(); setOpen(true); }} disabled={!!peopleError}
          sx={{ textTransform: 'none', fontWeight: 600, borderRadius: `${theme.borderRadius}px` }}>
          New treatment plan
        </Button>
        <TextField select size="small" label="Patient" value={personFilter} sx={{ minWidth: 220 }}
          onChange={e => setPersonFilter(e.target.value)}>
          <MenuItem value="">Everyone</MenuItem>
          {patients.map(p => <MenuItem key={p.id} value={String(p.id)}>{patientName(p)}</MenuItem>)}
        </TextField>
        {listBusy && <CircularProgress size={20} aria-label="Loading" />}
        {!listBusy && records.length === 0 && !loadError && (
          <Typography sx={{ color: theme.textSecondary }}>
            {personFilter ? 'No treatment plans for this patient yet.' : 'No treatment plans yet.'}
          </Typography>
        )}
      </Stack>
      {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}
      {peopleError && <Alert severity="warning" sx={{ mb: 2 }}>{peopleError}</Alert>}

      <DynamicPage key={version} spec={{ ...spec, title: "Dental Treatment Planning" }} config={config}
        seed="treatment_plan_workflow" onNavigate={handleNavigate} onToast={showToast} rowActions={rowActions} />

      <Dialog open={open} onClose={() => !saving && setOpen(false)} fullScreen={fullScreen} fullWidth maxWidth="md">
        <DialogTitle>New treatment plan</DialogTitle>
        <DialogContent dividers>
          <Stepper activeStep={active} alternativeLabel={!fullScreen} orientation={fullScreen ? 'vertical' : 'horizontal'} sx={{ mb: 3 }}>
            {STEPS.map(s => <Step key={s}><StepLabel>{s}</StepLabel></Step>)}
          </Stepper>

          {active === 0 && (
            <Stack spacing={2}>
              {patients.length === 0 ? (
                <Alert severity="info">No patients yet. Register a patient first, then come back to plan treatment.</Alert>
              ) : (
                <TextField select label="Patient" value={patientId} onChange={e => setPatientId(e.target.value)} fullWidth>
                  {patients.map(p => <MenuItem key={p.id} value={String(p.id)}>{patientName(p)}</MenuItem>)}
                </TextField>
              )}
              <TextField label="Plan name" value={planName} onChange={e => setPlanName(e.target.value)} fullWidth />
              <TextField label="Finish by" type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)}
                InputLabelProps={{ shrink: true }} fullWidth />
            </Stack>
          )}

          {active === 1 && (
            <Stack spacing={2}>
              <Typography variant="body2" sx={{ color: theme.textSecondary }}>
                Record the teeth and conditions this plan addresses. Findings are optional.
              </Typography>
              {findings.map((f, i) => (
                <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' } }}>
                  <TextField label="Tooth" value={f.tooth} sx={{ flex: 1 }}
                    onChange={e => setFindings(fs => fs.map((x, j) => j === i ? { ...x, tooth: e.target.value } : x))} />
                  <TextField label="Condition" value={f.condition} sx={{ flex: 2 }}
                    onChange={e => setFindings(fs => fs.map((x, j) => j === i ? { ...x, condition: e.target.value } : x))} />
                  <IconButton aria-label="Remove finding" onClick={() => setFindings(fs => fs.filter((_, j) => j !== i))}>
                    <DeleteOutline />
                  </IconButton>
                </Stack>
              ))}
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Button variant="outlined" onClick={() => setFindings(fs => [...fs, { tooth: '', condition: '' }])} sx={{ textTransform: 'none' }}>
                  Add finding
                </Button>
                <Button variant="text" onClick={() => window.open('/tooth-chart', '_blank', 'noopener')} sx={{ textTransform: 'none' }}>
                  Open tooth chart
                </Button>
              </Stack>
            </Stack>
          )}

          {active === 2 && (
            <Stack spacing={2}>
              <Typography variant="body2" sx={{ color: theme.textSecondary }}>
                One row per procedure. Procedures with the same phase are done together; phases run in the order first entered.
                The fee is optional and is never filled in for you.
              </Typography>
              {procedures.map((p, i) => (
                <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' } }}>
                  <TextField label="Tooth" value={p.tooth} sx={{ flex: 1 }}
                    onChange={e => setProcedures(ps => ps.map((x, j) => j === i ? { ...x, tooth: e.target.value } : x))} />
                  <TextField label="Procedure" value={p.procedure} sx={{ flex: 2 }}
                    onChange={e => setProcedures(ps => ps.map((x, j) => j === i ? { ...x, procedure: e.target.value } : x))} />
                  <TextField label="Phase" value={p.phase} sx={{ flex: 1 }}
                    onChange={e => setProcedures(ps => ps.map((x, j) => j === i ? { ...x, phase: e.target.value } : x))} />
                  <TextField label="Fee (optional)" value={p.fee} sx={{ flex: 1 }} inputProps={{ inputMode: 'decimal' }}
                    onChange={e => setProcedures(ps => ps.map((x, j) => j === i ? { ...x, fee: e.target.value } : x))} />
                  <IconButton aria-label="Remove procedure" onClick={() => setProcedures(ps => ps.filter((_, j) => j !== i))}>
                    <DeleteOutline />
                  </IconButton>
                </Stack>
              ))}
              <Box>
                <Button variant="outlined" sx={{ textTransform: 'none' }}
                  onClick={() => setProcedures(ps => [...ps, { tooth: '', procedure: '', phase: ps[ps.length - 1]?.phase || 'Phase 1', fee: '' }])}>
                  Add procedure
                </Button>
              </Box>
            </Stack>
          )}

          {active === 3 && (
            <Stack spacing={1.5}>
              <Typography><strong>Plan:</strong> {planName.trim() || '—'}</Typography>
              <Typography><strong>Patient:</strong> {patientLabel || '—'}</Typography>
              <Typography><strong>Findings:</strong> {cleanFindings.length === 0 ? 'None recorded'
                : cleanFindings.map(f => [f.tooth, f.condition].filter(Boolean).join(': ')).join('; ')}</Typography>
              <Typography sx={{ fontWeight: 700 }}>Phases</Typography>
              {phases.length === 0 && <Typography sx={{ color: theme.textSecondary }}>No procedures yet.</Typography>}
              {phases.map(ph => (
                <Box key={ph}>
                  <Typography sx={{ fontWeight: 600 }}>{ph}</Typography>
                  {cleanProcedures.filter(p => p.phase.trim() === ph).map((p, i) => (
                    <Typography key={i} variant="body2" sx={{ color: theme.textSecondary, pl: 2 }}>
                      {[p.tooth && `Tooth ${p.tooth}`, p.procedure, p.fee ? `Fee ${p.fee}` : 'No fee entered'].filter(Boolean).join(' · ')}
                    </Typography>
                  ))}
                </Box>
              ))}
              <Typography variant="body2" sx={{ color: theme.textSecondary }}>
                Finish by: {targetDate || '—'}. Each phase is saved as its own step, in progress, and marked done on its own.
              </Typography>
            </Stack>
          )}

          {formError && <Alert severity="error" sx={{ mt: 2 }}>{formError}</Alert>}
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={() => setOpen(false)} disabled={saving} sx={{ textTransform: 'none' }}>Cancel</Button>
          {active > 0 && <Button onClick={() => { setFormError(''); setActive(a => a - 1); }} disabled={saving} sx={{ textTransform: 'none' }}>Back</Button>}
          {active < STEPS.length - 1
            ? <Button variant="contained" onClick={next} sx={{ textTransform: 'none' }}>Next</Button>
            : <Button variant="contained" onClick={save} disabled={saving} sx={{ textTransform: 'none' }}>
                {saving ? 'Saving…' : 'Save plan'}
              </Button>}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TreatmentPlanWorkflow;
