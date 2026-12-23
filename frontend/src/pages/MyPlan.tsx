import PageTitle from '../design/PageTitle';
import { EmptyIcon, emptyPanelSx, emptyTextSx } from '../design/EmptyState';
import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, TextField, MenuItem, Dialog, DialogTitle, DialogContent, DialogContentText,
         DialogActions, LinearProgress, CircularProgress, FormControlLabel, Switch } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import PauseCircleOutline from '@mui/icons-material/PauseCircleOutline';
import EventOutlined from '@mui/icons-material/EventOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ShowChartOutlined from '@mui/icons-material/ShowChartOutlined';
import api from '../api';
import { fmtDate, fmtNumber, t, tx } from '../i18n';

const errorOf = (e: any, fallback: string) => {
  const st = e?.response?.status;
  if (!st || (st === 404 && !e?.response?.data?.detail)) return t('feature.err_server');
  if (st === 403) return t('feature.err_forbidden');
  if (st === 409) return t('plan.err_conflict');
  if (st === 422) return t('plan.err_invalid');
  return fallback;
};
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const longDay = (s: string) => fmtDate(s + 'T12:00:00Z', { dateStyle: 'medium', timeZone: 'UTC' });
const STATUS: Record<string, { key: string; icon: React.ReactElement; color: 'default' | 'success' | 'info' }> = {
  open: { key: 'plan.status_open', icon: <RadioButtonUnchecked />, color: 'info' },
  met: { key: 'plan.status_met', icon: <CheckCircleOutline />, color: 'success' },
  stopped: { key: 'plan.status_stopped', icon: <PauseCircleOutline />, color: 'default' },
};
const StatusChip: React.FC<{ s: string }> = ({ s }) => {
  const d = STATUS[s] || STATUS.open;
  return <Chip size="small" icon={d.icon} color={d.color} variant="outlined" label={t(d.key)} />;
};
const DueChip: React.FC<{ g: any }> = ({ g }) => {
  if (g.status !== 'open') return null;
  const days = Math.round((new Date(g.target_date + 'T00:00:00Z').getTime() - new Date(today() + 'T00:00:00Z').getTime()) / 86400000);
  if (days < 0) return <Chip size="small" color="error" variant="outlined" icon={<WarningAmberOutlined />} label={t('plan.days_overdue', { days: -days })} />;
  return <Chip size="small" color={days <= 7 ? 'warning' : 'default'} variant="outlined" icon={<EventOutlined />} label={t('plan.days_left', { days })} />;
};
const measureName = (p: any) => p.i18n ? t(p.i18n) : tx(p.label);
const one = (n: number) => fmtNumber(n, { maximumFractionDigits: 1 });
const ProgressLine: React.FC<{ p: any }> = ({ p }) => !p ? null : (
  <Box sx={{ mt: 1 }}>
    <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {measureName(p)}{p.latest != null ? ': ' + one(p.latest) + (p.unit ? ' ' + p.unit : '') : ': —'}{p.target != null ? ' · ' + t('plan.target_value', { value: one(p.target) }) : ''}
    </Typography>
    {p.percent != null && <LinearProgress variant="determinate" value={p.percent} sx={{ mt: 0.5 }} aria-label={measureName(p)} />}
  </Box>
);

const MyPlan: React.FC = () => {
  const navigate = useNavigate();
  const [goals, setGoals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState<any>(null);
  const [done, setDone] = useState(true);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.get('/api/careplan/goals').then(r => setGoals(r.data.items || []))
    .catch(e => setError(errorOf(e, t('feature.err_load')))).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  const save = async () => {
    setBusy(true); setError('');
    try { await api.post('/api/careplan/goals/' + checking.id + '/checkins', { on_date: today(), done, note }); setChecking(null); load(); }
    catch (e) { setChecking(null); setError(errorOf(e, t('feature.err_save'))); } finally { setBusy(false); }
  };
  const progressRoute = "";
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <PageTitle hint={"MyPlan"}>My plan</PageTitle>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('plan.mine_intro')}</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? <Box sx={{ p: 3 }}><CircularProgress size={24} aria-label={t('common.loading')} /></Box>
        : goals.length === 0 ? (
          <Paper variant="outlined" sx={emptyPanelSx}>
            <EmptyIcon><FlagOutlined /></EmptyIcon>
            <Typography sx={emptyTextSx}>{t('plan.mine_empty')}</Typography>
          </Paper>
        ) : goals.map(g => {
          const last = (g.checkins || [])[0];
          const isToday = last && last.on_date === today();
          return (
            <Paper key={g.id} variant="outlined" sx={{ p: 2, mb: 1.5 }}>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <Box sx={{ minWidth: 0, flex: '1 1 260px' }}>
                  <Typography sx={{ fontWeight: 600 }}>{g.title}</Typography>
                  {g.details && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{g.details}</Typography>}
                  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1 }}>
                    <StatusChip s={g.status} /><DueChip g={g} />
                    <Chip size="small" variant="outlined" label={t('plan.by_date', { date: longDay(g.target_date) })} />
                  </Box>
                  <ProgressLine p={g.progress} />
                  {last && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>{t('plan.last_checkin', { date: longDay(last.on_date) })}</Typography>}
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {g.status === 'open' && <Button variant="contained" startIcon={<CheckCircleOutline />} onClick={() => { setChecking(g); setDone(isToday ? last.done : true); setNote(isToday ? last.note : ''); }}>{isToday ? t('plan.change_checkin') : t('plan.check_in')}</Button>}
                  {progressRoute && g.progress && <Button startIcon={<ShowChartOutlined />} onClick={() => navigate(progressRoute)}>{t('plan.see_progress')}</Button>}
                </Box>
              </Box>
            </Paper>
          );
        })}
      <Dialog open={!!checking} onClose={() => setChecking(null)} fullWidth maxWidth="sm">
        <DialogTitle>{t('plan.check_in')}: {checking?.title}</DialogTitle>
        <DialogContent>
          <FormControlLabel sx={{ mb: 1 }} control={<Switch checked={done} onChange={e => setDone(e.target.checked)} />} label={t('plan.checkin_done')} />
          <TextField fullWidth multiline minRows={2} label={t('plan.checkin_note')} value={note} inputProps={{ maxLength: 500 }} onChange={e => setNote(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setChecking(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={busy} onClick={save}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MyPlan;
