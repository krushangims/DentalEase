import PageTitle from '../design/PageTitle';
import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, Paper, Button, Alert, TextField, List, ListItemButton, Chip, Badge, Avatar, InputAdornment,
  Dialog, DialogTitle, DialogContent, DialogActions, MenuItem, useMediaQuery } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import SearchRounded from '@mui/icons-material/SearchRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import SendRounded from '@mui/icons-material/SendRounded';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import api from '../api';
import { loadSession, isStaff, canWrite } from '../auth/session';
import { fmtDate, statusLabel, t, tx } from '../i18n';
// What the server can really send (notify_layer): the line says so.
const CHANNEL_LINES: Record<string, string> = {"none": "Nobody is emailed or texted yet: people see new things when they sign in.", "email": "People are told by email when something new is waiting. The email says only that, never the details.", "sms": "People are told by text message when something new is waiting. The text says only that, never the details.", "both": "People are told by email and text message when something new is waiting. They say only that, never the details."};
const useChannelLine = () => {
  const [line, setLine] = React.useState(CHANNEL_LINES.none);
  React.useEffect(() => {
    api.get('/api/notify/channels').then(r => {
      const c: string[] = r.data?.channels || [];
      const e = c.includes('email'), s = c.includes('sms');
      setLine(CHANNEL_LINES[e && s ? 'both' : e ? 'email' : s ? 'sms' : 'none']);
    }).catch(() => {});
  }, []);
  return line;
};

// Conversations between the staff and the people this app serves. Stored in
// the app. Whether anyone is emailed or texted is what the server says
// (useChannelLine). New messages appear on the next check (every 15 seconds).
const SERVER_DOWN = "This needs the app's server, which is not running yet. Nothing was sent.";
const errorOf = (e: any, fallback: string) => {
  const st = e?.response?.status;
  return !st || st === 404 && !e?.response?.data?.detail ? tx(SERVER_DOWN)
    : (e?.response?.data?.detail ? tx(String(e.response.data.detail)) : fallback);
};
// Drawing helpers only: initials, a colour per person from the theme, short times.
const initialsOf = (s: string) => String(s || '').split(' ').filter(Boolean).slice(0, 2)
  .map(w => w.charAt(0)).join('').toUpperCase() || '?';
const TONES = ['primary', 'secondary', 'success', 'info', 'warning'] as const;
const toneOf = (s: string) => TONES[Array.from(String(s || '')).reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];
const validDate = (iso?: string | null) => !!iso && !isNaN(new Date(iso).getTime());
const isToday = (iso?: string | null) => validDate(iso) && new Date(iso as string).toDateString() === new Date().toDateString();
const shortWhen = (iso?: string | null) => !validDate(iso) ? ''
  : isToday(iso) ? fmtDate(iso as string, { timeStyle: 'short' }) : fmtDate(iso as string, { month: 'short', day: 'numeric' });
const dayLabel = (iso: string) => isToday(iso) ? t('common.today') : fmtDate(iso, { weekday: 'long', month: 'long', day: 'numeric' });

const Messages: React.FC = () => {
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down('md'));
  const [staff, setStaff] = useState(true);
  const [edit, setEdit] = useState(true);
  const [threads, setThreads] = useState<any[]>([]);
  const [current, setCurrent] = useState<any>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [starting, setStarting] = useState<any>(null);
  const [people, setPeople] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const channelLine = useChannelLine();
  const currentId = current?.id;

  const loadThreads = () => api.get('/api/inbox/threads').then(r => { setThreads(Array.isArray(r.data) ? r.data : []); setError(''); })
    .catch(e => setError(errorOf(e, tx('Could not load the conversations.'))));
  const open = (id: number) => api.get('/api/inbox/threads/' + id).then(r => { setCurrent(r.data); loadThreads(); })
    .catch(e => setError(errorOf(e, tx('Could not open the conversation.'))));

  useEffect(() => {
    loadSession().then(s => {
      setStaff(isStaff(s.role)); setEdit(canWrite(s.role));
      if (isStaff(s.role)) api.get('/api/inbox/people').then(r => setPeople(Array.isArray(r.data) ? r.data : [])).catch(() => {});
    });
    loadThreads();
  }, []);
  // the other side's replies arrive on the next check
  useEffect(() => {
    const t = setInterval(() => { loadThreads(); if (currentId) api.get('/api/inbox/threads/' + currentId).then(r => setCurrent(r.data)).catch(() => {}); }, 15000);
    return () => clearInterval(t);
  }, [currentId]);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'end' }); }, [current?.messages?.length]);

  const send = async () => {
    if (!draft.trim() || !current) return;
    try { await api.post('/api/inbox/threads/' + current.id + '/messages', { body: draft }); setDraft(''); open(current.id); }
    catch (e) { setError(errorOf(e, tx('The message could not be sent.'))); }
  };
  const start = async () => {
    try { const r = await api.post('/api/inbox/threads', starting); setStarting(null); await loadThreads(); open(r.data.id); }
    catch (e) { setError(errorOf(e, tx('The conversation could not be started.'))); }
  };
  const setStatus = async (status: string) => {
    try { await api.post('/api/inbox/threads/' + current.id + '/status', { status }); open(current.id); }
    catch (e) { setError(errorOf(e, tx('The conversation could not be updated.'))); }
  };
  const totalUnread = threads.reduce((n, t) => n + (t.unread || 0), 0);
  const q = query.trim().toLowerCase();
  const shown = !q ? threads : threads.filter(th =>
    [th.subject, th.customer_name, th.last_message].some(v => String(v || '').toLowerCase().includes(q)));
  const brand = theme.palette.primary.main;
  const nameOf = (th: any) => (staff && th.customer_name) ? th.customer_name : th.subject;
  const face = (who: string, size = 40) => {
    const tone = theme.palette[toneOf(who)].main;
    return <Avatar sx={{ width: size, height: size, fontSize: size * 0.38, fontWeight: 700, bgcolor: alpha(tone, 0.14), color: tone }}>{initialsOf(who)}</Avatar>;
  };
  const frameHeight = narrow ? (current ? 'calc(100vh - 210px)' : 'auto') : '72vh';

  const list = (
    <Box sx={{ width: narrow ? '100%' : 340, flexShrink: 0, display: 'flex', flexDirection: 'column', minHeight: 0,
      borderRight: narrow ? 0 : 1, borderColor: 'divider', bgcolor: alpha(brand, 0.02) }}>
      <Box sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
        <TextField fullWidth size="small" value={query} onChange={e => setQuery(e.target.value)}
          placeholder={t('common.search')} inputProps={{ 'aria-label': t('common.search') }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment>,
            sx: { borderRadius: 999, bgcolor: 'background.paper' } }} />
      </Box>
      <List disablePadding sx={{ overflow: 'auto', flex: 1 }}>
        {threads.length === 0 && (
          <Box sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>
            <ForumOutlined sx={{ fontSize: 36, color: alpha(brand, 0.5), mb: 1 }} />
            <Typography>No conversations yet.</Typography>
          </Box>
        )}
        {threads.length > 0 && shown.length === 0 && <Typography sx={{ p: 2.5, color: 'text.secondary' }}>{t('common.no_results')}</Typography>}
        {shown.map(th => {
          const who = nameOf(th);
          const on = th.id === currentId;
          return (
            <ListItemButton key={th.id} selected={on} onClick={() => open(th.id)}
              sx={{ gap: 1.5, alignItems: 'flex-start', py: 1.25, px: 1.5, borderBottom: 1, borderColor: 'divider',
                boxShadow: on ? 'inset 3px 0 0 ' + brand : 'none',
                '&.Mui-selected': { bgcolor: alpha(brand, 0.08) }, '&.Mui-selected:hover': { bgcolor: alpha(brand, 0.11) } }}>
              {face(who)}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontWeight: th.unread ? 700 : 600, fontSize: '0.93rem' }}>{who}</Typography>
                  <Typography sx={{ fontSize: '0.72rem', color: th.unread ? 'primary.main' : 'text.secondary', fontWeight: th.unread ? 700 : 400, flexShrink: 0 }}>
                    {shortWhen(th.last_message_at)}
                  </Typography>
                </Box>
                {staff && th.customer_name && <Typography noWrap sx={{ fontSize: '0.8rem', color: 'text.primary', opacity: 0.8 }}>{th.subject}</Typography>}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.25 }}>
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.8rem', color: th.unread ? 'text.primary' : 'text.secondary' }}>
                    {th.last_message || ''}
                  </Typography>
                  {th.status === 'closed' && <LockOutlined sx={{ fontSize: 14, color: 'text.disabled' }} />}
                  {th.unread > 0 && (th.unread > 1
                    ? <Chip size="small" color="primary" label={th.unread} sx={{ height: 18, fontSize: '0.68rem', fontWeight: 700 }} />
                    : <Box component="span" sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0 }} />)}
                </Box>
              </Box>
            </ListItemButton>
          );
        })}
      </List>
    </Box>
  );

  const messages: any[] = current?.messages || [];
  const pane = current && (
    <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', bgcolor: 'background.paper' }}>
      <Box sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, borderBottom: 1, borderColor: 'divider', display: 'flex', gap: 1.25, alignItems: 'center', flexWrap: 'wrap' }}>
        {narrow && <Button size="small" startIcon={<ArrowBackRounded />} onClick={() => setCurrent(null)} sx={{ textTransform: 'none', minWidth: 0 }}>Back</Button>}
        {face(nameOf(current), 36)}
        <Box sx={{ flex: 1, minWidth: 140 }}>
          <Typography noWrap sx={{ fontWeight: 700 }}>{current.subject}</Typography>
          {staff && current.customer_name && <Typography noWrap sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>{current.customer_name}</Typography>}
        </Box>
        <Chip size="small" label={statusLabel(current.status)} color={current.status === 'open' ? 'success' : 'warning'} variant="outlined" />
        {staff && edit && <Button size="small" variant="outlined" onClick={() => setStatus(current.status === 'open' ? 'closed' : 'open')} sx={{ textTransform: 'none', borderRadius: 999 }}>
          {current.status === 'open' ? 'Close conversation' : 'Reopen conversation'}</Button>}
      </Box>
      <Box sx={{ px: { xs: 1.5, sm: 2.5 }, py: 2, overflow: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 0.75, bgcolor: alpha(brand, 0.025) }}>
        {messages.map((m: any, i: number) => {
          const prev = messages[i - 1];
          const newDay = !prev || new Date(prev.at).toDateString() !== new Date(m.at).toDateString();
          const sameAuthor = !newDay && prev && prev.mine === m.mine && prev.author_name === m.author_name;
          return (
            <React.Fragment key={m.id}>
              {newDay && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, my: 1, color: 'text.secondary',
                  '&::before, &::after': { content: '""', flex: 1, borderTop: 1, borderColor: 'divider' } }}>
                  <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, px: 1.25, py: 0.25, borderRadius: 999, bgcolor: 'background.paper', border: 1, borderColor: 'divider' }}>
                    {dayLabel(m.at)}
                  </Typography>
                </Box>
              )}
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end', justifyContent: m.mine ? 'flex-end' : 'flex-start', mt: sameAuthor ? 0 : 0.75 }}>
                {!m.mine && <Box sx={{ width: 28, flexShrink: 0 }}>{!sameAuthor && face(m.author_name || nameOf(current), 28)}</Box>}
                <Box sx={{ maxWidth: { xs: '84%', sm: '72%' }, minWidth: 0 }}>
                  {!m.mine && !sameAuthor && m.author_name && <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', mb: 0.25, ml: 0.5 }}>{m.author_name}</Typography>}
                  <Box sx={{ px: 1.75, py: 1, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.92rem', lineHeight: 1.5,
                    borderRadius: m.mine ? '18px 18px 6px 18px' : '18px 18px 18px 6px',
                    bgcolor: m.mine ? 'primary.main' : 'background.paper', color: m.mine ? 'primary.contrastText' : 'text.primary',
                    border: m.mine ? 0 : 1, borderColor: 'divider',
                    boxShadow: m.mine ? '0 4px 14px ' + alpha(brand, 0.22) : '0 1px 2px ' + alpha(theme.palette.text.primary, 0.05) }}>{m.body}</Box>
                  <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary', textAlign: m.mine ? 'right' : 'left', mt: 0.25, mx: 0.5 }}>
                    {fmtDate(m.at, { timeStyle: 'short' })}
                  </Typography>
                </Box>
              </Box>
            </React.Fragment>
          );
        })}
        <div ref={endRef} />
      </Box>
      {edit && (current.status === 'open' ? (
        <Box sx={{ p: { xs: 1, sm: 1.5 }, borderTop: 1, borderColor: 'divider', display: 'flex', gap: 1, alignItems: 'flex-end', bgcolor: 'background.paper' }}>
          <TextField fullWidth size="small" multiline maxRows={5} placeholder="Write a message" value={draft}
            onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            InputProps={{ sx: { borderRadius: 3, bgcolor: alpha(brand, 0.03) } }} />
          <Button variant="contained" disabled={!draft.trim()} onClick={send} endIcon={<SendRounded />}
            sx={{ textTransform: 'none', borderRadius: 999, px: { xs: 1.5, sm: 2.5 }, flexShrink: 0, boxShadow: 'none' }}>Send</Button>
        </Box>
      ) : (
        <Box sx={{ p: 1.5, borderTop: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', bgcolor: alpha(theme.palette.warning.main, 0.06) }}>
          <LockOutlined fontSize="small" />
          <Typography sx={{ fontSize: '0.88rem' }}>This conversation is closed.</Typography>
        </Box>
      ))}
    </Box>
  );

  const empty = (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5, p: 4,
      color: 'text.secondary', textAlign: 'center', background: 'radial-gradient(circle at 50% 40%, ' + alpha(brand, 0.06) + ', transparent 60%)' }}>
      <Box sx={{ width: 72, height: 72, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: alpha(brand, 0.1), color: 'primary.main' }}>
        <ForumOutlined sx={{ fontSize: 34 }} />
      </Box>
      <Typography sx={{ fontWeight: 600, color: 'text.primary' }}>Choose a conversation.</Typography>
    </Box>
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 0.5, flexWrap: 'wrap' }}>
        {/* the count beside the title, not floating over the button */}
        <Box sx={{ flex: 1 }}>
          <Badge color="primary" badgeContent={totalUnread}>
            <PageTitle hint={"Messages"}>Messages</PageTitle>
          </Badge>
        </Box>
        {edit && <Button variant="contained" onClick={() => setStarting({ subject: '', body: '', customer_id: '' })} sx={{ textTransform: 'none', borderRadius: 999, boxShadow: 'none' }}>New conversation</Button>}
      </Box>
      <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem', mb: 2 }}>{tx(channelLine)}</Typography>
      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper variant="outlined" sx={{ display: 'flex', alignItems: 'stretch', borderRadius: 3, overflow: 'hidden',
        height: frameHeight, minHeight: narrow && !current ? 0 : 440, boxShadow: '0 10px 30px ' + alpha(brand, 0.06) }}>
        {(!narrow || !current) && list}
        {pane || (!narrow && empty)}
      </Paper>

      <Dialog open={!!starting} onClose={() => setStarting(null)} fullWidth maxWidth="sm">
        <DialogTitle>New conversation</DialogTitle>
        <DialogContent>
          {staff && <TextField select fullWidth margin="dense" label="With" value={starting?.customer_id || ''} onChange={e => setStarting({ ...starting, customer_id: e.target.value })}>
            {people.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
          </TextField>}
          <TextField fullWidth margin="dense" label="Subject" value={starting?.subject || ''} onChange={e => setStarting({ ...starting, subject: e.target.value })} />
          <TextField fullWidth margin="dense" multiline minRows={3} label="Message" value={starting?.body || ''} onChange={e => setStarting({ ...starting, body: e.target.value })} />
        </DialogContent>
        <DialogActions><Button onClick={() => setStarting(null)}>Cancel</Button>
          <Button variant="contained" disabled={!starting?.subject || !starting?.body || (staff && !starting?.customer_id)} onClick={start}>Send</Button></DialogActions>
      </Dialog>
    </Box>
  );
};

export default Messages;
