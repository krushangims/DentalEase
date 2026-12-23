import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Button, Alert, TextField, Checkbox, FormControlLabel } from '@mui/material';
import api from '../api';
import { fmtDate, tx } from '../i18n';

// Asks for deletion. Staff complete it; this page never says data was deleted.
const AccountDeletion: React.FC = () => {
  const [mine, setMine] = useState<any[]>([]);
  const [reason, setReason] = useState('');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.get('/api/gdpr/requests/mine').then(r => setMine(Array.isArray(r.data) ? r.data : [])).catch(() => {});
  useEffect(() => { load(); }, []);
  const open = mine.find(r => r.kind === 'deletion' && r.status === 'pending');

  const send = async () => {
    setBusy(true); setError('');
    try { await api.post('/api/gdpr/deletion-request', { reason: reason || null }); await load(); }
    catch (e: any) {
      const s = e?.response?.status;
      setError(!s || s === 404 ? "This needs the app's server, which is not running yet. Nothing was sent."
        : s === 409 ? 'You already have a request open.' : 'The request could not be sent. Please try again.');
    } finally { setBusy(false); }
  };

  return (
    <Box sx={{ maxWidth: 640, p: { xs: 2, md: 3 } }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 700, mb: 1 }}>Ask for my data to be deleted</Typography>
      <Paper variant="outlined" sx={{ p: 2 }}>
        {open ? (
          <Alert severity="info">
            {tx('We received your request on {date}.', { date: fmtDate(open.requested_at) })}{' '}
            {open.due_at ? tx('We will answer it by {date}.', { date: fmtDate(open.due_at) })
              : tx('We will answer it within the time the law requires.')}
          </Alert>
        ) : (
          <>
            <Typography sx={{ mb: 1.5 }}>
              Our staff will close your account and remove the personal details on it. Records the law
              requires us to keep — for example medical or billing records — are kept, and we will tell you which.
            </Typography>
            <TextField fullWidth size="small" multiline minRows={2} label="Anything we should know (optional)"
              value={reason} onChange={e => setReason(e.target.value)} sx={{ mb: 1 }} />
            <FormControlLabel control={<Checkbox checked={sure} onChange={e => setSure(e.target.checked)} />}
              label="I understand I will no longer be able to sign in once this is done" />
            {error && <Alert severity="warning" sx={{ my: 1 }}>{error}</Alert>}
            <Box><Button variant="contained" color="error" disabled={!sure || busy} onClick={send} sx={{ textTransform: 'none', mt: 1 }}>
              Send my request
            </Button></Box>
          </>
        )}
        {mine.filter(r => r.kind === 'deletion' && r.status !== 'pending').map(r => (
          <Typography key={r.id} sx={{ mt: 1.5, color: 'text.secondary', fontSize: '0.9rem' }}>
            {fmtDate(r.requested_at)}: {r.status === 'completed' ? 'completed' : 'declined'}{r.staff_note ? ' — ' + r.staff_note : ''}
          </Typography>
        ))}
      </Paper>
    </Box>
  );
};

export default AccountDeletion;
