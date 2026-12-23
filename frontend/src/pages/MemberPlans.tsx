import PageTitle from '../design/PageTitle';
import { EmptyIcon, emptyPanelSx, emptyTextSx } from '../design/EmptyState';
import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, MenuItem, Paper, Stack, Switch,
         Tab, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Tabs, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CardMembershipOutlinedIcon from '@mui/icons-material/CardMembershipOutlined';
import api from '../api';
import { fmtDate, fmtMoney, t, tx } from '../i18n';

const errorOf = (e: any, fallback: string) => {
  if (!e?.response?.status) return t('b12.server_down');
  const d = e.response.data?.detail;
  return typeof d === 'string' ? tx(d) : fallback;
};
const STATE: Record<string, { key: string; color: 'default' | 'info' | 'warning' | 'success' | 'error' }> = {
  starting: { key: 'b12.subs.state_waiting', color: 'warning' }, created: { key: 'b12.subs.state_waiting', color: 'warning' },
  authenticated: { key: 'b12.subs.state_authenticated', color: 'info' }, active: { key: 'b12.subs.state_active', color: 'success' },
  pending: { key: 'b12.subs.state_pending', color: 'warning' }, halted: { key: 'b12.subs.state_halted', color: 'error' },
  paused: { key: 'b12.subs.state_paused', color: 'default' }, cancelled: { key: 'b12.subs.state_cancelled', color: 'default' },
  completed: { key: 'b12.subs.state_completed', color: 'default' }, expired: { key: 'b12.subs.state_expired', color: 'default' },
};
const StateChip: React.FC<{ s: string }> = ({ s }) => {
  const d = STATE[s] || { key: 'b12.subs.state_waiting', color: 'default' as const };
  return <Chip size="small" color={d.color} variant={d.color === 'default' ? 'outlined' : 'filled'} label={t(d.key)} />;
};
const UNIT: Record<string, string> = { daily: 'b12.subs.every_days', weekly: 'b12.subs.every_weeks', monthly: 'b12.subs.every_months', yearly: 'b12.subs.every_years' };
const interval = (p: any) => t(UNIT[p.period] || UNIT.monthly, { count: p.every });
const GatewayNote: React.FC<{ gw: any }> = ({ gw }) => !gw ? null
  : !gw.configured ? <Alert severity="warning" sx={{ mb: 2 }}>{t('b12.subs.not_set_up')}</Alert>
  : gw.mode === 'test' ? <Alert severity="info" sx={{ mb: 2 }}>{t('b12.subs.test_mode')}</Alert> : null;
const Head: React.FC<{ title: string; sub: string; action?: React.ReactNode }> = ({ title, sub, action }) => (
  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
    <Box sx={{ minWidth: 0 }}>
      <PageTitle hint={"MemberPlans"}>{title}</PageTitle>
      <Typography variant="body2" color="text.secondary">{sub}</Typography>
    </Box>
    {action}
  </Box>
);

const EMPTY = { name: '', description: '', amount: '', period: 'monthly', every: 1, active: true };

// Plans on offer, and who is on them.
const MemberPlans: React.FC = () => {
  const [tab, setTab] = useState(0);
  const [gw, setGw] = useState<any>(null);
  const [plans, setPlans] = useState<any[] | null>(null);
  const [subs, setSubs] = useState<any>({ total: 0, items: [] });
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState<any>(null);
  const [error, setError] = useState('');
  const [dlgError, setDlgError] = useState('');

  const loadPlans = () => api.get('/api/subscriptions/plans', { params: { include_retired: true } })
    .then(r => { setPlans(r.data || []); setError(''); })
    .catch(e => { setPlans([]); setError(errorOf(e, t('common.error_generic'))); });
  useEffect(() => { loadPlans(); api.get('/api/subscriptions/status').then(r => setGw(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    api.get('/api/subscriptions/subscribers', { params: { limit: 50, offset: page * 50 } }).then(r => setSubs(r.data || { total: 0, items: [] }))
      .catch(e => setError(errorOf(e, t('common.error_generic'))));
  }, [page]);

  const save = async () => {
    setDlgError('');
    if (!String(draft.name).trim() || !(Number(draft.amount) > 0)) { setDlgError(t('b12.subs.need_fields')); return; }
    const body = { name: draft.name, description: draft.description, amount: Number(draft.amount), period: draft.period, every: Number(draft.every) || 1, active: draft.active };
    try {
      if (draft.id) await api.put('/api/subscriptions/plans/' + draft.id, body); else await api.post('/api/subscriptions/plans', body);
      setDraft(null); loadPlans();
    } catch (e) { setDlgError(errorOf(e, t('common.error_generic'))); }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Head title="Plans & subscribers" sub={t('b12.subs.staff_subtitle')} action={tab === 0
        ? <Button variant="contained" startIcon={<AddIcon />} onClick={() => { setDlgError(''); setDraft({ ...EMPTY }); }}>{t('b12.subs.add_plan')}</Button> : undefined} />
      <GatewayNote gw={gw} />
      <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label={t('b12.subs.tab_plans')} />
        <Tab label={t('b12.subs.tab_subscribers')} />
      </Tabs>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {tab === 0 && plans === null && <LinearProgress />}
      {tab === 0 && plans !== null && !plans.length && !error && (
        <Paper variant="outlined" sx={emptyPanelSx}>
          <EmptyIcon><CardMembershipOutlinedIcon /></EmptyIcon>
          <Typography sx={emptyTextSx}>{t('b12.subs.no_plans_staff')}</Typography>
        </Paper>
      )}
      {tab === 0 && !!plans?.length && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>{t('b12.subs.plan')}</TableCell><TableCell align="right">{t('b12.subs.price')}</TableCell>
              <TableCell>{t('b12.subs.repeats')}</TableCell><TableCell>{t('common.status')}</TableCell><TableCell />
            </TableRow></TableHead>
            <TableBody>
              {plans.map(p => (
                <TableRow key={p.id}>
                  <TableCell>{p.name}</TableCell>
                  <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{fmtMoney(p.amount, p.currency)}</TableCell>
                  <TableCell>{interval(p)}</TableCell>
                  <TableCell><Chip size="small" variant="outlined" color={p.active ? 'success' : 'default'} label={p.active ? t('b12.subs.on_offer') : t('b12.subs.retired')} /></TableCell>
                  <TableCell align="right"><Button size="small" onClick={() => { setDlgError(''); setDraft({ ...p }); }}>{t('common.edit')}</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {tab === 1 && !subs.items.length && !error && (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}><Typography color="text.secondary">{t('b12.subs.no_subscribers')}</Typography></Paper>
      )}
      {tab === 1 && subs.items.length > 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>{t('b12.subs.person')}</TableCell><TableCell>{t('b12.subs.plan')}</TableCell>
              <TableCell>{t('common.status')}</TableCell><TableCell>{t('b12.subs.next_charge_column')}</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {subs.items.map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell>{s.person}</TableCell>
                  <TableCell>{s.plan_name}</TableCell>
                  <TableCell><Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', rowGap: 0.5 }}><StateChip s={s.status} />{s.cancel_at_period_end && <Chip size="small" variant="outlined" label={t('b12.subs.ending')} />}</Stack></TableCell>
                  <TableCell>{s.next_charge ? fmtDate(s.next_charge) : ''}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination component="div" count={subs.total} page={page} rowsPerPage={50} rowsPerPageOptions={[50]} onPageChange={(_e, p) => setPage(p)} />
        </TableContainer>
      )}
      <Dialog open={!!draft} onClose={() => setDraft(null)} fullWidth maxWidth="sm">
        <DialogTitle>{draft?.id ? t('b12.subs.edit_plan') : t('b12.subs.add_plan')}</DialogTitle>
        {draft && <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {dlgError && <Alert severity="error">{dlgError}</Alert>}
            {draft.locked && <Alert severity="info">{t('b12.subs.locked')}</Alert>}
            <TextField autoFocus required fullWidth size="small" label={t('b12.subs.plan')} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
            <TextField fullWidth multiline minRows={2} size="small" label={t('b12.subs.description')} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} />
            <TextField required fullWidth size="small" type="number" disabled={draft.locked} label={t('b12.subs.price')} value={draft.amount} onChange={e => setDraft({ ...draft, amount: e.target.value })} inputProps={{ min: 0, step: 'any' }} />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField fullWidth size="small" type="number" disabled={draft.locked} label={t('b12.subs.repeat_every')} value={draft.every} onChange={e => setDraft({ ...draft, every: e.target.value })} inputProps={{ min: 1, max: 365 }} />
              <TextField select fullWidth size="small" disabled={draft.locked} label={t('b12.subs.unit')} value={draft.period} onChange={e => setDraft({ ...draft, period: e.target.value, every: e.target.value === 'daily' ? Math.max(7, Number(draft.every) || 7) : draft.every })}>
                <MenuItem value="daily">{t('b12.subs.unit_days')}</MenuItem>
                <MenuItem value="weekly">{t('b12.subs.unit_weeks')}</MenuItem>
                <MenuItem value="monthly">{t('b12.subs.unit_months')}</MenuItem>
                <MenuItem value="yearly">{t('b12.subs.unit_years')}</MenuItem>
              </TextField>
            </Stack>
            <FormControlLabel control={<Switch checked={draft.active !== false} onChange={e => setDraft({ ...draft, active: e.target.checked })} />} label={t('b12.subs.on_offer')} />
          </Stack>
        </DialogContent>}
        <DialogActions>
          <Button onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={save}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MemberPlans;
