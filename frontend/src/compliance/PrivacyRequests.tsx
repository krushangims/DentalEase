import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Button, Table, TableHead, TableBody, TableRow, TableCell, Alert, TextField,
  Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import api from '../api';
import { fmtDate, statusLabel } from '../i18n';

// Staff answer the deletion requests people send (admins only).
const PrivacyRequests: React.FC = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [declining, setDeclining] = useState<any>(null);
  const [note, setNote] = useState('');

  const load = () => api.get('/api/gdpr/requests').then(r => { setRows(Array.isArray(r.data) ? r.data : []); setError(''); })
    .catch((e: any) => setError(!e?.response || e.response.status === 404 ? "This needs the app's server, which is not running yet. Nothing was sent."
      : e.response.status === 403 ? 'Only admins can see privacy requests.' : 'Could not load the requests.'));
  useEffect(() => { load(); }, []);

  // A grievance or a nominee is answered with a note; only a deletion closes the account.
  const [answering, setAnswering] = useState<any>(null);
  const complete = async (r: any) => {
    if (r.kind !== 'deletion') { setAnswering(r); return; }
    try { await api.post('/api/gdpr/requests/' + r.id + '/complete', {}); load(); }
    catch { setError('Could not complete the request.'); }
  };
  const answer = async () => {
    try { await api.post('/api/gdpr/requests/' + answering.id + '/complete', { note }); setAnswering(null); setNote(''); load(); }
    catch { setError('Could not answer the request.'); }
  };
  const KIND: Record<string, string> = { deletion: 'Deletion', grievance: 'Grievance', nominee: 'Nominee' };
  const decline = async () => {
    try { await api.post('/api/gdpr/requests/' + declining.id + '/decline', { note }); setDeclining(null); setNote(''); load(); }
    catch { setError('Could not decline the request.'); }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 700, mb: 1 }}>Privacy requests</Typography>
      <Typography sx={{ mb: 2, color: 'text.secondary' }}>
        Completing a deletion request closes the account and removes the personal details on it. Records the law
        requires you to keep are not deleted. A grievance or a nominee is answered with a note and changes no data.
      </Typography>
      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead><TableRow>
            <TableCell>Account</TableCell><TableCell>Kind</TableCell><TableCell>Received</TableCell><TableCell>Due</TableCell>
            <TableCell>Status</TableCell><TableCell>Reason</TableCell><TableCell />
          </TableRow></TableHead>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={7} sx={{ color: 'text.secondary' }}>No requests.</TableCell></TableRow>}
            {rows.map(r => (
              <TableRow key={r.id}>
                <TableCell>{r.user_id}</TableCell>
                <TableCell>{KIND[r.kind] || r.kind}</TableCell>
                <TableCell>{fmtDate(r.requested_at)}</TableCell>
                <TableCell>{r.due_at ? fmtDate(r.due_at) : '—'}</TableCell>
                <TableCell>{statusLabel(r.status)}</TableCell>
                <TableCell>{r.reason || r.staff_note || ''}</TableCell>
                <TableCell align="right">
                  {r.status === 'pending' && <>
                    <Button size="small" onClick={() => complete(r)} sx={{ textTransform: 'none' }}>{r.kind === 'deletion' ? 'Complete' : 'Answer'}</Button>
                    <Button size="small" color="inherit" onClick={() => setDeclining(r)} sx={{ textTransform: 'none' }}>Decline</Button>
                  </>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
      <Dialog open={!!declining} onClose={() => setDeclining(null)} fullWidth maxWidth="sm">
        <DialogTitle>Decline this request</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth multiline minRows={2} label="Why (the person will see this)" value={note}
            onChange={e => setNote(e.target.value)} sx={{ mt: 1 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeclining(null)}>Cancel</Button>
          <Button variant="contained" disabled={!note.trim()} onClick={decline}>Decline</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={!!answering} onClose={() => setAnswering(null)} fullWidth maxWidth="sm">
        <DialogTitle>Answer this {answering ? (KIND[answering.kind] || 'request').toLowerCase() : 'request'}</DialogTitle>
        <DialogContent>
          {answering?.reason && <Typography sx={{ mt: 1, mb: 1, color: 'text.secondary' }}>{answering.reason}</Typography>}
          <TextField autoFocus fullWidth multiline minRows={2} label="Your answer (the person will see this)" value={note}
            onChange={e => setNote(e.target.value)} sx={{ mt: 1 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAnswering(null)}>Cancel</Button>
          <Button variant="contained" disabled={!note.trim()} onClick={answer}>Send answer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PrivacyRequests;
