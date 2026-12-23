import PageTitle from '../design/PageTitle';
import { EmptyState } from '../design/EmptyState';
import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Alert, Chip, Avatar, TablePagination } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import SmsOutlined from '@mui/icons-material/SmsOutlined';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import NotificationsOffOutlined from '@mui/icons-material/NotificationsOffOutlined';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import api from '../api';
import { fmtDate, t, tx } from '../i18n';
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

// Every attempt to tell someone that something is waiting: sent, failed, or
// not set up. Addresses are masked; no notice carries what is waiting.
// Drawn as a delivery timeline: counts from the rows, then the attempts by day.
const SERVER_DOWN = "This needs the app's server, which is not running yet. Nothing was sent.";
const EVENTS: Record<string, string> = { message: 'New message', invoice: 'New invoice', results: 'New results', reminder: 'New reminder' };
const CHANNELS: Record<string, string> = { email: 'Email', sms: 'Text message' };
const STATUS: Record<string, string> = { sent: 'Sent', failed: 'Failed', 'not-configured': 'Not set up', 'turned-off': 'Turned off' };
const COLOR: Record<string, 'success' | 'error' | 'default' | 'warning'> = { sent: 'success', failed: 'error', 'turned-off': 'warning' };
const STATUS_ICON: Record<string, React.ReactElement> = {
  sent: <CheckCircleOutlineRounded />, failed: <ErrorOutlineRounded />,
  'not-configured': <SettingsOutlined />, 'turned-off': <NotificationsOffOutlined />,
};
const CHANNEL_ICON: Record<string, React.ReactElement> = { email: <MailOutlineRounded fontSize="small" />, sms: <SmsOutlined fontSize="small" /> };
const PER_PAGE = 25;
const dayOf = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toDateString(); };

const NoticesSent: React.FC = () => {
  const theme = useTheme();
  const channelLine = useChannelLine();
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const all = rows || [];
  const picked = all.filter(d => (!status || d.status === status) && (!channel || d.channel === channel));
  const shown = picked.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  const count = (s: string) => all.filter(d => d.status === s).length;
  const channels = Array.from(new Set(all.map(d => d.channel).filter(Boolean)));

  useEffect(() => {
    api.get('/api/notify/log').then(r => setRows(Array.isArray(r.data) ? r.data : [])).catch(e => {
      const st = e?.response?.status;
      setRows([]);
      setError(!st || (st === 404 && !e?.response?.data?.detail) ? tx(SERVER_DOWN)
        : (e?.response?.data?.detail ? tx(String(e.response.data.detail)) : tx('The delivery log could not be loaded.')));
    });
  }, []);

  const toneOf = (s: string) => {
    const c = COLOR[s];
    return c === 'success' ? theme.palette.success.main : c === 'error' ? theme.palette.error.main
      : c === 'warning' ? theme.palette.warning.main : theme.palette.text.secondary;
  };
  const channelTone = (c: string) => c === 'sms' ? theme.palette.secondary.main : c === 'email' ? theme.palette.primary.main : theme.palette.info.main;
  const pickStatus = (s: string) => { setStatus(status === s ? '' : s); setPage(0); };
  const pickChannel = (c: string) => { setChannel(c); setPage(0); };

  // the attempts on this page, by day
  const days: { key: string; at: string; items: any[] }[] = [];
  shown.forEach(d => {
    const key = dayOf(d.at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(d); else days.push({ key, at: d.at, items: [d] });
  });

  const tiles = [
    { key: '', label: tx('All'), value: all.length, tone: theme.palette.primary.main, icon: <MarkEmailReadOutlined fontSize="small" /> },
    ...Object.keys(STATUS).map(s => ({ key: s, label: tx(STATUS[s]), value: count(s), tone: toneOf(s), icon: React.cloneElement(STATUS_ICON[s], { fontSize: 'small' }) })),
  ];

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <PageTitle hint={"NoticesSent"}>Notices sent</PageTitle>
      <Alert severity="info" variant="outlined" sx={{ mb: 2, borderRadius: 2, bgcolor: alpha(theme.palette.info.main, 0.04) }}>{tx(channelLine)}</Alert>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {rows && !rows.length && !error && (
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center', borderRadius: 3 }}>
          <Box sx={{ width: 64, height: 64, mx: 'auto', mb: 1.5, borderRadius: '50%', display: 'grid', placeItems: 'center',
            bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' }}>
            <NotificationsNoneRounded sx={{ fontSize: 30 }} />
          </Box>
          <EmptyState hint={"NoticesSent"}>Nobody has been sent a notice yet.</EmptyState>
        </Paper>
      )}
      {rows && rows.length > 0 && (
        <>
          {/* counted from the rows: what happened to every attempt */}
          <Box sx={{ display: 'grid', gap: 1.5, mb: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', md: 'repeat(5, minmax(0, 1fr))' } }}>
            {tiles.map(k => {
              const on = status === k.key;
              return (
                <Paper key={k.key || 'all'} component="button" variant="outlined" onClick={() => pickStatus(k.key)} aria-pressed={on}
                  sx={{ p: 1.5, textAlign: 'left', cursor: 'pointer', font: 'inherit', borderRadius: 3, display: 'flex', flexDirection: 'column', gap: 0.75,
                    borderColor: on ? k.tone : 'divider', bgcolor: on ? alpha(k.tone, 0.07) : 'background.paper',
                    boxShadow: on ? '0 0 0 1px ' + k.tone : 'none', transition: 'background-color .15s, box-shadow .15s',
                    '&:hover': { bgcolor: alpha(k.tone, 0.05) }, '&:focus-visible': { outline: '2px solid ' + k.tone, outlineOffset: 2 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: k.tone }}>
                    {k.icon}
                    <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: 'text.secondary' }}>{k.label}</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '1.6rem', fontWeight: 800, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', color: k.value ? 'text.primary' : 'text.disabled' }}>{k.value}</Typography>
                </Paper>
              );
            })}
          </Box>
          {channels.length > 1 && (
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
              <Chip label={tx('All')} onClick={() => pickChannel('')} color={!channel ? 'primary' : 'default'} variant={!channel ? 'filled' : 'outlined'} />
              {channels.map(c => (
                <Chip key={c} icon={CHANNEL_ICON[c]} label={tx(CHANNELS[c] || c)} onClick={() => pickChannel(c)}
                  color={channel === c ? 'primary' : 'default'} variant={channel === c ? 'filled' : 'outlined'} />
              ))}
            </Box>
          )}
          <Paper variant="outlined" sx={{ borderRadius: 3, px: { xs: 1.5, sm: 2.5 }, py: 1 }}>
            {picked.length === 0 && <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{t('common.no_results')}</Typography>}
            {days.map(g => (
              <Box key={g.key + g.at} sx={{ py: 1.5, '& + &': { borderTop: 1, borderColor: 'divider' } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{fmtDate(g.at, { dateStyle: 'full' })}</Typography>
                  <Chip size="small" label={g.items.length} sx={{ height: 20, fontWeight: 700, bgcolor: alpha(theme.palette.primary.main, 0.08), color: 'primary.main' }} />
                </Box>
                {g.items.map((d, i) => {
                  const tone = channelTone(d.channel);
                  const lastOne = i === g.items.length - 1;
                  return (
                    <Box key={d.id} sx={{ display: 'flex', gap: { xs: 1.25, sm: 2 } }}>
                      <Typography variant="caption" sx={{ display: { xs: 'none', sm: 'block' }, width: 64, flexShrink: 0, pt: 1, textAlign: 'right', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtDate(d.at, { timeStyle: 'short' })}
                      </Typography>
                      {/* the rail: one dot per attempt, its channel inside */}
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                        <Avatar sx={{ width: 34, height: 34, bgcolor: alpha(tone, 0.12), color: tone, border: '2px solid', borderColor: 'background.paper', boxShadow: '0 0 0 1px ' + alpha(tone, 0.25) }}>
                          {CHANNEL_ICON[d.channel] || <NotificationsNoneRounded fontSize="small" />}
                        </Avatar>
                        {!lastOne && <Box sx={{ width: 2, flex: 1, minHeight: 12, bgcolor: 'divider', my: 0.5 }} />}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0, pb: lastOne ? 0.5 : 2, pt: 0.25 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 140 }}>{tx(EVENTS[d.event] || d.event)}</Typography>
                          <Chip size="small" color={COLOR[d.status] || 'default'} variant={COLOR[d.status] ? 'filled' : 'outlined'}
                            icon={STATUS_ICON[d.status]} label={tx(STATUS[d.status] || d.status)} sx={{ fontWeight: 600 }} />
                        </Box>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                          {tx(CHANNELS[d.channel] || d.channel)}{' · '}<Box component="span">Sent to</Box>{' '}
                          <Box component="span" sx={{ fontFamily: 'monospace', color: 'text.primary' }}>{d.to || '—'}</Box>
                          <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>{' · ' + fmtDate(d.at, { timeStyle: 'short' })}</Box>
                        </Typography>
                        {d.reason && d.status !== 'sent' && (
                          <Typography variant="caption" sx={{ display: 'inline-block', mt: 0.75, px: 1, py: 0.25, borderRadius: 1.5,
                            color: 'text.secondary', bgcolor: alpha(toneOf(d.status), 0.08) }}>{d.reason}</Typography>
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            ))}
            {picked.length > PER_PAGE && (
              <TablePagination component="div" count={picked.length} page={page} rowsPerPage={PER_PAGE}
                rowsPerPageOptions={[PER_PAGE]} onPageChange={(_e, p) => setPage(p)} />
            )}
          </Paper>
        </>
      )}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        The last 200 attempts. A notice says only that something is waiting in the app, never what.
      </Typography>
    </Box>
  );
};

export default NoticesSent;
