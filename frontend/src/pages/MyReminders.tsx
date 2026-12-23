import PageTitle from '../design/PageTitle';
import { EmptyIcon, emptyPanelSx, emptyTextSx } from '../design/EmptyState';
import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, TextField, Dialog, DialogTitle, DialogContent, DialogActions,
         Switch, FormControlLabel, Tabs, Tab, Checkbox, FormGroup, CircularProgress, Autocomplete, TablePagination } from '@mui/material';
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined';
import NotificationsOffOutlined from '@mui/icons-material/NotificationsOffOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import HistoryToggleOffOutlined from '@mui/icons-material/HistoryToggleOffOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import Add from '@mui/icons-material/Add';
import api from '../api';
import { fmtDate, t } from '../i18n';

const DETAILS: Record<string, string> = {"Only the staff can do that.": "scheduling.err_staff_only", "Read-only access": "scheduling.err_read_only", "A reminder goes out between 1 hour and 30 days before.": "reminders.err_offset", "Choose who the reminder is for.": "reminders.err_person", "Choose a time in the future.": "reminders.err_future", "This reminder has already gone or been stopped.": "reminders.err_gone", "This reminder cannot be sent again.": "reminders.err_no_retry"};
const errorOf = (e: any, fallback: string) => {
  if (!e?.response?.status) return t('scheduling.server_down');
  const d = e?.response?.data?.detail;
  return t((typeof d === 'string' && DETAILS[d]) || fallback);
};
// The clinic's wall clock, written as it is: never moved to the browser's zone.
const wall = (s: string) => {
  const [y, m, d, h, mi] = String(s || '').split(/[-T:]/).map(Number);
  return new Date(y, (m || 1) - 1, d || 1, h || 0, mi || 0);
};
const showWhen = (s: string) => fmtDate(wall(s), { dateStyle: 'medium', timeStyle: 'short' });
const CHANNEL_KEY: Record<string, string> = { 'in-app': 'reminders.channel_in_app', email: 'reminders.channel_email', sms: 'reminders.channel_sms' };
const STATUS: Record<string, { key: string; color: 'default' | 'info' | 'success' | 'warning' | 'error'; icon: React.ReactElement }> = {
  pending: { key: 'reminders.status_pending', color: 'info', icon: <ScheduleOutlined /> },
  sending: { key: 'reminders.status_pending', color: 'info', icon: <ScheduleOutlined /> },
  sent: { key: 'reminders.status_sent', color: 'success', icon: <CheckCircleOutline /> },
  failed: { key: 'reminders.status_failed', color: 'error', icon: <ErrorOutline /> },
  'not-configured': { key: 'reminders.status_not_configured', color: 'warning', icon: <SettingsOutlined /> },
  'turned-off': { key: 'reminders.status_turned_off', color: 'default', icon: <NotificationsOffOutlined /> },
  'opted-out': { key: 'reminders.status_opted_out', color: 'default', icon: <NotificationsOffOutlined /> },
  missed: { key: 'reminders.status_missed', color: 'warning', icon: <HistoryToggleOffOutlined /> },
  cancelled: { key: 'reminders.status_cancelled', color: 'default', icon: <BlockOutlined /> },
};
const StatusChip: React.FC<{ s: string }> = ({ s }) => {
  const d = STATUS[s] || STATUS.pending;
  return <Chip size="small" icon={d.icon} color={d.color} variant={d.color === 'default' ? 'outlined' : 'filled'} label={t(d.key)} />;
};
const Page: React.FC<{ title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, sub, action, children }) => (
  <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
      <Box sx={{ minWidth: 0 }}>
        <PageTitle hint={"MyReminders"}>{title}</PageTitle>
        {sub && <Typography variant="body2" color="text.secondary">{sub}</Typography>}
      </Box>
      {action}
    </Box>
    {children}
  </Box>
);
const Loading: React.FC = () => <Box sx={{ py: 4, textAlign: 'center' }} role="status"><CircularProgress size={28} aria-label={t('common.loading')} /></Box>;
// Says what is really set up: never "will be emailed" without a mail server.
const channelLine = (ch: string[]) => {
  const e = ch.includes('email'), s = ch.includes('sms');
  return t(e && s ? 'reminders.line_both' : e ? 'reminders.line_email' : s ? 'reminders.line_sms' : 'reminders.line_none');
};

const KIND_KEY: Record<string, string> = { visit: 'reminders.kind_visit', general: 'reminders.kind_general' };

const MyReminders: React.FC = () => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [kinds, setKinds] = useState<any[]>([]);
  const [channels, setChannels] = useState<string[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/api/reminders/mine').then(r => setRows(r.data)).catch(e => { setRows([]); setError(errorOf(e, 'scheduling.load_failed')); });
    api.get('/api/reminders/opt-outs').then(r => setKinds(r.data)).catch(() => setKinds([]));
    api.get('/api/reminders/meta').then(r => setChannels(r.data?.channels || [])).catch(() => setChannels([]));
  }, []);
  const setStopped = (kind: string, stopped: boolean) => api.put('/api/reminders/opt-outs/' + kind, { stopped })
    .then(() => setKinds(kinds.map(k => k.kind === kind ? { ...k, stopped } : k)))
    .catch(e => setError(errorOf(e, 'scheduling.save_failed')));
  const line = (r: any) => <Box key={r.id} sx={{ display: 'flex', gap: 1.5, alignItems: 'center', px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
    {r.state === 'sent' ? <NotificationsActiveOutlined color="primary" /> : <ScheduleOutlined color="action" />}
    <Box sx={{ minWidth: 0, flex: 1 }}><Typography sx={{ fontWeight: 600 }}>{r.label || t(KIND_KEY[r.kind] || 'reminders.kind_general')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{showWhen(r.event || r.due)}</Typography></Box>
    <StatusChip s={r.state === 'sent' ? 'sent' : 'pending'} />
  </Box>;
  return (
    <Page title="My reminders" sub={t('reminders.mine_intro')}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 3fr) minmax(0, 2fr)' }, alignItems: 'start' }}>
        <Box sx={{ minWidth: 0 }}>
          {rows === null && <Loading />}
          {rows && !rows.length && !error && <Paper variant="outlined" sx={emptyPanelSx}>
            <EmptyIcon><NotificationsActiveOutlined /></EmptyIcon>
            <Typography sx={emptyTextSx}>{t('reminders.mine_empty')}</Typography></Paper>}
          {rows && rows.length > 0 && <Paper variant="outlined">{rows.map(line)}</Paper>}
        </Box>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography sx={{ fontWeight: 700, mb: 1 }}>{t('reminders.stop_these')}</Typography>
          {kinds.map(k => <FormControlLabel key={k.kind} sx={{ display: 'flex' }} label={t(KIND_KEY[k.kind] || k.kind)}
            control={<Switch checked={!k.stopped} onChange={e => setStopped(k.kind, !e.target.checked)} />} />)}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>{channelLine(channels)}</Typography>
        </Paper>
      </Box>
    </Page>
  );
};

export default MyReminders;
