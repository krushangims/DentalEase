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
        <PageTitle hint={"RemindersBoard"}>{title}</PageTitle>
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

const PER_PAGE = 25;
const TABS = [['upcoming', 'reminders.tab_upcoming'], ['sent', 'reminders.tab_sent'], ['problems', 'reminders.tab_problems'], ['cancelled', 'reminders.tab_cancelled']];

const RemindersBoard: React.FC = () => {
  const [meta, setMeta] = useState<any>(null);
  const [tab, setTab] = useState('upcoming');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState<any>(null);
  const [found, setFound] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [stopping, setStopping] = useState<any>(null);
  const [dialogError, setDialogError] = useState('');
  const loadMeta = () => api.get('/api/reminders/meta').then(r => setMeta(r.data)).catch(e => setError(errorOf(e, 'scheduling.load_failed')));
  const load = () => api.get('/api/reminders', { params: { group: tab, limit: PER_PAGE, offset: page * PER_PAGE } })
    .then(r => { setRows(r.data?.items || []); setTotal(r.data?.total || 0); setError(''); })
    .catch(e => { setRows([]); setError(errorOf(e, 'scheduling.load_failed')); });
  useEffect(() => { loadMeta(); }, []);
  useEffect(() => { setRows(null); load(); }, [tab, page]);
  const search = (q: string) => api.get('/api/reminders/people', { params: { q } }).then(r => setFound(r.data)).catch(() => setFound([]));
  const failDialog = (e: any) => setDialogError(errorOf(e, 'scheduling.save_failed'));
  const save = () => api.post('/api/reminders', { user_id: adding.person?.id || '', due: adding.due, channels: adding.channels, label: adding.label })
    .then(() => { setAdding(null); load(); }).catch(failDialog);
  const saveSettings = () => api.put('/api/reminders/settings', {
      quiet_on: !!settings.quiet_on, quiet_start: settings.quiet_start, quiet_end: settings.quiet_end,
      offsets_hours: String(settings.offsets).split(',').map(x => Number(x.trim())).filter(x => x > 0), visit_channels: settings.visit_channels })
    .then(() => { setSettings(null); loadMeta(); }).catch(failDialog);
  const sendNow = () => api.post('/api/reminders/sweep').then(r => {
      const d = r.data || {};
      setNote(t('reminders.sweep_done', { sent: d.sent || 0, problems: (d.failed || 0) + (d.not_configured || 0), held: d.held || 0 })); load();
    }).catch(e => setError(errorOf(e, 'scheduling.save_failed')));
  const retry = (r: any) => api.post('/api/reminders/' + r.id + '/retry').then(load).catch(e => setError(errorOf(e, 'scheduling.save_failed')));
  const stop = () => api.post('/api/reminders/' + stopping.id + '/cancel').then(() => { setStopping(null); load(); }).catch(failDialog);
  const toggle = (list: string[], c: string) => list.includes(c) ? list.filter(x => x !== c) : [...list, c];
  const channelBoxes = (value: string[], set: (v: string[]) => void) => <FormGroup row>
    {['in-app', 'email', 'sms'].map(c => <FormControlLabel key={c} label={t(CHANNEL_KEY[c])} control={<Checkbox checked={value.includes(c)} onChange={() => set(toggle(value, c))} />} />)}
  </FormGroup>;
  const openAdd = () => { setDialogError(''); search(''); setAdding({ person: null, due: (meta?.today || '') + 'T09:00', channels: ['in-app'], label: '' }); };
  const openSettings = () => { setDialogError(''); setSettings({ quiet_on: meta.quiet_on, quiet_start: meta.quiet_start, quiet_end: meta.quiet_end, offsets: (meta.offsets_hours || []).join(', '), visit_channels: meta.visit_channels || [] }); };
  return (
    <Page title="Reminders" sub={t('reminders.board_intro')}
      action={<Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button startIcon={<SendOutlined />} onClick={sendNow}>{t('reminders.send_now')}</Button>
        <Button startIcon={<SettingsOutlined />} disabled={!meta} onClick={openSettings}>{t('reminders.settings')}</Button>
        <Button variant="contained" startIcon={<Add />} onClick={openAdd}>{t('reminders.add')}</Button></Box>}>
      {meta && <Alert severity="info" sx={{ mb: 2 }}>{channelLine(meta.channels || [])} {t('reminders.line_sweep')}</Alert>}
      {meta && !meta.timezone_set && <Alert severity="warning" sx={{ mb: 2 }}>{t('scheduling.tz_missing')}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {note && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNote('')}>{note}</Alert>}
      <Tabs value={tab} onChange={(_e, v) => { setPage(0); setTab(v); }} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }}>
        {TABS.map(([k, key]) => <Tab key={k} value={k} label={t(key)} />)}
      </Tabs>
      {rows === null && <Loading />}
      {rows && !rows.length && !error && <Paper variant="outlined" sx={emptyPanelSx}>
        <EmptyIcon><NotificationsActiveOutlined /></EmptyIcon>
        <Typography sx={emptyTextSx}>{t('reminders.empty')}</Typography></Paper>}
      {rows && rows.length > 0 && <Paper variant="outlined">
        {rows.map(r => <Box key={r.id} sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '170px minmax(0, 2fr) minmax(0, 1fr) auto' }, gap: 1, px: 2, py: 1.25, alignItems: 'center', borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
          <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{showWhen(r.due)}</Typography>
          <Box sx={{ minWidth: 0 }}><Typography noWrap sx={{ fontWeight: 600 }}>{r.person}</Typography>
            <Typography noWrap variant="body2" color="text.secondary">{r.label}</Typography>
            {r.reason && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{r.reason}</Typography>}</Box>
          <Typography variant="body2" color="text.secondary">{t(CHANNEL_KEY[r.channel] || r.channel)}</Typography>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <StatusChip s={r.status} />
            {r.status === 'pending' && <Button size="small" color="error" onClick={() => { setDialogError(''); setStopping(r); }}>{t('reminders.stop')}</Button>}
            {(r.status === 'failed' || r.status === 'not-configured') && <Button size="small" onClick={() => retry(r)}>{t('common.retry')}</Button>}
          </Box>
        </Box>)}
        {total > PER_PAGE && <TablePagination component="div" count={total} page={page} rowsPerPage={PER_PAGE} rowsPerPageOptions={[PER_PAGE]} onPageChange={(_e, p) => setPage(p)} />}
      </Paper>}
      <Dialog open={!!adding} onClose={() => setAdding(null)} fullWidth maxWidth="sm">
        <DialogTitle>{t('reminders.add')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {adding && <>
            <Autocomplete options={found} value={adding.person} getOptionLabel={o => o.name} isOptionEqualToValue={(a, b) => a.id === b.id}
              onChange={(_e, v) => setAdding({ ...adding, person: v })} onInputChange={(_e, v) => search(v)} noOptionsText={t('common.no_results')}
              renderInput={p => <TextField {...p} required autoFocus label={t('scheduling.person')} />} />
            <TextField required type="datetime-local" label={t('reminders.when')} InputLabelProps={{ shrink: true }} value={adding.due} onChange={e => setAdding({ ...adding, due: e.target.value })} />
            <TextField required label={t('reminders.label')} helperText={t('reminders.label_help')} value={adding.label} inputProps={{ maxLength: 160 }} onChange={e => setAdding({ ...adding, label: e.target.value })} />
            {channelBoxes(adding.channels, v => setAdding({ ...adding, channels: v }))}
          </>}
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setAdding(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={!adding?.person || !adding?.label?.trim() || !adding?.channels?.length} onClick={save}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={!!settings} onClose={() => setSettings(null)} fullWidth maxWidth="sm">
        <DialogTitle>{t('reminders.settings')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {settings && <>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t('reminders.for_visits')}</Typography>
            <TextField autoFocus label={t('reminders.offsets')} helperText={t('reminders.offsets_help')} value={settings.offsets} onChange={e => setSettings({ ...settings, offsets: e.target.value })} />
            {channelBoxes(settings.visit_channels, v => setSettings({ ...settings, visit_channels: v }))}
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t('reminders.quiet_hours')}</Typography>
            <FormControlLabel control={<Switch checked={!!settings.quiet_on} onChange={e => setSettings({ ...settings, quiet_on: e.target.checked })} />} label={t('reminders.quiet_help')} />
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
              <TextField type="time" label={t('common.from')} InputLabelProps={{ shrink: true }} disabled={!settings.quiet_on} value={settings.quiet_start} onChange={e => setSettings({ ...settings, quiet_start: e.target.value })} />
              <TextField type="time" label={t('common.to')} InputLabelProps={{ shrink: true }} disabled={!settings.quiet_on} value={settings.quiet_end} onChange={e => setSettings({ ...settings, quiet_end: e.target.value })} />
            </Box>
          </>}
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setSettings(null)}>{t('common.cancel')}</Button><Button variant="contained" onClick={saveSettings}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={!!stopping} onClose={() => setStopping(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('reminders.stop_title')}</DialogTitle>
        <DialogContent dividers><Typography>{stopping && (stopping.person + ' · ' + showWhen(stopping.due))}</Typography>
          {dialogError && <Alert severity="error" sx={{ mt: 2 }}>{dialogError}</Alert>}</DialogContent>
        <DialogActions><Button onClick={() => setStopping(null)}>{t('common.back')}</Button><Button color="error" variant="contained" onClick={stop}>{t('reminders.stop')}</Button></DialogActions>
      </Dialog>
    </Page>
  );
};

export default RemindersBoard;
