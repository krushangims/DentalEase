import React, { useState } from 'react';
import { Box, Typography, Paper, Button, Alert, CircularProgress } from '@mui/material';
import api from '../api';

// A copy of the signed-in person's own data, from the server.
const DataExport: React.FC = () => {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const download = async () => {
    setBusy(true); setError(''); setDone(false);
    try {
      const res = await api.get('/api/gdpr/export', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a'); a.href = url; a.download = 'my-data.json'; a.click();
      URL.revokeObjectURL(url);
      setDone(true);
    } catch (e: any) {
      const s = e?.response?.status;
      setError(!s || s === 404 ? "This needs the app's server, which is not running yet. Nothing was sent."
        : s === 401 ? 'Please sign in again first.' : 'The copy could not be made. Please try again.');
    } finally { setBusy(false); }
  };

  return (
    <Box sx={{ maxWidth: 640, p: { xs: 2, md: 3 } }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 700, mb: 1 }}>Get a copy of my data</Typography>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography sx={{ mb: 2 }}>
          You get one file with your account details, the records linked to your account, the consents you
          have given and any privacy requests you have made. Passwords are never included.
        </Typography>
        {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
        {done && <Alert severity="success" sx={{ mb: 2 }}>Your file has been downloaded.</Alert>}
        <Button variant="contained" onClick={download} disabled={busy} sx={{ textTransform: 'none' }}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}>
          {busy ? 'Preparing your file…' : 'Download my data'}
        </Button>
      </Paper>
    </Box>
  );
};

export default DataExport;
