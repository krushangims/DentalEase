import PageTitle from '../design/PageTitle';
import React, { useEffect, useMemo, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, TextField, MenuItem, Dialog, DialogTitle, DialogContent,
         DialogActions, IconButton, Switch, FormControlLabel, CircularProgress, Divider, Autocomplete, Checkbox } from '@mui/material';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import DirectionsOutlined from '@mui/icons-material/DirectionsOutlined';
import LoginOutlined from '@mui/icons-material/LoginOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import Add from '@mui/icons-material/Add';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import api from '../api';
import { fmtDate, t } from '../i18n';

const DETAILS: Record<string, string> = {"Only the staff can do that.": "scheduling.err_staff_only", "Read-only access": "scheduling.err_read_only", "That time could not be read.": "scheduling.err_bad_time", "You can change only your own hours.": "scheduling.err_own_hours", "Choose a service.": "scheduling.err_choose_service", "Not found.": "scheduling.err_not_found", "The end must be after the start, in steps of 5 minutes.": "scheduling.err_hours_order", "These hours overlap hours already set for that day.": "scheduling.err_hours_overlap", "Choose who the visit is with.": "scheduling.err_choose_staff", "That time is not open for booking.": "scheduling.err_not_open", "You already have a visit at that time.": "scheduling.err_you_busy", "That time was just taken. Choose another.": "scheduling.err_taken", "Choose who the visit is for.": "scheduling.err_choose_customer", "This visit can no longer be changed.": "scheduling.err_too_late", "Give the address for the visit.": "scheduling.err_address", "Say how long the visit is: 1 to 24 hours or 1 to 90 days.": "scheduling.err_length", "You can keep up to 20 addresses.": "scheduling.err_address_limit", "Only the person making the visit can check in or out.": "scheduling.err_not_visitor", "You have already checked in.": "scheduling.err_checked_in", "It is too early to check in.": "scheduling.err_too_early", "Check in first.": "scheduling.err_check_in_first"};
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
const showDay = (s: string) => fmtDate(wall(s), { weekday: 'short', day: 'numeric', month: 'short' });
const showWhen = (s: string) => fmtDate(wall(s), { dateStyle: 'medium', timeStyle: 'short' });
const showTime = (s: string) => fmtDate(wall(s), { timeStyle: 'short' });
const ymd = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const addDays = (day: string, n: number) => { const d = wall(day); d.setDate(d.getDate() + n); return ymd(d); };
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const weekdayName = (i: number) => fmtDate(new Date(2024, 0, 1 + i), { weekday: 'long' });

const useMeta = () => {
  const [meta, setMeta] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/api/scheduling/meta').then(r => setMeta(r.data)).catch(e => setError(errorOf(e, 'scheduling.load_failed'))); }, []);
  return { meta, error };
};

const STATUS: Record<string, { key: string; color: 'info' | 'success' | 'warning' | 'default'; icon: React.ReactElement }> = {
  booked: { key: 'scheduling.status_booked', color: 'info', icon: <EventAvailableOutlined /> },
  completed: { key: 'scheduling.status_completed', color: 'success', icon: <CheckCircleOutline /> },
  no_show: { key: 'scheduling.status_no_show', color: 'warning', icon: <PersonOffOutlined /> },
  cancelled: { key: 'scheduling.status_cancelled', color: 'default', icon: <EventBusyOutlined /> },
};
const StatusChip: React.FC<{ s: string }> = ({ s }) => {
  const d = STATUS[s] || STATUS.booked;
  return <Chip size="small" icon={d.icon} color={d.color} variant={d.color === 'default' ? 'outlined' : 'filled'} label={t(d.key)} />;
};
const Page: React.FC<{ title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, sub, action, children }) => (
  <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
      <Box sx={{ minWidth: 0 }}>
        <PageTitle hint={"WorkingHours"}>{title}</PageTitle>
        {sub && <Typography variant="body2" color="text.secondary">{sub}</Typography>}
      </Box>
      {action}
    </Box>
    {children}
  </Box>
);
const ZoneLine: React.FC<{ meta: any }> = ({ meta }) => !meta ? null : (meta.timezone_set || !meta.is_staff
  ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>{t('scheduling.tz_note', { zone: meta.timezone })}</Typography>
  : <Alert severity="warning" sx={{ mb: 2 }}>{t('scheduling.tz_missing')}</Alert>);
const Loading: React.FC = () => <Box sx={{ py: 4, textAlign: 'center' }} role="status"><CircularProgress size={28} aria-label={t('common.loading')} /></Box>;

// Service, person, date, then the free times as chips. The server says what is free.
const SlotPicker: React.FC<{ today: string; fixed?: { id: number; name: string }; onPick: (slot: any, service: any) => void; refresh?: number }> = ({ today, fixed, onPick, refresh }) => {
  const [services, setServices] = useState<any[] | null>(null);
  const [people, setPeople] = useState<any[]>([]);
  const [svc, setSvc] = useState<any>(fixed || null);
  const [who, setWho] = useState('');
  const [start, setStart] = useState(today);
  const [day, setDay] = useState(today);
  const [slots, setSlots] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/api/scheduling/services').then(r => { setServices(r.data); if (r.data?.length === 1 && !fixed) setSvc(r.data[0]); })
      .catch(e => { setServices([]); setError(errorOf(e, 'scheduling.load_failed')); });
    api.get('/api/scheduling/staff').then(r => setPeople(r.data)).catch(() => setPeople([]));
  }, []);
  useEffect(() => {
    if (!svc) { setSlots(null); return; }
    setSlots(null);
    api.get('/api/scheduling/slots', { params: { service_id: svc.id, date: day, staff_id: who } })
      .then(r => { setSlots(r.data?.slots || []); setError(''); })
      .catch(e => { setSlots([]); setError(errorOf(e, 'scheduling.load_failed')); });
  }, [svc?.id, who, day, refresh]);
  const days = useMemo(() => Array.from({ length: 7 }, (_x, i) => addDays(start, i)), [start]);
  const heading = (key: string) => <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 2, mb: 1 }}>{t(key)}</Typography>;
  if (services === null) return <Loading />;
  if (!services.length && !fixed) return <Typography color="text.secondary">{error || t('scheduling.no_services')}</Typography>;
  return (
    <Box>
      {!fixed && <>{heading('scheduling.step_service')}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {services.map(s => <Chip key={s.id} clickable color={svc?.id === s.id ? 'primary' : 'default'} variant={svc?.id === s.id ? 'filled' : 'outlined'}
            label={s.name + ' · ' + t('scheduling.minutes', { minutes: s.minutes })} onClick={() => setSvc(s)} />)}
        </Box></>}
      {heading('scheduling.step_person')}
      <TextField select size="small" value={who} sx={{ minWidth: 220, maxWidth: '100%' }} inputProps={{ 'aria-label': t('scheduling.step_person') }} SelectProps={{ displayEmpty: true }} onChange={e => setWho(e.target.value)}>
        <MenuItem value="">{t('scheduling.anyone')}</MenuItem>
        {people.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
      </TextField>
      {heading('scheduling.step_day')}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <IconButton size="small" aria-label={t('scheduling.earlier')} disabled={start <= today} onClick={() => { const n = addDays(start, -7); const v = n < today ? today : n; setStart(v); setDay(v); }}><ChevronLeft /></IconButton>
        <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', py: 0.5, flex: 1, minWidth: 0 }}>
          {days.map(d => <Chip key={d} clickable sx={{ flexShrink: 0 }} color={d === day ? 'primary' : 'default'} variant={d === day ? 'filled' : 'outlined'} label={showDay(d)} onClick={() => setDay(d)} />)}
        </Box>
        <IconButton size="small" aria-label={t('scheduling.later')} onClick={() => { const n = addDays(start, 7); setStart(n); setDay(n); }}><ChevronRight /></IconButton>
      </Box>
      {heading('scheduling.step_time')}
      {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
      {!svc && <Typography color="text.secondary">{t('scheduling.choose_service')}</Typography>}
      {svc && slots === null && <Loading />}
      {svc && slots && !slots.length && !error && <Typography color="text.secondary">{t('scheduling.no_slots')}</Typography>}
      {svc && slots && slots.length > 0 && <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {slots.map(s => <Chip key={s.start + s.staff_id} clickable variant="outlined" color="primary" icon={<AccessTimeOutlined />}
          sx={{ fontVariantNumeric: 'tabular-nums' }} label={showTime(s.start)} title={s.staff_name} onClick={() => onPick(s, svc)} />)}
      </Box>}
    </Box>
  );
};

const Fact: React.FC<{ icon: React.ReactNode; children: React.ReactNode }> = ({ icon, children }) => (
  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', py: 0.5, color: 'text.primary', '& svg': { color: 'text.secondary' } }}>{icon}<Typography component="span">{children}</Typography></Box>
);
// A home visit (N33): where, how long, notes. The address is private.
const careText = (v: any) => t(v.care_unit === 'days' ? 'scheduling.length_days' : 'scheduling.length_hours', { n: v.care_amount });
const VisitFacts: React.FC<{ v: any }> = ({ v }) => <>
  {v.visit_address && <Fact icon={<HomeOutlined fontSize="small" />}><Box component="span" sx={{ overflowWrap: 'anywhere' }}>{v.visit_address}</Box></Fact>}
  {v.address_hidden && <Fact icon={<HomeOutlined fontSize="small" />}><Box component="span" sx={{ color: 'text.secondary' }}>{t('scheduling.address_hidden')}</Box></Fact>}
  {!!v.care_amount && <Fact icon={<AccessTimeOutlined fontSize="small" />}>{careText(v)}</Fact>}
  {v.instructions && <Fact icon={<NotesOutlined fontSize="small" />}><Box component="span" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{v.instructions}</Box></Fact>}
  {v.checked_in && <Fact icon={<LoginOutlined fontSize="small" />}>{t('scheduling.arrived', { time: showWhen(v.checked_in) })}</Fact>}
  {v.checked_out && <Fact icon={<LogoutOutlined fontSize="small" />}>{t('scheduling.left', { time: showWhen(v.checked_out) })}</Fact>}
</>;
const EMPTY_VISIT = { visit_address: '', care_amount: '', care_unit: 'hours', instructions: '', save_address: false, address_label: '' };
const visitBody = (d: any) => ({ visit_address: d.visit_address.trim(), care_amount: d.care_amount ? Number(d.care_amount) : null,
  care_unit: d.care_amount ? d.care_unit : '', instructions: d.instructions.trim(), save_address: !!d.save_address, address_label: d.address_label.trim() });
// N34: pick a saved address, or type one and keep it for next time.
const VisitDetails: React.FC<{ value: any; onChange: (v: any) => void; customerId?: string }> = ({ value, onChange, customerId }) => {
  const [saved, setSaved] = useState<any[]>([]);
  useEffect(() => {
    api.get('/api/scheduling/addresses', { params: customerId ? { customer_id: customerId } : {} })
      .then(r => setSaved(Array.isArray(r.data) ? r.data : [])).catch(() => setSaved([]));
  }, [customerId]);
  const set = (k: string, v: any) => onChange({ ...value, [k]: v });
  const typed = value.visit_address.trim();
  const chosen = saved.find(a => a.address === typed);
  return (
    <Box sx={{ mt: 2, display: 'grid', gap: 1.5 }}>
      <Divider />
      {saved.length > 0 && <TextField select size="small" label={t('scheduling.pick_address')} value={chosen ? chosen.id : ''}
        onChange={e => { const a = saved.find(x => String(x.id) === String(e.target.value)); if (a) onChange({ ...value, visit_address: a.address, save_address: false }); }}>
        <MenuItem value="" sx={{ display: 'none' }} />
        {saved.map(a => <MenuItem key={a.id} value={a.id} sx={{ whiteSpace: 'normal' }}>{a.label ? a.label + ' · ' : ''}{a.address}</MenuItem>)}
      </TextField>}
      <TextField required fullWidth size="small" multiline minRows={2} label={t('scheduling.visit_address')} value={value.visit_address}
        inputProps={{ maxLength: 500 }} helperText={t('scheduling.address_private')} onChange={e => set('visit_address', e.target.value)} />
      {!chosen && typed.length >= 5 && <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <FormControlLabel control={<Checkbox checked={!!value.save_address} onChange={e => set('save_address', e.target.checked)} />} label={t('scheduling.save_address')} />
        {value.save_address && <TextField size="small" label={t('scheduling.address_label')} value={value.address_label} inputProps={{ maxLength: 80 }} onChange={e => set('address_label', e.target.value)} />}
      </Box>}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <TextField size="small" type="number" label={t('scheduling.care_length')} value={value.care_amount} sx={{ width: 150 }}
          inputProps={{ min: 1, max: value.care_unit === 'days' ? 90 : 24 }} onChange={e => set('care_amount', e.target.value)} />
        <TextField select size="small" value={value.care_unit} sx={{ width: 150 }} inputProps={{ 'aria-label': t('scheduling.care_length') }} onChange={e => set('care_unit', e.target.value)}>
          <MenuItem value="hours">{t('scheduling.hours')}</MenuItem>
          <MenuItem value="days">{t('scheduling.days')}</MenuItem>
        </TextField>
      </Box>
      <TextField fullWidth size="small" multiline minRows={2} label={t('scheduling.instructions')} value={value.instructions}
        inputProps={{ maxLength: 2000 }} onChange={e => set('instructions', e.target.value)} />
    </Box>
  );
};
// N34: a person's own addresses, kept for the next home visit.
const MyAddresses: React.FC = () => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [edit, setEdit] = useState<any>(null);
  const [error, setError] = useState('');
  const load = () => api.get('/api/scheduling/addresses').then(r => setRows(Array.isArray(r.data) ? r.data : []))
    .catch(e => { setRows([]); setError(errorOf(e, 'scheduling.load_failed')); });
  useEffect(() => { load(); }, []);
  const save = () => (edit.id ? api.put('/api/scheduling/addresses/' + edit.id, edit) : api.post('/api/scheduling/addresses', edit))
    .then(() => { setEdit(null); setError(''); load(); }).catch(e => setError(errorOf(e, 'scheduling.save_failed')));
  const remove = (a: any) => api.delete('/api/scheduling/addresses/' + a.id).then(() => { setError(''); load(); })
    .catch(e => setError(errorOf(e, 'scheduling.save_failed')));
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography sx={{ fontWeight: 700 }}>{t('scheduling.my_addresses')}</Typography>
        <Button size="small" startIcon={<Add />} onClick={() => { setError(''); setEdit({ label: '', address: '' }); }}>{t('common.add')}</Button>
      </Box>
      {error && !edit && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
      {rows === null && <Loading />}
      {rows && !rows.length && <Typography color="text.secondary">{t('scheduling.no_addresses')}</Typography>}
      {(rows || []).map(a => <Box key={a.id} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', py: 0.75 }}>
        <HomeOutlined fontSize="small" sx={{ color: 'text.secondary', mt: 0.25 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {a.label && <Typography sx={{ fontWeight: 600 }}>{a.label}</Typography>}
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{a.address}</Typography>
        </Box>
        <IconButton size="small" aria-label={t('common.edit')} onClick={() => { setError(''); setEdit({ ...a }); }}><EditOutlined fontSize="small" /></IconButton>
        <IconButton size="small" aria-label={t('common.delete')} onClick={() => remove(a)}><DeleteOutline fontSize="small" /></IconButton>
      </Box>)}
      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="xs">
        <DialogTitle>{edit?.id ? t('common.edit') : t('scheduling.add_address')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <TextField size="small" label={t('scheduling.address_label')} value={edit?.label || ''} inputProps={{ maxLength: 80 }} onChange={e => setEdit({ ...edit, label: e.target.value })} />
          <TextField required multiline minRows={2} size="small" label={t('scheduling.visit_address')} value={edit?.address || ''} inputProps={{ maxLength: 500 }} onChange={e => setEdit({ ...edit, address: e.target.value })} />
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setEdit(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={(edit?.address || '').trim().length < 5} onClick={save}>{t('common.save')}</Button></DialogActions>
      </Dialog>
    </Paper>
  );
};
// What is about to be booked, before it is. A home visit asks where, how long and notes here, so all of it is seen before Book.
const ConfirmSlot: React.FC<{ pick: any; busy: boolean; error: string; title: string; action: string; onClose: () => void; onYes: (details: any) => void; ask?: boolean; customerId?: string }> = ({ pick, busy, error, title, action, onClose, onYes, ask, customerId }) => {
  const [d, setD] = useState<any>(EMPTY_VISIT);
  useEffect(() => { setD(EMPTY_VISIT); }, [pick?.slot?.start, pick?.slot?.staff_id]);
  const ready = !ask || d.visit_address.trim().length >= 5;
  return (
    <Dialog open={!!pick} onClose={onClose} fullWidth maxWidth={ask ? 'sm' : 'xs'}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent dividers>
        {pick && <>
          <Typography sx={{ fontWeight: 700, mb: 1 }}>{pick.service.name}</Typography>
          <Fact icon={<AccessTimeOutlined fontSize="small" />}>{showWhen(pick.slot.start)} · {t('scheduling.minutes', { minutes: pick.service.minutes })}</Fact>
          <Fact icon={<PersonOutlineOutlined fontSize="small" />}>{pick.slot.staff_name}</Fact>
          {pick.service.place && <Fact icon={<PlaceOutlined fontSize="small" />}>{pick.service.place}</Fact>}
          {ask && <VisitDetails value={d} onChange={setD} customerId={customerId} />}
        </>}
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{t('common.back')}</Button>
        <Button variant="contained" disabled={busy || !ready} onClick={() => onYes(ask ? visitBody(d) : {})}>{action}</Button></DialogActions>
    </Dialog>
  );
};
const CancelVisit: React.FC<{ visit: any; error: string; onClose: () => void; onYes: (reason: string) => void }> = ({ visit, error, onClose, onYes }) => {
  const [reason, setReason] = useState('');
  useEffect(() => { setReason(''); }, [visit?.id]);
  return (
    <Dialog open={!!visit} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('scheduling.cancel_title')}</DialogTitle>
      <DialogContent dividers>
        <Typography sx={{ mb: 2 }}>{visit && (visit.service_name + ' · ' + showWhen(visit.start))}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('scheduling.cancel_body')}</Typography>
        <TextField autoFocus fullWidth multiline minRows={2} label={t('scheduling.reason')} value={reason} inputProps={{ maxLength: 500 }} onChange={e => setReason(e.target.value)} />
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{t('common.back')}</Button>
        <Button color="error" variant="contained" onClick={() => onYes(reason)}>{t('scheduling.action_cancel')}</Button></DialogActions>
    </Dialog>
  );
};

const EMPTY_SVC = { name: '', minutes: '30', place: '', active: true };

const WorkingHours: React.FC = () => {
  const { meta, error: metaError } = useMeta();
  const [people, setPeople] = useState<any[]>([]);
  const [staffId, setStaffId] = useState('');
  const [hours, setHours] = useState<any[] | null>(null);
  const [offs, setOffs] = useState<any[] | null>(null);
  const [services, setServices] = useState<any[] | null>(null);
  const [addHours, setAddHours] = useState<any>(null);
  const [addOff, setAddOff] = useState<any>(null);
  const [svc, setSvc] = useState<any>(null);
  const [removing, setRemoving] = useState<any>(null);
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { api.get('/api/scheduling/people').then(r => setPeople(r.data)).catch(() => setPeople([])); }, []);
  useEffect(() => { if (meta && !staffId) setStaffId(meta.me); }, [meta]);
  const fail = (e: any) => setError(errorOf(e, 'scheduling.load_failed'));
  const loadStaff = () => {
    api.get('/api/scheduling/hours', { params: { staff_id: staffId } }).then(r => setHours(r.data)).catch(e => { setHours([]); fail(e); });
    api.get('/api/scheduling/time-off', { params: { staff_id: staffId } }).then(r => setOffs(r.data)).catch(e => { setOffs([]); fail(e); });
  };
  const loadServices = () => api.get('/api/scheduling/services', { params: { all: true } }).then(r => setServices(r.data)).catch(e => { setServices([]); fail(e); });
  useEffect(() => { if (staffId) loadStaff(); }, [staffId]);
  useEffect(() => { loadServices(); }, []);
  const failDialog = (e: any) => setDialogError(errorOf(e, 'scheduling.save_failed'));
  const saveHours = () => api.post('/api/scheduling/hours', { ...addHours, staff_id: staffId }).then(() => { setAddHours(null); loadStaff(); }).catch(failDialog);
  const saveOff = () => api.post('/api/scheduling/time-off', { ...addOff, staff_id: staffId })
    .then(r => { setAddOff(null); setNote(r.data?.clashes ? t('scheduling.time_off_clash', { n: r.data.clashes }) : ''); loadStaff(); }).catch(failDialog);
  const saveSvc = () => {
    const body = { name: svc.name, minutes: Number(svc.minutes), place: svc.place || '', active: !!svc.active };
    (svc.id ? api.put('/api/scheduling/services/' + svc.id, body) : api.post('/api/scheduling/services', body)).then(() => { setSvc(null); loadServices(); }).catch(failDialog);
  };
  const remove = () => api.delete('/api/scheduling/' + removing.path).then(() => { setRemoving(null); loadStaff(); }).catch(failDialog);
  const openDialog = (fn: () => void) => { setDialogError(''); fn(); };
  return (
    <Page title="Working hours" sub={t('scheduling.hours_intro')}>
      {(metaError || error) && <Alert severity="error" sx={{ mb: 2 }}>{metaError || error}</Alert>}
      {note && <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setNote('')}>{note}</Alert>}
      <ZoneLine meta={meta} />
      {meta?.is_admin && people.length > 1 && <TextField select size="small" label={t('scheduling.staff_member')} value={staffId} sx={{ minWidth: 240, mb: 2, maxWidth: '100%' }} onChange={e => setStaffId(e.target.value)}>
        {people.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}</TextField>}
      {hours === null && !metaError && <Loading />}
      {hours && <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', mb: 3 }}>
        {WEEKDAYS.map(d => <Paper key={d} variant="outlined" sx={{ p: 1.25, minHeight: 112, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{weekdayName(d)}</Typography>
          {hours.filter(h => h.weekday === d).map(h => <Box key={h.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5, px: 1, py: 0.25, borderRadius: 1, bgcolor: 'action.selected' }}>
            <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{h.start}–{h.end}</Typography>
            <IconButton size="small" aria-label={t('scheduling.remove')} onClick={() => openDialog(() => setRemoving({ path: 'hours/' + h.id, title: 'scheduling.remove_hours_title', body: 'scheduling.remove_hours_body' }))}><DeleteOutline fontSize="small" /></IconButton>
          </Box>)}
          {!hours.some(h => h.weekday === d) && <Typography variant="caption" color="text.secondary">{t('scheduling.no_hours')}</Typography>}
          <Button size="small" startIcon={<Add />} sx={{ mt: 'auto', alignSelf: 'flex-start' }} onClick={() => openDialog(() => setAddHours({ weekday: d, start: '09:00', end: '17:00' }))}>{t('common.add')}</Button>
        </Paper>)}
      </Box>}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '1fr 1fr' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontWeight: 700 }}>{t('scheduling.time_off')}</Typography>
            <Button size="small" startIcon={<Add />} onClick={() => openDialog(() => setAddOff({ start: (meta?.today || '') + 'T09:00', end: (meta?.today || '') + 'T17:00', reason: '' }))}>{t('scheduling.add_time_off')}</Button>
          </Box>
          {offs && !offs.length && <Typography color="text.secondary">{t('scheduling.no_time_off')}</Typography>}
          {(offs || []).map(o => <Box key={o.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, py: 0.75 }}>
            <Box sx={{ minWidth: 0 }}><Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{showWhen(o.start)} – {showWhen(o.end)}</Typography>
              {o.reason && <Typography variant="caption" color="text.secondary">{o.reason}</Typography>}</Box>
            <IconButton size="small" aria-label={t('scheduling.remove')} onClick={() => openDialog(() => setRemoving({ path: 'time-off/' + o.id, title: 'scheduling.remove_off_title', body: 'scheduling.remove_off_body' }))}><DeleteOutline fontSize="small" /></IconButton>
          </Box>)}
        </Paper>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontWeight: 700 }}>{t('scheduling.services')}</Typography>
            <Button size="small" startIcon={<Add />} onClick={() => openDialog(() => setSvc(EMPTY_SVC))}>{t('scheduling.add_service')}</Button>
          </Box>
          {services && !services.length && <Typography color="text.secondary">{t('scheduling.no_services_staff')}</Typography>}
          {(services || []).map(s => <Box key={s.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, py: 0.75 }}>
            <Box sx={{ minWidth: 0 }}><Typography noWrap sx={{ fontWeight: 600 }}>{s.name}</Typography>
              <Typography variant="caption" color="text.secondary">{t('scheduling.minutes', { minutes: s.minutes })}{s.place ? ' · ' + s.place : ''}</Typography></Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              {!s.active && <Chip size="small" variant="outlined" icon={<CancelOutlined />} label={t('scheduling.off')} />}
              <IconButton size="small" aria-label={t('common.edit')} onClick={() => openDialog(() => setSvc({ ...s, minutes: String(s.minutes) }))}><EditOutlined fontSize="small" /></IconButton>
            </Box>
          </Box>)}
        </Paper>
      </Box>
      <Dialog open={!!addHours} onClose={() => setAddHours(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('scheduling.add_hours')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {addHours && <>
            <TextField select autoFocus required label={t('scheduling.day')} value={addHours.weekday} onChange={e => setAddHours({ ...addHours, weekday: Number(e.target.value) })}>
              {WEEKDAYS.map(d => <MenuItem key={d} value={d}>{weekdayName(d)}</MenuItem>)}</TextField>
            <TextField required type="time" label={t('scheduling.start')} InputLabelProps={{ shrink: true }} inputProps={{ step: 300 }} value={addHours.start} onChange={e => setAddHours({ ...addHours, start: e.target.value })} />
            <TextField required type="time" label={t('scheduling.end')} InputLabelProps={{ shrink: true }} inputProps={{ step: 300 }} value={addHours.end} onChange={e => setAddHours({ ...addHours, end: e.target.value })} />
          </>}
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setAddHours(null)}>{t('common.cancel')}</Button><Button variant="contained" onClick={saveHours}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={!!addOff} onClose={() => setAddOff(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('scheduling.add_time_off')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {addOff && <>
            <TextField autoFocus required type="datetime-local" label={t('common.from')} InputLabelProps={{ shrink: true }} value={addOff.start} onChange={e => setAddOff({ ...addOff, start: e.target.value })} />
            <TextField required type="datetime-local" label={t('common.to')} InputLabelProps={{ shrink: true }} value={addOff.end} onChange={e => setAddOff({ ...addOff, end: e.target.value })} />
            <TextField label={t('scheduling.reason')} value={addOff.reason} inputProps={{ maxLength: 300 }} onChange={e => setAddOff({ ...addOff, reason: e.target.value })} />
          </>}
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setAddOff(null)}>{t('common.cancel')}</Button><Button variant="contained" onClick={saveOff}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={!!svc} onClose={() => setSvc(null)} fullWidth maxWidth="xs">
        <DialogTitle>{svc?.id ? t('scheduling.edit_service') : t('scheduling.add_service')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {svc && <>
            <TextField autoFocus required label={t('scheduling.service_name')} value={svc.name} inputProps={{ maxLength: 160 }} onChange={e => setSvc({ ...svc, name: e.target.value })} />
            <TextField required type="number" label={t('scheduling.service_minutes')} inputProps={{ min: 5, max: 480, step: 5 }} value={svc.minutes} onChange={e => setSvc({ ...svc, minutes: e.target.value })} />
            <TextField label={t('scheduling.service_place')} value={svc.place} inputProps={{ maxLength: 300 }} onChange={e => setSvc({ ...svc, place: e.target.value })} />
            <FormControlLabel control={<Switch checked={!!svc.active} onChange={e => setSvc({ ...svc, active: e.target.checked })} />} label={t('scheduling.can_book')} />
          </>}
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setSvc(null)}>{t('common.cancel')}</Button><Button variant="contained" disabled={!svc?.name?.trim()} onClick={saveSvc}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={!!removing} onClose={() => setRemoving(null)} fullWidth maxWidth="xs">
        <DialogTitle>{removing ? t(removing.title) : ''}</DialogTitle>
        <DialogContent dividers><Typography>{removing ? t(removing.body) : ''}</Typography>
          {dialogError && <Alert severity="error" sx={{ mt: 2 }}>{dialogError}</Alert>}</DialogContent>
        <DialogActions><Button onClick={() => setRemoving(null)}>{t('common.cancel')}</Button><Button color="error" variant="contained" onClick={remove}>{t('scheduling.remove')}</Button></DialogActions>
      </Dialog>
    </Page>
  );
};

export default WorkingHours;
