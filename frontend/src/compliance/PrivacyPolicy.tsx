import React, { useState } from 'react';
import { Box, Typography, Paper, Button, TextField, Alert } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import api from '../api';
import { tx } from '../i18n';

// The law(s) this app is built for, written in at generation (privacy_laws).
const NOTICE: any = {"laws": [{"id": "uk_gdpr", "name": "UK GDPR and the Data Protection Act 2018", "short": "UK GDPR", "regulator": "Information Commissioner's Office (ICO)", "deadline": "one month"}, {"id": "gdpr", "name": "General Data Protection Regulation", "short": "GDPR", "regulator": null, "deadline": "one month"}], "rights": [{"id": "access", "text": "You can get a copy of the personal data kept about you."}, {"id": "portability", "text": "You can receive it in a format you can take elsewhere."}, {"id": "correction", "text": "You can have inaccurate data corrected."}, {"id": "deletion", "text": "You can ask for your data to be deleted."}, {"id": "objection", "text": "You can object to some uses of your data."}, {"id": "withdraw_consent", "text": "You can withdraw consent you have given."}], "deadline_days": 30, "verified": false};

// A request in the person's own words, where the law gives the right (India's
// DPDP Act: a grievance, s.13; a nominee, s.14). Staff answer it with a note.
const WrittenRequest: React.FC<{ kind: 'grievance' | 'nominee'; title: string; hint: string }> = ({ kind, title, hint }) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const send = async () => {
    setBusy(true); setMsg(null);
    try {
      await api.post('/api/gdpr/request', { kind, details: text.trim() });
      setText('');
      setMsg({ ok: true, text: NOTICE.deadline_days
        ? tx('We received it and will answer within {days} days.', { days: NOTICE.deadline_days })
        : tx('We received it and will answer within the time the law requires.') });
    } catch (e: any) {
      const s = e?.response?.status;
      setMsg({ ok: false, text: !s || s === 404 ? "This needs the app's server, which is not running yet. Nothing was sent."
        : s === 401 ? tx('Please sign in first.') : tx('It could not be sent. Please try again.') });
    } finally { setBusy(false); }
  };
  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
      <Typography sx={{ fontWeight: 600, mb: 1 }}>{tx(title)}</Typography>
      <TextField fullWidth size="small" multiline minRows={2} label={tx(hint)} value={text}
        onChange={e => setText(e.target.value)} inputProps={{ maxLength: 4000 }} sx={{ mb: 1 }} />
      {msg && <Alert severity={msg.ok ? 'success' : 'warning'} sx={{ mb: 1 }}>{msg.text}</Alert>}
      <Button variant="outlined" disabled={busy || !text.trim()} onClick={send} sx={{ textTransform: 'none' }}>{tx('Send')}</Button>
    </Paper>
  );
};
const hasRight = (id: string) => (NOTICE.rights || []).some((r: any) => r.id === id);

const PrivacyPolicy: React.FC = () => (
  <Box sx={{ maxWidth: 760, mx: 'auto', p: { xs: 2, md: 4 } }}>
    <Typography component="h1" variant="h4" sx={{ fontWeight: 700, mb: 2 }}>Privacy notice</Typography>
    <Typography sx={{ mb: 2 }}>
      {tx('{app} keeps the personal data you give it to provide its service to you. This page says which rights you have over that data and how to use them.', { app: "DentalEase" })}
    </Typography>
    {NOTICE.laws.length > 0 && (
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography sx={{ fontWeight: 600, mb: 1 }}>The law that protects your data</Typography>
        {NOTICE.laws.map((l: any) => (
          <Typography key={l.id} sx={{ mb: 0.5 }}>
            {l.name} ({l.short}){l.regulator ? ' · ' + tx('Enforced by {regulator}', { regulator: l.regulator }) : ''}
          </Typography>
        ))}
      </Paper>
    )}
    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
      <Typography sx={{ fontWeight: 600, mb: 1 }}>Your rights</Typography>
      {NOTICE.rights.map((r: any) => <Typography key={r.id} sx={{ mb: 0.5 }}>• {tx(r.text)}</Typography>)}
      <Typography sx={{ mt: 1.5, color: 'text.secondary' }}>
        {NOTICE.deadline_days
          ? tx('We answer a request within {days} days.', { days: NOTICE.deadline_days })
          : tx('We answer a request within the time the law requires.')}
      </Typography>
    </Paper>
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      <Button variant="contained" component={RouterLink} to="/data-export" sx={{ textTransform: 'none' }}>Get a copy of my data</Button>
      <Button variant="outlined" component={RouterLink} to="/account-deletion" sx={{ textTransform: 'none' }}>Ask for my data to be deleted</Button>
    </Box>
    {(hasRight('grievance') || hasRight('nominate')) && <Box sx={{ mt: 2 }}>
      {hasRight('grievance') && <WrittenRequest kind="grievance" title="Raise a grievance"
        hint="What went wrong with how your data was handled" />}
      {hasRight('nominate') && <WrittenRequest kind="nominee" title="Name a nominee"
        hint="Their name, how to reach them, and how they are related to you" />}
    </Box>}
  </Box>
);

export default PrivacyPolicy;
