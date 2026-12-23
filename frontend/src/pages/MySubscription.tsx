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
      <PageTitle hint={"MySubscription"}>{title}</PageTitle>
      <Typography variant="body2" color="text.secondary">{sub}</Typography>
    </Box>
    {action}
  </Box>
);

const loadScript = (src: string) => new Promise<void>((ok, fail) => {
  if (document.querySelector('script[src="' + src + '"]')) { ok(); return; }
  const s = document.createElement('script');
  s.src = src; s.onload = () => ok(); s.onerror = () => fail(new Error('script'));
  document.head.appendChild(s);
});

// The customer's own plan. Only the gateway, signed, says it is active.
const MySubscription: React.FC = () => {
  const [gw, setGw] = useState<any>(null);
  const [plans, setPlans] = useState<any[] | null>(null);
  const [sub, setSub] = useState<any>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);

  const load = () => Promise.all([api.get('/api/subscriptions/plans'), api.get('/api/subscriptions/mine'), api.get('/api/subscriptions/status')])
    .then(([p, m, g]) => { setPlans(p.data || []); setSub(m.data?.subscription || null); setGw(g.data); setError(''); })
    .catch(e => { setPlans([]); setError(errorOf(e, t('common.error_generic'))); });
  useEffect(() => { load(); }, []);

  const subscribe = async (plan: any) => {
    setBusy(plan.id); setError(''); setNotice('');
    try {
      const { data } = await api.post('/api/subscriptions/subscribe', { plan_id: plan.id });
      setSub(data.subscription);
      await loadScript('https://checkout.razorpay.com/v1/checkout.js');
      const rzp = new (window as any).Razorpay({
        key: data.checkout.key_id, subscription_id: data.checkout.subscription_id, name: plan.name,
        handler: async (resp: any) => {
          try {
            const { data: out } = await api.post('/api/subscriptions/mine/verify', resp);
            setSub(out.subscription);
            setNotice(out.subscription?.status === 'active' ? t('b12.subs.started') : t('b12.subs.confirming'));
          } catch (e) { setError(errorOf(e, t('common.error_generic'))); }
        },
      });
      rzp.open();
    } catch (e) { setError(errorOf(e, t('common.error_generic'))); load(); }
    finally { setBusy(null); }
  };
  const cancel = async () => {
    setAsking(false);
    try { const { data } = await api.post('/api/subscriptions/mine/cancel', {}); setSub(data.subscription); setNotice(t('b12.subs.cancel_done')); if (!data.subscription?.cancel_at_period_end) load(); }
    catch (e) { setError(errorOf(e, t('common.error_generic'))); }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Head title="My subscription" sub={t('b12.subs.mine_subtitle')} />
      <GatewayNote gw={gw} />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}
      {plans === null && <LinearProgress />}
      {sub && sub.status !== 'cancelled' && (
        <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{sub.plan_name}</Typography>
                <StateChip s={sub.status} />
              </Stack>
              <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>{fmtMoney(sub.amount, sub.currency)}</Typography>
              {sub.next_charge && <Typography variant="body2" color="text.secondary">{t('b12.subs.next_charge', { date: fmtDate(sub.next_charge) })}</Typography>}
              {sub.cancel_at_period_end && <Typography variant="body2" color="text.secondary">{sub.current_period_end ? t('b12.subs.ends_on', { date: fmtDate(sub.current_period_end) }) : t('b12.subs.ends_at_period_end')}</Typography>}
            </Box>
            {!sub.cancel_at_period_end && <Button color="error" variant="outlined" onClick={() => setAsking(true)} sx={{ alignSelf: 'flex-start' }}>{t('b12.subs.cancel')}</Button>}
          </Box>
        </Paper>
      )}
      {plans !== null && !plans.length && !error && (
        <Paper variant="outlined" sx={emptyPanelSx}>
          <EmptyIcon><CardMembershipOutlinedIcon /></EmptyIcon>
          <Typography sx={emptyTextSx}>{t('b12.subs.no_plans')}</Typography>
        </Paper>
      )}
      {!(sub && sub.status !== 'cancelled') && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' } }}>
          {(plans || []).map(p => (
            <Paper key={p.id} variant="outlined" sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{p.name}</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtMoney(p.amount, p.currency)}</Typography>
              <Typography variant="body2" color="text.secondary">{interval(p)}</Typography>
              {p.description && <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', flex: 1 }}>{p.description}</Typography>}
              <Button variant="contained" disabled={!gw?.configured || busy !== null} onClick={() => subscribe(p)}>{t('b12.subs.subscribe')}</Button>
            </Paper>
          ))}
        </Box>
      )}
      <Dialog open={asking} onClose={() => setAsking(false)} fullWidth maxWidth="xs">
        <DialogTitle>{t('b12.subs.cancel_title')}</DialogTitle>
        <DialogContent><Typography>{t('b12.subs.cancel_body')}</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setAsking(false)}>{t('common.back')}</Button>
          <Button color="error" variant="contained" onClick={cancel}>{t('b12.subs.cancel')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MySubscription;
