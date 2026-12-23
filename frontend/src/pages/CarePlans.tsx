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

const BLANK = { title: '', details: '', target_date: '', measure_key: '', target_value: '' };

const CarePlans: React.FC = () => {
  const [people, setPeople] = useState<any[]>([]);
  const [measures, setMeasures] = useState<any[]>([]);
  const [person, setPerson] = useState('');
  const [goals, setGoals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const [dialogError, setDialogError] = useState('');
  const [moving, setMoving] = useState<any>(null);     // { goal, to }
  const [busy, setBusy] = useState(false);
  const load = () => {
    setLoading(true);
    api.get('/api/careplan/goals', { params: { person_id: person || undefined } }).then(r => setGoals(r.data.items || []))
      .catch(e => setError(errorOf(e, t('feature.err_load')))).finally(() => setLoading(false));
  };
  useEffect(() => {
    api.get('/api/careplan/people').then(r => setPeople(r.data || [])).catch(e => setError(errorOf(e, t('feature.err_load'))));
    if (false) api.get('/api/progress/measures').then(r => setMeasures(r.data || [])).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [person]);
  const nameOf = (id: string) => people.find(p => p.id === id)?.name || id;
  const save = async () => {
    setBusy(true); setDialogError('');
    const body = { person_id: edit.person_id, title: edit.title, details: edit.details, target_date: edit.target_date,
                   measure_key: edit.measure_key || '', target_value: edit.target_value === '' || edit.target_value == null ? null : Number(edit.target_value) };
    try {
      if (edit.id) await api.put('/api/careplan/goals/' + edit.id, body);
      else await api.post('/api/careplan/goals', body);
      setEdit(null); load();
    } catch (e) { setDialogError(errorOf(e, t('feature.err_save'))); } finally { setBusy(false); }
  };
  const move = async () => {
    setBusy(true); setError('');
    try { await api.post('/api/careplan/goals/' + moving.goal.id + '/status', { status: moving.to }); setMoving(null); load(); }
    catch (e) { setMoving(null); setError(errorOf(e, t('feature.err_save'))); } finally { setBusy(false); }
  };
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        <Box>
          <PageTitle hint={"CarePlans"}>Care plans</PageTitle>
          <Typography variant="body2" color="text.secondary">{t('plan.staff_intro')}</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddOutlined />} disabled={people.length === 0}
          onClick={() => { setDialogError(''); setEdit({ ...BLANK, person_id: person || '' }); }}>{t('plan.add_goal')}</Button>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <TextField select size="small" label={t('plan.person')} value={person} onChange={e => setPerson(e.target.value)} sx={{ mb: 2, minWidth: 260, maxWidth: '100%' }}>
        <MenuItem value="">{t('plan.everyone')}</MenuItem>
        {people.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
      </TextField>
      {loading ? <Box sx={{ p: 3 }}><CircularProgress size={24} aria-label={t('common.loading')} /></Box>
        : goals.length === 0 ? (
          <Paper variant="outlined" sx={emptyPanelSx}>
            <EmptyIcon><FlagOutlined /></EmptyIcon>
            <Typography sx={emptyTextSx}>{t('plan.staff_empty')}</Typography>
          </Paper>
        ) : goals.map(g => (
          <Paper key={g.id} variant="outlined" sx={{ p: 2, mb: 1.5 }}>
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <Box sx={{ minWidth: 0, flex: '1 1 260px' }}>
                <Typography variant="caption" color="text.secondary">{nameOf(g.person_id)}</Typography>
                <Typography sx={{ fontWeight: 600 }}>{g.title}</Typography>
                {g.details && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{g.details}</Typography>}
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1 }}>
                  <StatusChip s={g.status} /><DueChip g={g} />
                  <Chip size="small" variant="outlined" label={t('plan.by_date', { date: longDay(g.target_date) })} />
                </Box>
                <ProgressLine p={g.progress} />
                {(g.checkins || []).slice(0, 3).map((c: any) => (
                  <Typography key={c.on_date} variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    {longDay(c.on_date)} · {c.done ? t('plan.checkin_yes') : t('plan.checkin_no')}{c.note ? ' · ' + c.note : ''}
                  </Typography>
                ))}
              </Box>
              <Box sx={{ display: 'flex', flexDirection: { xs: 'row', sm: 'column' }, gap: 1, flexWrap: 'wrap' }}>
                {g.status === 'open' && <Button variant="contained" startIcon={<CheckCircleOutline />} onClick={() => setMoving({ goal: g, to: 'met' })}>{t('plan.mark_met')}</Button>}
                {g.status === 'open' && <Button onClick={() => { setDialogError(''); setEdit({ ...g, target_value: g.target_value ?? '' }); }}>{t('common.edit')}</Button>}
                {g.status === 'open' && <Button color="inherit" onClick={() => setMoving({ goal: g, to: 'stopped' })}>{t('plan.stop')}</Button>}
                {g.status !== 'open' && <Button onClick={() => setMoving({ goal: g, to: 'open' })}>{t('plan.reopen')}</Button>}
              </Box>
            </Box>
          </Paper>
        ))}

      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="sm">
        <DialogTitle>{edit?.id ? t('plan.edit_goal') : t('plan.add_goal')}</DialogTitle>
        <DialogContent>
          {dialogError && <Alert severity="error" sx={{ mb: 2 }}>{dialogError}</Alert>}
          {edit && (
            <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
              <TextField select required disabled={!!edit.id} label={t('plan.person')} value={edit.person_id} onChange={e => setEdit({ ...edit, person_id: e.target.value })}>
                {people.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
              </TextField>
              <TextField required autoFocus label={t('plan.goal_title')} value={edit.title} inputProps={{ maxLength: 200 }} onChange={e => setEdit({ ...edit, title: e.target.value })} />
              <TextField multiline minRows={2} label={t('plan.goal_details')} value={edit.details} onChange={e => setEdit({ ...edit, details: e.target.value })} />
              <TextField required type="date" label={t('plan.target_date')} InputLabelProps={{ shrink: true }} value={edit.target_date} onChange={e => setEdit({ ...edit, target_date: e.target.value })} />
              {measures.length > 0 && (
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr' } }}>
                  <TextField select label={t('plan.follows_measure')} value={edit.measure_key} onChange={e => setEdit({ ...edit, measure_key: e.target.value })}>
                    <MenuItem value="">{t('plan.no_measure')}</MenuItem>
                    {measures.map(m => <MenuItem key={m.key} value={m.key}>{measureName(m)}</MenuItem>)}
                  </TextField>
                  <TextField inputMode="decimal" disabled={!edit.measure_key} label={t('plan.target_number')} value={edit.target_value} onChange={e => setEdit({ ...edit, target_value: e.target.value })} />
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEdit(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={busy || !edit?.title?.trim() || !edit?.person_id || !edit?.target_date} onClick={save}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!moving} onClose={() => setMoving(null)} fullWidth maxWidth="xs">
        <DialogTitle>{moving ? t('plan.move_' + moving.to) : ''}</DialogTitle>
        <DialogContent><DialogContentText>{t('plan.move_body', { goal: moving?.goal?.title || '', person: moving ? nameOf(moving.goal.person_id) : '' })}</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setMoving(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={busy} onClick={move}>{t('common.confirm')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CarePlans;
