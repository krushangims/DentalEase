import PageTitle from '../design/PageTitle';
import React, { useState } from 'react';
import { Box, Typography, Button, Paper, Stepper, Step, StepLabel, Alert,
         TextField, MenuItem, Dialog, DialogTitle, DialogContent, DialogActions, FormControlLabel, Checkbox } from '@mui/material';
import { useAppTheme } from '../hooks/useAppTheme';
import { useToast } from '../components/ToastProvider';
import api from '../api';

const STEPS: { title: string; fields: any[] }[] = [{"title": "Personal details", "fields": [{"name": "first_name", "label": "First Name", "type": "text", "required": true}, {"name": "last_name", "label": "Last Name", "type": "text", "required": true}, {"name": "date_of_birth", "label": "Date of Birth", "type": "date", "required": true}, {"name": "gender", "label": "Gender", "type": "text", "required": true}, {"name": "phone", "label": "Phone", "type": "text", "required": true}, {"name": "email", "label": "Email", "type": "text", "required": false}, {"name": "address", "label": "Address", "type": "text", "required": false}]}];
// A consent box -> the field that records the day it was given.
const CONSENT_DATES: Record<string, string[]> = {};
const WHO_FIELD: string | null = null;
const who: Record<string, string> = {};
const shown = (f: any, v: any): string => v === undefined || v === null || v === '' ? '—'
  : f.type === 'boolean' ? (v ? 'Yes' : 'No') : String(v);

const PatientWorkflow: React.FC = () => {
  const theme = useAppTheme();
  const showToast = useToast();
  const [activeStep, setActiveStep] = useState(0);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const setField = (name: string, v: any) => setDraft(prev => ({ ...prev, [name]: v }));
  const input = (f: any) => f.name === WHO_FIELD && Object.keys(who).length ? (
    <TextField key={f.name} select fullWidth margin="normal" label={f.label} required={f.required}
               value={draft[f.name] ?? ''} onChange={e => setField(f.name, e.target.value)}>
      {Object.entries(who).map(([id, nm]) => <MenuItem key={id} value={id}>{nm}</MenuItem>)}
    </TextField>
  ) : f.type === 'select' ? (
    <TextField key={f.name} select fullWidth margin="normal" label={f.label} required={f.required}
               value={draft[f.name] ?? ''} onChange={e => setField(f.name, e.target.value)}>
      {(f.options || []).map((o: string) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
    </TextField>
  ) : f.type === 'boolean' ? (
    <FormControlLabel key={f.name} sx={{ display: 'flex', mt: 1 }} label={f.label + (f.required ? ' *' : '')}
      control={<Checkbox checked={!!draft[f.name]} onChange={e => setField(f.name, e.target.checked)} />} />
  ) : (
    <TextField key={f.name} fullWidth margin="normal" label={f.label} required={f.required}
               type={f.type === 'textarea' ? 'text' : f.type} multiline={f.type === 'textarea'} minRows={f.type === 'textarea' ? 3 : undefined}
               InputLabelProps={['date', 'datetime-local', 'time'].includes(f.type) ? { shrink: true } : undefined}
               value={draft[f.name] ?? ''}
               onChange={e => setField(f.name, f.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value)} />
  );

  const missing = (i: number) => (STEPS[i]?.fields || []).filter(f => f.required && (f.type === 'boolean'
    ? !draft[f.name] : draft[f.name] === undefined || draft[f.name] === '')).map(f => f.label);
  const next = () => {
    const m = missing(activeStep);
    if (m.length) { showToast('Fill in ' + m.join(', '), 'error'); return; }
    setActiveStep(activeStep + 1);
  };
  const submit = async () => {
    const body: Record<string, any> = { ...draft };
    Object.entries(CONSENT_DATES).forEach(([box, [at, kind]]) => {
      if (body[box] && !body[at]) body[at] = kind === 'date' ? new Date().toISOString().slice(0, 10) : new Date().toISOString();
    });
    setSaving(true);
    try {
      await api.post('/api/patients', body);
      setDone(true);
      showToast('Dental Patient registered', 'success');
    } catch (err: any) {
      const why = err?.response?.data?.detail;
      showToast(typeof why === 'string' ? why : 'Could not register. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const again = () => { setDraft({}); setActiveStep(0); setDone(false); };
  const last = activeStep === STEPS.length;

  return (
    <Box sx={{ p: 3, maxWidth: 1280, bgcolor: theme.background, minHeight: '100vh', fontFamily: theme.fontFamily }}>
      <PageTitle hint={"PatientWorkflow"}>Dental Patient Registration</PageTitle>
      <Stepper activeStep={done ? STEPS.length + 1 : activeStep} alternativeLabel sx={{ mb: 3 }}>
        {STEPS.map(s => <Step key={s.title}><StepLabel>{s.title}</StepLabel></Step>)}
        <Step key="review"><StepLabel>Review</StepLabel></Step>
      </Stepper>
      <Paper sx={{ p: 3, borderRadius: theme.borderRadius + 'px', border: `1px solid ${theme.border}`, bgcolor: theme.surface }}>
        {done ? (
          <Box>
            <Alert severity="success" sx={{ mb: 2 }}>The patient is registered{Object.keys(CONSENT_DATES).length ? ', with their consent and the day it was given' : ''}.</Alert>
            <Button variant="outlined" onClick={again} sx={{ textTransform: 'none' }}>Register another</Button>
          </Box>
        ) : last ? (
          <Box>
            <Typography sx={{ fontWeight: 700, color: theme.text, mb: 1.5 }}>Check the details, then register</Typography>
            {STEPS.flatMap(s => s.fields).map(f => (
              <Box key={f.name} sx={{ display: 'flex', gap: 2, py: 0.75, borderTop: `1px solid ${theme.border}` }}>
                <Typography sx={{ width: 200, flexShrink: 0, color: theme.textSecondary, fontSize: '0.9rem' }}>{f.label}</Typography>
                <Typography sx={{ color: theme.text, fontSize: '0.9rem', minWidth: 0, overflowWrap: 'anywhere' }}>{shown(f, draft[f.name])}</Typography>
              </Box>
            ))}
          </Box>
        ) : (
          <Box>
            <Typography sx={{ fontWeight: 700, color: theme.text }}>{STEPS[activeStep].title}</Typography>
            {STEPS[activeStep].fields.map(input)}
          </Box>
        )}
        {!done && (
          <Box sx={{ mt: 3, display: 'flex', gap: 2, justifyContent: 'space-between' }}>
            <Button disabled={activeStep === 0 || saving} onClick={() => setActiveStep(activeStep - 1)} sx={{ textTransform: 'none' }}>Back</Button>
            <Button variant="contained" onClick={last ? submit : next} disabled={saving}
                    sx={{ bgcolor: theme.primary, textTransform: 'none', fontWeight: 600, '&:hover': { bgcolor: theme.primary, opacity: 0.9 } }}>
              {last ? (saving ? 'Registering...' : 'Register') : 'Next'}
            </Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
};

export default PatientWorkflow;
